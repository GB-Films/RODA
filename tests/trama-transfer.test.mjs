import {test} from 'node:test';import assert from 'node:assert/strict';
import {consumeTransfer,validateTransfer,TRANSFER_KEY} from '../js/trama-transfer.mjs';
const packet=()=>({version:1,id:'01234567-89ab-cdef-0123-456789abcdef',uid:'ana',createdAt:1000,target:{spaceId:'one',id:'project'},text:'INT. CASA - DÍA\nAna entra.'});
const context=p=>({uid:'ana',target:p.target,id:p.id,now:2000});
test('Trama handoff rejects account, project, expiry, malformed and oversized data',()=>{const p=packet();assert.equal(validateTransfer(p,context(p)),p);for(const c of [{uid:'luz'},{target:{spaceId:'two',id:'project'}},{target:{spaceId:'one',id:'other'}},{now:1900000},{id:'other'}])assert.throws(()=>validateTransfer(p,{...context(p),...c}));assert.throws(()=>validateTransfer({...p,text:'x'.repeat(250001)},context(p)));});
test('handoff is retained after failed save, retried once, and removed after success',async()=>{const p=packet(),map=new Map([[TRANSFER_KEY,JSON.stringify(p)]]),storage={getItem:k=>map.get(k),removeItem:k=>map.delete(k)};let attempts=0;const apply=async()=>{if(++attempts===1)throw Error('offline');};await assert.rejects(()=>consumeTransfer({storage,...context(p),apply}));assert.ok(map.has(TRANSFER_KEY));await consumeTransfer({storage,...context(p),apply});assert.equal(attempts,2);assert.equal(map.size,0);await assert.rejects(()=>consumeTransfer({storage,...context(p),apply}));});
import {createTramaImporter} from '../js/trama-transfer.mjs';
test('real-import adapter survives a failed flush and never duplicates an imported version',async()=>{
  const p={...packet(),createdAt:Date.now()},versions=[];let imports=0,flushes=0,active=0,edit=true;
  const apply=createTramaImporter({context:()=>({uid:p.uid,project:p.target}),canEdit:()=>edit,versions:()=>versions,
    importText:async(text,source)=>{imports++;versions.push({source,scenes:[{body:text}]});},activate:async()=>active++,flush:async()=>{if(++flushes===1)throw Error('offline');}});
  await assert.rejects(()=>apply(p),/offline/);await apply(p);assert.equal(imports,1);assert.equal(flushes,2);assert.equal(active,2);
  edit=false;await assert.rejects(()=>apply(p),/permiso/);
});

import {linkTramaVersion} from '../js/trama-transfer.mjs';
test('link a script, retry a failed sync, update and reject read-only access', async()=>{
  const versions=[];
  let fail=true;
  const adapter={canEdit:()=>true,active:()=>versions.at(-1),
    append:async(rawText,source)=>versions.push({rawText,source}),
    flush:async()=>{if(fail)throw Error('offline')}};
  const run=text=>linkTramaVersion(adapter,'folder',{id:'script',title:'Guion'},()=>text);
  await assert.rejects(run('A'),/offline/);
  fail=false;
  assert.equal(await run('A'),false);
  assert.equal(await run('B'),true);
  adapter.canEdit=()=>false;
  await assert.rejects(run('C'),/permiso/);
  assert.deepEqual(versions.map(v=>v.rawText),['A','B']);
  assert.equal(versions[1].source.tramaProject,'folder');
});

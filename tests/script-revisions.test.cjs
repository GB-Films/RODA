const {test}=require('node:test');
const assert=require('node:assert/strict');
const {matchScenes,applyProduction,storeVersion}=require('../js/script-revisions.js');
const scene=(number,slugline,body)=>({number:String(number),chapter:'',slugline,body});
const a=scene(1,'INT. CASA - DÍA','Ana entra y encuentra la llave sobre la mesa.'),b=scene(2,'EXT. CALLE - DÍA','Pedro sale corriendo en busca del auto.'),c=scene(3,'INT. HOTEL - NOCHE','La recepcionista recibe a todos los invitados.');
function fixture(){
 const scenes=[a,b,c].map((s,i)=>({id:'scene-'+i,...s,summary:s.body,notes:'Notas '+i,shots:[{id:'shot-'+i,lens:'50mm'}],shootingLocationId:'place-'+i,elements:{props:['Manual']},pages:2}));
 return {scenes,shootDays:[{id:'thu',date:'2026-11-05',sceneIds:['scene-0','scene-1'],times:{'scene-1':60},durations:{'scene-1':45},sceneColors:{'scene-1':'red'},shotsDone:{'shot-1':true},crewIds:['crew'],blocks:[{id:'meal'}],location:'Fábrica'}],crew:[{id:'crew',name:'Ana'}],script:{activeVersionId:'v1',versions:[{id:'v1',name:'V1',createdAt:'2026-10-01',scenes:structuredClone([a,b,c])}]}};
}
function apply(state,version,previousScenes){let id=0;return applyProduction(state,version,{previousScenes,createId:()=>`new-${id++}`,breakdown:()=>({props:['Detectado']}),headingMetadata:()=>({intExt:'Int',location:'Lugar',timeOfDay:'Día'})});}
test('insertion and renumbering retain scene identity, assignments, timings, shots, notes and assigned locations',()=>{
 const state=fixture(),before=structuredClone(state),version={id:'v2',scenes:[a,scene(2,'INT. COCINA - DÍA','Una escena nueva.'),{...b,number:'3',body:b.body+' Ahora llueve.'},{...c,number:'4'}]};
 const result=apply(state,version);
 assert.deepEqual(result,{added:1,updated:3,retained:0,archived:0,merged:0});
 assert.deepEqual(state.shootDays,before.shootDays);assert.deepEqual(state.crew,before.crew);
 assert.equal(state.scenes.find(s=>s.id==='scene-1').number,'3');
 for(const old of before.scenes){const updated=state.scenes.find(s=>s.id===old.id);for(const key of ['notes','shots','shootingLocationId','pages'])assert.deepEqual(updated[key],old[key]);assert.deepEqual(updated.elements.props,['Manual','Detectado']);}
 const fresh=state.scenes.find(s=>s.id.startsWith('new-'));assert.equal(fresh.number,'2');assert.equal(state.shootDays.some(d=>d.sceneIds.includes(fresh.id)),false);
 assert.deepEqual(version.scenes.map(s=>s.productionSceneId),['scene-0','new-0','scene-1','scene-2']);
});
test('a moved scene follows its content and does not take the schedule of its new number',()=>{
 assert.deepEqual(matchScenes([a,b,c],[{...c,number:'1'},{...a,number:'2'},{...b,number:'3'}]),[2,0,1]);
});
test('edited heading follows distinctive unchanged action; unchanged numbering tolerates rewritten scenes',()=>{
 assert.deepEqual(matchScenes([a,b,c],[a,{...b,slugline:'EXT. AVENIDA - NOCHE'},c]),[0,1,2]);
 assert.deepEqual(matchScenes([a,b,c],[a,scene(2,'EXT. AUTOPISTA - DÍA','Otro texto'),c]),[0,1,2]);
});
test('repeated headings with an inserted scene use action identity and never a shifted number',()=>{
 const old=[a,{...b,slugline:a.slugline}],fresh=[{...old[0]},scene(2,a.slugline,'Una escena nueva en la misma casa.'),{...old[1],number:'3'}];
 assert.deepEqual(matchScenes(old,fresh),[0,null,1]);
});
test('removed scenes leave the active plan and keep a recovery copy; ambiguous new scenes stay unassigned',()=>{
 const old=[a,{...b,slugline:a.slugline}],fresh=[scene(1,a.slugline,'Nueva primera'),scene(2,a.slugline,'Nueva segunda'),scene(3,a.slugline,'Nueva tercera')];
 assert.deepEqual(matchScenes(old,fresh),[null,null,null]);
 const state=fixture(),before=structuredClone(state.shootDays);const result=apply(state,{id:'v2',scenes:[a,c]});
 assert.equal(result.archived,1);assert.ok(!state.scenes.some(s=>s.id==='scene-1'));assert.deepEqual(state.shootDays[0].sceneIds,['scene-0']);
 assert.equal(state.productionArchive['scene-1'].scene.notes,'Notas 1');assert.equal(state.productionArchive['scene-1'].days[0].time,60);assert.equal(state.productionArchive['scene-1'].days[0].duration,45);
 assert.deepEqual(state.shootDays[0].blocks,before[0].blocks);assert.deepEqual(state.shootDays[0].crewIds,before[0].crewIds);
});

test('repairs accumulated legacy duplicates, remaps the plan once, preserves work and is idempotent',()=>{
 const state=fixture();state.script.versions[0].scenes.forEach((s,i)=>s.productionSceneId='scene-'+i);
 const legacy={...structuredClone(state.scenes[1]),id:'legacy',number:'9',notes:'Nota de asistencia',shots:[{id:'legacy-shot'}]};state.scenes.push(legacy);
 state.shootDays[0].sceneIds=['scene-0','legacy','scene-1','legacy'];state.shootDays[0].times.legacy=90;state.shootDays[0].durations.legacy=30;
 const v=state.script.versions[0],result=apply(state,v);
 assert.equal(result.merged,1);assert.equal(state.scenes.length,3);assert.deepEqual(state.shootDays[0].sceneIds,['scene-0','scene-1']);assert.equal(state.shootDays[0].times['scene-1'],60);
 assert.match(state.scenes[1].notes,/Nota de asistencia/);assert.deepEqual(state.scenes[1].shots.map(s=>s.id),['shot-1','legacy-shot']);
 assert.equal(state.productionArchive.legacy.days[0].time,90);assert.equal(v.productionSyncVersion,2);
 const before=structuredClone(state);apply(state,v);assert.deepEqual(state.scenes,before.scenes);assert.deepEqual(state.shootDays,before.shootDays);assert.deepEqual(state.productionArchive,before.productionArchive);
});

test('an unscheduled current scene inherits the schedule of a matching old import',()=>{
 const state=fixture();state.script.versions[0].scenes.forEach((s,i)=>s.productionSceneId='scene-'+i);
 state.scenes.push({...structuredClone(state.scenes[1]),id:'legacy'});state.shootDays[0].sceneIds=['legacy'];state.shootDays[0].times={legacy:120};state.shootDays[0].durations={legacy:75};
 apply(state,state.script.versions[0]);assert.deepEqual(state.shootDays[0].sceneIds,['scene-1']);assert.equal(state.shootDays[0].times['scene-1'],120);assert.equal(state.shootDays[0].durations['scene-1'],75);
});

test('changed action in repeated locations follows distinctive text across renumbering',()=>{
 const one=scene(10,'INT. FÁBRICA - DÍA','700 camina lentamente por el pasillo junto al equipo y encuentra una puerta cerrada al final.'),two=scene(11,one.slugline,'El terrorista mira a los rehenes mientras habla por su radio con el jefe de la operación.');
 const fresh=[{...two,number:'9',body:two.body+' La radio se corta.'},{...one,number:'12',body:one.body+' Busca su llave.'}];
 assert.deepEqual(matchScenes([one,two],fresh),[1,0]);
});
test('chapter numbers do not cross-match scenes with identical scene numbers',()=>{
 const old=[{...a,chapter:1},{...a,chapter:2}];assert.deepEqual(matchScenes(old,[old[1],old[0]]),[1,0]);
});
test('new version preserves history while replacement keeps the chosen version identity',()=>{
 const state=fixture(),original=structuredClone(state.script.versions[0]);
 storeVersion(state.script,{id:'v2',name:'V2',scenes:[a]});assert.deepEqual(state.script.versions[0],original);assert.equal(state.script.versions.length,2);
 const version=storeVersion(state.script,{id:'unused',name:'Unused',rawText:'Actualizado',scenes:[b]},{mode:'replace',targetId:'v1'});
 assert.equal(version.id,'v1');assert.equal(version.name,'V1');assert.equal(version.createdAt,original.createdAt);assert.equal(state.script.versions.length,2);
 assert.equal(state.script.versions[1].id,'v2');assert.throws(()=>storeVersion(state.script,{id:'new'},{mode:'replace',targetId:'missing'}));
});
test('replacing the active version uses its previous scene snapshot before renumbering',()=>{
 const state=fixture(),old=structuredClone(state.script.versions[0].scenes),plan=structuredClone(state.shootDays);
 const replacement=storeVersion(state.script,{id:'new',scenes:[scene(1,'EXT. JARDÍN - DÍA','Otra escena'),{...a,number:'2'},{...b,number:'3'},{...c,number:'4'}]},{mode:'replace',targetId:'v1'});
 apply(state,replacement,old);assert.equal(state.scenes.find(s=>s.id==='scene-0').number,'2');assert.deepEqual(state.shootDays,plan);
});

test('el desglose amplía los rubros y respeta correcciones posteriores en guiones ya importados',()=>{
  const detector=require('../js/screenplay.js');
  const source={body:'Anita guarda el disco en una cajita. Lleva gorra y lentes. Suena la bocina. Toma IA: render 3D del sillón. Maquillaje de quemadura. Un patrullero pasa junto a los policías.'};
  const result=detector.breakdown(source);
  for(const [cat,names] of Object.entries({props:['disco','caja'],wardrobe:['gorra','anteojos'],sound:['bocina'],vfx:['toma IA','render 3D'],art:['sillón'],makeup:['quemadura'],vehicles:['patrullero'],extras:['policías']})){
    for(const name of names)assert.ok(result[cat].includes(name),name);
  }
  assert.ok(!detector.breakdown({body:'La discoteca cierra.'}).props.includes('disco'));
  const existing={elements:{props:['Caja especial'],cast:['ANITA']}};
  assert.ok(detector.upgradeElements(existing,source));
  existing.elements.props=existing.elements.props.filter(item=>item!=='disco');
  assert.equal(detector.upgradeElements(existing,source),false);
  assert.deepEqual(existing.elements.cast,['ANITA']);
  assert.deepEqual(existing.elements.props,['Caja especial']);
});

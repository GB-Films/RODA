const test=require('node:test');
const assert=require('node:assert/strict');
let createPlan;
try {createPlan=require('../roda/js/studio-chat-plan.js');} catch(error) {
  if(error.code!=='MODULE_NOT_FOUND') throw error;
  createPlan=require('../js/studio-chat-plan.js');
}

test('Roda enforces project and planning permissions and retries a failed save without duplicating days',async()=>{
  const target={id:'one',spaceId:'gb-films'},days=[{id:'old',sceneIds:['x']}];
  const scenes=['x','y','z'].map((id,i)=>({id,number:i+1,location:'Plató'}));
  let edit=true,view=true,fail=true,refreshes=0;
  const api=createPlan({project:()=>target,canView:()=>view,canEdit:()=>edit,scenes:()=>scenes,
    days:()=>days,locationOf:()=>'',emptyDay:()=>({id:'new',sceneIds:[],times:{},durations:{}}),
    refresh:()=>refreshes++,flush:async()=>{if(fail)throw Error('Sin conexión');}});
  const data=api.snapshot(target),action={kind:'plan',source:JSON.stringify(data.scenes),days:[
    {scenes:data.scenes.filter(s=>!s.assigned),minutes:40,callTime:'09:30',location:'Plató'}]};
  assert.equal(data.scenes[0].assigned,true);assert.equal(api.snapshot({...target,id:'other'}),null);
  view=false;assert.equal(api.snapshot(target),null);view=true;
  edit=false;await assert.rejects(api.apply(target,action),/permiso/);edit=true;
  await assert.rejects(api.apply(target,{...action,source:'stale'}),/Cambió/);
  assert.equal(days.length,1);
  await assert.rejects(api.apply(target,action),/Sin conexión/);
  fail=false;await api.apply(target,action);assert.equal(days.length,2);assert.equal(refreshes,1);
  assert.deepEqual(days[0],{id:'old',sceneIds:['x']});
  assert.deepEqual(days[1],{id:'new',sceneIds:['y','z'],times:{y:0,z:40},durations:{y:40,z:40},callTime:'09:30',location:'Plató'});
});

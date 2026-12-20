// Same-tab, same-origin, account-bound handoff. The URL carries only a random ID.
export const TRANSFER_KEY='gb-studio.trama-roda.v1';
export function validateTransfer(packet,{uid,target,id,now=Date.now()}){
  if(packet?.version!==1||!uid||packet.uid!==uid||packet.id!==id||!/^[a-f0-9-]{36}$/i.test(id||'')||
    !Number.isFinite(packet.createdAt)||now-packet.createdAt>30*60*1000||packet.createdAt>now+60000||
    packet.target?.id!==target?.id||packet.target?.spaceId!==target?.spaceId||
    typeof packet.text!=='string'||!packet.text.trim()||new TextEncoder().encode(packet.text).length>250000)
    throw Error('El traspaso de Trama venció o no pertenece a esta cuenta y proyecto. Volvé a iniciarlo desde Trama.');
  return packet;
}
export async function consumeTransfer({storage,uid,target,id,apply,now}){
  const raw=storage.getItem(TRANSFER_KEY);let packet;try{packet=JSON.parse(raw);}catch{throw Error('El traspaso de Trama no es válido.');}
  validateTransfer(packet,{uid,target,id,now});
  // Do not delete before a confirmed save: a retry must complete the same import.
  await apply(packet);
  const current=storage.getItem(TRANSFER_KEY);if(current===raw)storage.removeItem(TRANSFER_KEY);
  return packet;
}
export function createTramaImporter({context,canEdit,versions,importText,activate,flush}){
  let running=null;
  return async packet=>{
    const active=context();validateTransfer(packet,{uid:active?.uid,target:active?.project,id:packet.id});
    if(!canEdit())throw Error('Necesitás permiso para editar el guion y el desglose de Roda.');
    if(running)return running;
    running=(async()=>{
      let existing=versions().find(v=>v.source?.tramaTransfer===packet.id);
      if(!existing){
        if(versions().some(v=>v.scenes?.length&&!v.draft))throw Error('Este Roda ya contiene un guion. Creá un proyecto nuevo desde Trama para conservar el existente.');
        await importText(packet.text,{type:'trama',name:packet.title||'Guion de Trama',tramaTransfer:packet.id});
        existing=versions().find(v=>v.source?.tramaTransfer===packet.id);
        if(!existing)throw Error('La importación no se completó. Volvé a intentar.');
      }
      const fresh=context();if(fresh?.uid!==active.uid||fresh?.project?.id!==active.project.id||fresh?.project?.spaceId!==active.project.spaceId)throw Error('Tu cuenta o proyecto cambió.');
      if(!canEdit())throw Error('Tu permiso de edición cambió.');
      await activate(existing);await flush();
    })();
    try{return await running;}finally{running=null;}
  };
}

// Studio supplies authenticated reads and its own versioned screenplay importer.
export async function linkTramaVersion(adapter, projectId, script, toRoda) {
  if (!adapter.canEdit()) throw Error('Necesitás permiso para editar el guion y el desglose.');
  const text = toRoda(script).trim();
  const active = adapter.active();
  const source = {type:'trama', name:script.title || 'Guion de Trama',
    tramaProject:projectId, tramaScript:script.id, tramaVersion:script.version || ''};
  const same = active?.source?.tramaProject === projectId &&
    active.source.tramaScript === script.id && active.source.tramaVersion === source.tramaVersion &&
    active.source.name === source.name && active.rawText?.trim() === text;
  if (!same && !await adapter.append(text, source)) throw Error('No se pudo crear la versión.');
  await adapter.flush();
  return !same;
}

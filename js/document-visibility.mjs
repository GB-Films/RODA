export function openRodaDocumentVisibility({document,details,save}){
  const creating=details.canCreate;
  const dialog=document.createElement('dialog');
  dialog.className='roda-message-dialog';
  dialog.setAttribute('aria-labelledby','roda-document-visibility-title');
  dialog.innerHTML=`
    <form>
      <div class="roda-message-heading"><h2 id="roda-document-visibility-title"></h2></div>
      <label class="roda-message-field" data-visibility>Visibilidad
        <select class="input" name="visibility">
          <option value="public">Público dentro del proyecto</option>
          <option value="private">Privado</option>
        </select>
      </label>
      <p data-description></p>
      <fieldset class="roda-document-invitees" hidden>
        <legend>Personas invitadas al documento</legend>
        <p data-empty>Cuando haya colaboradores en el proyecto, podés darles acceso a este documento.</p>
      </fieldset>
      <p class="roda-message-error" role="alert" hidden></p>
      <div class="roda-message-actions">
        <button type="button" class="btn" data-cancel>Cancelar</button>
        <button type="submit" class="btn primary"></button>
      </div>
    </form>`;
  const form=dialog.querySelector('form'),select=form.elements.visibility;
  const invitees=form.querySelector('fieldset'),cancel=form.querySelector('[data-cancel]');
  const submit=form.querySelector('button[type="submit"]'),error=form.querySelector('[role="alert"]');
  const description=form.querySelector('[data-description]');
  form.querySelector('h2').textContent=creating?'Crear documento de Roda':'Acceso al documento privado';
  submit.textContent=creating?'Crear documento':'Guardar acceso';
  form.querySelector('[data-visibility]').hidden=!creating;
  select.value=creating?'public':'private';
  form.querySelector('[data-empty]').hidden=!!details.candidates.length;
  for(const person of details.candidates){
    const label=document.createElement('label'),checkbox=document.createElement('input');
    checkbox.type='checkbox';
    checkbox.name='invitee';
    checkbox.value=person.email;
    checkbox.checked=details.invitedEmails?.includes(person.email)||false;
    label.append(checkbox,person.name?`${person.name} · ${person.email}`:person.email);
    invitees.append(label);
  }
  const update=()=>{
    invitees.hidden=select.value!=='private';
    description.textContent=invitees.hidden
      ?'Visible para las personas del proyecto que tengan acceso a Roda.'
      :'Visible para vos y quienes invites de este proyecto. Cada persona conserva sus permisos de Roda.';
  };
  select.onchange=update;
  update();
  return new Promise(resolve=>{
    let result=null,busy=false;
    dialog.onclose=()=>{dialog.remove();resolve(result);};
    dialog.oncancel=event=>{if(busy)event.preventDefault();};
    cancel.onclick=()=>dialog.close();
    form.onsubmit=async event=>{
      event.preventDefault();
      if(busy)return;
      const selected=invitees.hidden?[]:[...invitees.querySelectorAll('input:checked')].map(input=>input.value);
      const data={invitedEmails:selected,...(creating?{visibility:select.value}:{revision:details.revision})};
      busy=true;submit.disabled=true;cancel.disabled=true;select.disabled=true;invitees.disabled=true;error.hidden=true;
      try{result=await save(creating?'POST':'PATCH',data);dialog.close();}
      catch(failure){error.textContent=failure.message||'No se guardó el acceso. Volvé a intentar.';error.hidden=false;}
      finally{busy=false;submit.disabled=false;cancel.disabled=false;select.disabled=false;invitees.disabled=false;}
    };
    document.body.append(dialog);
    dialog.showModal();
  });
}

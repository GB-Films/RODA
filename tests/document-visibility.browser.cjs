const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {chromium}=require('playwright');

async function run(){
  const browser=await chromium.launch({channel:process.env.RODA_BROWSER_CHANNEL||'msedge'});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    const module=readFileSync(require.resolve('../js/document-visibility.mjs'),'utf8');
    await page.route('http://roda.test/**',route=>route.request().url().endsWith('.mjs')
      ?route.fulfill({contentType:'text/javascript',body:module})
      :route.fulfill({contentType:'text/html',body:'<!doctype html><title>Roda de prueba</title>'}));
    await page.goto('http://roda.test/');
    await page.evaluate(async ()=>{
      const {openRodaDocumentVisibility}=await import('/document-visibility.mjs');
      window.requests=[];
      window.openDocument=details=>{
        window.result=openRodaDocumentVisibility({document,details,save:async (method,data)=>{
          requests.push({method,data});
          if(window.rejectSave)throw Error('No se guardó');
          return {visibility:data.visibility||'private'};
        }});
      };
    });
    const candidate={name:'Ada Prueba',email:'ada@example.test'};
    const create=()=>page.evaluate(c=>{openDocument({canCreate:true,candidates:[c]});},candidate);
    const visibility=page.getByLabel('Visibilidad');
    const invitee=page.getByRole('checkbox',{name:/Ada Prueba/});
    await create();
    assert.equal(await visibility.inputValue(),'public');
    assert.equal(await invitee.isVisible(),false);
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(()=>result),null);
    assert.deepEqual(await page.evaluate(()=>requests),[]);

    await create();
    await visibility.selectOption('private');
    await invitee.check();
    await page.evaluate(()=>{window.rejectSave=true;});
    await page.getByRole('button',{name:'Crear documento'}).click();
    assert.equal(await page.getByRole('alert').textContent(),'No se guardó');
    assert.ok(await invitee.isChecked());
    await page.evaluate(()=>{window.rejectSave=false;});
    await page.getByRole('button',{name:'Crear documento'}).click();
    assert.deepEqual(await page.evaluate(()=>result),{visibility:'private'});
    assert.deepEqual(await page.evaluate(()=>requests.at(-1)),{method:'POST',data:{visibility:'private',invitedEmails:[candidate.email]}});

    await page.evaluate(c=>{openDocument({canManage:true,revision:2,candidates:[c],invitedEmails:[c.email]});},candidate);
    assert.equal(await visibility.isVisible(),false);
    await invitee.uncheck();
    await page.getByRole('button',{name:'Guardar acceso'}).click();
    assert.deepEqual(await page.evaluate(()=>requests.at(-1)),{method:'PATCH',data:{revision:2,invitedEmails:[]}});
  }finally{await browser.close();}
}

run().catch(error=>{console.error(error);process.exitCode=1;});

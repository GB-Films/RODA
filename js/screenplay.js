(function(root){
  const categories = ['cast','props','wardrobe','art','makeup','sound','sfx','vfx','vehicles','animals','extras'];
  const labels = {cast:'Cast',props:'Props',wardrobe:'Vestuario',art:'Arte',makeup:'Maquillaje',sound:'Sonido',sfx:'SFX',vfx:'VFX',vehicles:'Vehículos',animals:'Animales',extras:'Extras'};
  const normalize = s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const parserVersion=5;
  const prefix=/^(?:(?:INT|EXT)\.?\s*\/\s*(?:INT|EXT)\.?|[IE]\/[IE]\.?|INTERIOR|EXTERIOR|INT|EXT)(?=$|[\s.:–—-])\s*[.:–—-]?\s*/i;
  const moment=/\b(AMANECER|DAWN|ATARDECER|TARDE|SUNSET|DUSK|NOCHE|NIGHT|D[IÍ]A|DAY|MAÑANA|MORNING)\b/i;
  function headingMetadata(heading){
    const text=String(heading||'').trim();
    const token=text.match(prefix)?.[0]||'';
    const intExt=/^(?:INT|INTERIOR|I\/)/i.test(token)?'Int':/^(?:EXT|EXTERIOR|E\/)/i.test(token)?'Ext':'';
    let location=text.replace(prefix,'').trim(),timeOfDay='';
    const parts=location.split(/\s*[-–—]\s*/);
    let found=-1;
    for(let i=parts.length-1;i>=0;i--)if(moment.test(parts[i])){found=i;break;}
    const match=(found>=0?parts[found]:location).match(moment);
    if(match){
      const word=normalize(match[1]);timeOfDay=/amanecer|dawn/.test(word)?'Amanecer':/atardecer|tarde|sunset|dusk/.test(word)?'Atardecer':/noche|night/.test(word)?'Noche':'Día';
      location=found>0?parts.slice(0,found).join(' - '):location.slice(0,location.search(moment)).trim();
    }
    return {intExt,location,timeOfDay};
  }
  function parse(text,extraKeywordsCsv=''){
    const lines=String(text||'').replace(/\r\n?|\u2028|\u2029/g,'\n').split('\n');
    const extra=String(extraKeywordsCsv).split(',').map(s=>s.trim().toUpperCase()).filter(Boolean);
    const canonical=n=>String(n).replace(/^0+(?=\d)/,'').toUpperCase();
    function standard(line){
      const t=line.replace(/^\.(?=\S)/,'').trim();
      if(extra.some(k=>t.toUpperCase().startsWith(k)))return true;
      if(!prefix.test(t))return false;
      // Full words inside action prose are not sluglines ("Interior ambulancia, vemos…").
      if(/^(INTERIOR|EXTERIOR)\b/i.test(t))return t.length<=160&&!/[,;!?]/.test(t)&&(t===t.toUpperCase()||/\s[-–—]\s/.test(t)&&moment.test(t));
      return t.length<=200;
    }
    function heading(line){
      const t=line.trim().replace(/^#{1,6}\s+/,'').replace(/^\*\*(.*?)\*\*$/,'$1');
      const labeled=t.match(/^(?:ESCENA|SCENE|ESC\.?)\s*(?:N[º°o.]?\s*)?(\d+[A-Za-z]*)(?:\s*[.:)–—-]\s*|\s+|$)(.*)$/i);
      if(labeled)return {number:canonical(labeled[1]),title:labeled[2].trim(),explicit:true};
      const numbered=t.match(/^\(?\s*(\d+[A-Za-z]*)\s*\)?(?:[.):–—-]\s*|\s+)(.*)$/);
      const title=(numbered?numbered[2]:t).replace(/^\.(?=\S)/,'');
      return standard(title)?{number:numbered?canonical(numbered[1]):null,title,explicit:false}:null;
    }
    const scenes=[];let current=null,chapter='',autoNumber=1;
    function finish(){if(!current)return;const body=current.lines.join('\n').trim();const meta=headingMetadata(current.slugline);scenes.push({number:current.number,chapter:current.chapter,sourceLine:current.sourceLine,slugline:current.slugline,...meta,body,summary:body.replace(/\s+/g,' ').slice(0,220),autoNumbered:current.autoNumbered});current=null;}
    for(let i=0;i<lines.length;i++){
      const line=lines[i].replace(/\s+$/,'');
      const ch=line.trim().match(/^(?:CAP[ÍI]TULO|EPISODIO|EP\.?|CHAPTER)\s*[:.\-]?\s*(\d{1,3})\b/i);
      if(ch){finish();chapter=Number(ch[1]);autoNumber=1;continue;}
      const h=heading(line);
      if(h){
        finish();
        const sourceLine=i;
        if(h.explicit&&!h.title){let j=i+1;while(j<lines.length&&!lines[j].trim())j++;if(j<lines.length&&standard(lines[j].trim())){h.title=lines[j].trim();i=j;}}
        const number=h.number||String(autoNumber);autoNumber=Math.max(autoNumber+1,parseInt(number,10)+1);
        current={number,chapter,sourceLine,slugline:h.title||'ESCENA '+number,lines:[],autoNumbered:!h.number};
      }else if(current)current.lines.push(line);
    }
    finish();
    const chapters=new Map();for(const sc of scenes)(chapters.get(sc.chapter)||chapters.set(sc.chapter,[]).get(sc.chapter)).push(sc);
    for(const group of chapters.values()){
      // Inserting an unnumbered heading between numbered scenes must not duplicate the next number.
      if(group.some(sc=>sc.autoNumbered)&&new Set(group.map(sc=>sc.number)).size!==group.length)group.forEach((sc,i)=>{sc.number=String(i+1);});
    }
    for(const group of chapters.values()){
      const reserved=new Set(group.map(sc=>sc.number)),used=new Set();
      for(const sc of group){if(used.has(sc.number)){
        const original=sc.number,base=original.match(/^\d+/)?.[0]||original;let n=0,candidate;
        do{let value=++n,suffix='';while(value){value--;suffix=String.fromCharCode(65+value%26)+suffix;value=Math.floor(value/26);}candidate=base+suffix;}while(reserved.has(candidate)||used.has(candidate));
        sc.sourceNumber=original;sc.number=candidate;reserved.add(candidate);
      }used.add(sc.number);}
    }
    for(const sc of scenes)delete sc.autoNumbered;
    return scenes;
  }
  // These are suggestions grounded in words actually present in the scene, never inferred budgets or crew.
  const vocabulary = {
    props:['pistola','revolver','cuchillo','telefono','celular','carta','maleta','valija','mochila','llave','vaso','botella','copa','libro','computadora','laptop','paraguas','linterna','cigarrillo','reloj','dinero','arma'],
    wardrobe:['sombrero','abrigo','camisa','vestido','uniforme','traje','zapatos','botas','mascara','casco','guantes'],
    art:['mesa','silla','sofa','cama','cuadro','espejo','cartel','lampara'],
    makeup:['maquillaje','herida','sangre','cicatriz','peluca','moreton'],
    sound:['musica','sirena','telefono suena','timbre','disparo','explosion','trueno'],
    sfx:['lluvia','humo','fuego','explosion','disparo','viento','nieve'],
    vfx:['pantalla verde','croma','efecto digital','vfx','criatura digital'],
    vehicles:['auto','coche','camion','camioneta','moto','bicicleta','helicoptero','barco','tren','ambulancia','taxi'],
    animals:['perro','gato','caballo','pajaro'],
    extras:['multitud','peatones','clientes','publico','manifestantes','soldados','invitados']
  };
  // Match production terms and their common script variants; keep the same label across scenes.
  const productionTerms={
    props:['disco','caja|cajita','billete','moneda','muñeco|muñequito','auriculares|auricular','radio','dona','consola|playstation|ps2|play 2','botón|botones','bolso','maletín','chip','tarjeta','credencial','micrófono','martini','brazalete','botonera','billetera','bazooka|bazuca','celular|celu'],
    wardrobe:['gorra','anteojos|gafas|lentes','campera','pantalón|pantalones','remera','zapatilla','chaleco','disfraz','corbata','vestuario'],
    art:['sillón|sillones','mostrador','escritorio','televisor|tele','butaca','estantería','cortina','vidriera','grafiti|graffiti'],
    makeup:['maquillaje','sangre falsa','hematoma','magulladura','prótesis','quemadura','rasguño','tatuaje','barba postiza'],
    sound:['bocina','auricular de comunicación','efectos de sonido|sound effects|sounds effects','alarma','portazo','frenada','sirena policial','voz en off'],
    sfx:['humo artificial','chispa','pirotecnia','vidrio roto','lluvia artificial'],
    vfx:['gameplay','chroma|chroma key|pantalla verde','toma IA|tomas IA|primer plano IA','render 3D|modelos 3D','animación','composición digital','pantalla de eliminación'],
    vehicles:['patrullero','moto de agua','helicóptero','furgoneta','limusina','lancha','avioneta'],
    animals:['paloma','serpiente','vaca','oveja','loro'],
    extras:['policías','transeúntes','figurantes','hinchas','guardias','bailarines']
  };
  const elementDetectionVersion=1;
  const termPatterns=Object.entries(productionTerms).flatMap(([category,terms])=>terms.map(term=>{
    const variants=term.split('|');
    const pattern=variants.map(value=>normalize(value)+(value.endsWith('s')?'':'(?:s|es)?')).join('|');
    return {category,label:variants[0],pattern:new RegExp('(?<![\\p{L}\\p{N}])(?:'+pattern+')(?![\\p{L}\\p{N}])','u')};
  }));
  function addProductionTerms(elements,text){
    const normalized=normalize(text);
    for(const {category,label,pattern} of termPatterns){
      if(!pattern.test(normalized))continue;
      const list=elements[category]??=[];
      if(!list.some(item=>normalize(item)===normalize(label)||pattern.test(normalize(item))))list.push(label);
    }
  }
  function upgradeElements(scene,source){
    if(scene.elementDetectionVersion>=elementDetectionVersion)return false;
    scene.elements??={};
    addProductionTerms(scene.elements,source.body);
    scene.elementDetectionVersion=elementDetectionVersion;
    return true;
  }
  function breakdown(scene){
    const elements=Object.fromEntries(categories.map(c=>[c,[]]));
    const text=String(scene.body||'');
    const normalized=normalize(text);
    const add=(cat,item)=>{if(item&&!elements[cat].some(x=>normalize(x)===normalize(item)))elements[cat].push(item);};
    for(const [cat,words] of Object.entries(vocabulary))for(const word of words){
      const re=new RegExp('(?<![\\p{L}\\p{N}])'+word+'(?:s|es)?(?![\\p{L}\\p{N}])','u');
      const match=normalized.match(re);if(match)add(cat,match[0]);
    }
    addProductionTerms(elements,text);
    const lines=text.split(/\r?\n/);
    for(let i=0;i<lines.length;i++){
      const line=lines[i].trim();
      const cue=line.replace(/^@/,'').replace(/\s*\([^)]*\)\s*$/,'').replace(/\^$/,'').trim();
      let next=i+1;while(next<lines.length&&!lines[next].trim())next++;
      const excluded=/^(?:INT|EXT|INTERIOR|EXTERIOR|ESCENA|SCENE|CORTE|CUT|FADE|FUNDIDO|DISUELVE|TRANSICION|CONTINU[OA]|FIN|TITLE|TITULO|CAP[IÍ]TULO|EPISODIO|NOTAS?\s+DE\s+PRODUCCI[ÓO]N|INDICACIONES|REPARTO|PERSONAJES|SONIDO|M[ÚU]SICA|VFX|SFX|IA|C[ÁA]MARA\s+LENTA)\b/i;
      if(cue.length<90&&/^[\p{Lu}\p{N}][\p{Lu}\p{N} .,’'&/_-]*$/u.test(cue)&&!excluded.test(cue)&&!/[.!?:]$/.test(cue)&&next<lines.length&&next-i<=4&&(!/^[\p{Lu}\s]+$/u.test(lines[next].trim())||line.startsWith('@'))){
        // A shared dialogue cue names several people, never a new combined character.
        for(const name of cue.split(/\s*(?:,|&|\/)\s*|\s+(?:Y|E|AND)\s+/).filter(Boolean))if(name.length<55)add('cast',name);
      }
      // Explicit production tags allow unusual elements to be recognized without guessing.
      for(const match of line.matchAll(/\[([^:\]]+):\s*([^\]]+)\]/g)){
        const key=normalize(match[1]);const cat=categories.find(c=>normalize(c)===key||normalize(labels[c])===key);
        if(cat)for(const item of match[2].split(/[,;]/))add(cat,item.trim());
      }
    }
    return elements;
  }
  function docsLink(value){
    let u;try{u=new URL(String(value).trim());}catch{throw Error('Pegá un enlace de Google Docs válido.');}
    const match=u.pathname.match(/^\/document\/(?:u\/\d+\/)?d\/([a-zA-Z0-9_-]+)(?:\/|$)/);
    if(u.protocol!=='https:'||u.hostname!=='docs.google.com'||!match||match[1]==='e')throw Error('El enlace debe ser un documento editable de docs.google.com.');
    return {id:match[1],url:'https://docs.google.com/document/d/'+match[1]+'/edit'};
  }
  function docsText(doc){
    const parts=[];
    function content(items){for(const item of items||[]){
      if(item.paragraph)parts.push((item.paragraph.elements||[]).map(e=>e.textRun?.content||'').join(''));
      if(item.table)for(const row of item.table.tableRows||[])for(const cell of row.tableCells||[])content(cell.content);
      if(item.sectionBreak)parts.push('\n');
    }}
    function tabs(items){for(const tab of items||[]){content(tab.documentTab?.body?.content);tabs(tab.childTabs);}}
    if(doc.tabs?.length)tabs(doc.tabs);else content(doc.body?.content);
    return parts.join('').trim();
  }
  function sceneKey(scene){return String(scene.chapter||'')+'|'+String(scene.number||'').trim().toUpperCase();}
  function pdfLines(items){
    const rows=[];
    for(const item of items){if(!item.str?.trim())continue;const y=item.transform[5],x=item.transform[4];let row=rows.find(r=>Math.abs(r.y-y)<2);if(!row){row={y,items:[]};rows.push(row);}row.items.push({x,text:item.str});}
    return rows.sort((a,b)=>b.y-a.y).map(r=>r.items.sort((a,b)=>a.x-b.x).map(i=>i.text).join(' ')).join('\n');
  }
  const libraries={};
  function script(url){return libraries[url]||(libraries[url]=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=url;s.onload=resolve;s.onerror=()=>{delete libraries[url];s.remove();reject(Error('No pudimos abrir el archivo. Revisá tu conexión e intentá de nuevo.'));};document.head.append(s);}));}
  async function readFile(file,withFormat=false){
    if(file.size>20*1024*1024)throw Error('El archivo supera los 20 MB. Exportá una copia más liviana.');
    const ext=file.name.split('.').pop().toLowerCase();let text,format;
    if(['txt','fountain'].includes(ext))text=await file.text();
    else if(ext==='docx'){
      if(root.RodaScriptDocument){const result=await root.RodaScriptDocument.readWord(await file.arrayBuffer());text=result.text;format=result.format;}else {
      await script('js/vendor/mammoth.browser.js');
      text=(await root.mammoth.extractRawText({arrayBuffer:await file.arrayBuffer()})).value;
    }}else if(ext==='pdf'){
      const pdf=await import('./vendor/pdf.mjs');pdf.GlobalWorkerOptions.workerSrc=new URL('js/vendor/pdf.worker.mjs',document.baseURI).href;
      const buffer=await file.arrayBuffer();
      if(withFormat&&root.RodaScriptPages){format={version:1,source:'pdf'};try{format.pdf=root.RodaScriptPages.capture(buffer);}catch(error){format.pageWarning=error.message;}}
      const task=pdf.getDocument({data:new Uint8Array(buffer),isEvalSupported:false});
      try{const doc=await task.promise;if(doc.numPages>500)throw Error('El PDF supera las 500 páginas.');const pages=[];for(let n=1;n<=doc.numPages;n++){const page=await doc.getPage(n);pages.push(pdfLines((await page.getTextContent()).items));}text=pages.join('\n\n');}finally{await task.destroy();}
    }else throw Error('Usá un PDF con texto, DOCX, TXT o Fountain.');
    if(!text?.trim())throw Error('No encontramos texto en el archivo. Si el PDF está escaneado, cargá una copia con texto seleccionable.');
    text=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
    return withFormat?{text,format}:text;
  }
  const api={elementDetectionVersion,upgradeElements,parserVersion,parse,headingMetadata,categories,labels,breakdown,docsLink,docsText,sceneKey,pdfLines,readFile};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.RodaScreenplay=api;
})(typeof window!=='undefined'?window:globalThis);

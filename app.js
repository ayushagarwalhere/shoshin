/* Shoshin browser processing MVP. Files are never sent to a server. */
(() => {
  const { PDFDocument, StandardFonts, rgb } = PDFLib;
  pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  const definitions = [
    ['▤','Merge PDFs','Combine files into one PDF','pdf','multiple'], ['✂','Split PDF','Keep a page range','pdf'],
    ['↓','Compress PDF','Reduce size by rasterizing pages','pdf'], ['×','Remove pages','Remove selected page numbers','pdf'],
    ['▧','Images to PDF','Turn photos into a PDF','image','multiple'], ['▣','PDF pages to images','Download PDF pages as PNG images','pdf'],
    ['✍','Add a signature','Place a typed signature on the first page','pdf'], ['▨','Redact a PDF','Not available yet: secure redaction needs a dedicated implementation','pdf'],
    ['◉','Resize passport photo','Set photo dimensions and download JPG','image'], ['◇','HEIC to JPG','Convert browser-supported images to JPG','image'],
    ['≡','Extract PDF text','Copy selectable text from a PDF','pdf'], ['⇄','Compare documents','Choose two PDFs to compare text','pdf','multiple']
  ];
  let current = definitions[0], files = [];
  const input = document.getElementById('file'), drop = document.getElementById('drop'), controls = document.getElementById('controls');
  const grid = document.getElementById('grid'), status = document.getElementById('fileline');
  const toolInputAccept = d => d[3] === 'pdf' ? '.pdf,application/pdf' : '.jpg,.jpeg,.png,.webp,.heic,image/*';
  const pick = d => {
    current = d; files = []; input.value = ''; input.multiple = d[4] === 'multiple'; input.accept = toolInputAccept(d);
    document.querySelectorAll('.tool').forEach(x => x.classList.toggle('active', x.dataset.name === d[1]));
    document.getElementById('selectedTool').textContent = d[1]; status.textContent = '';
    controls.replaceChildren();
    if (d[1] === 'Split PDF') controls.innerHTML = '<label>Pages to keep <input id="range" placeholder="1-3, 5" aria-label="Pages to keep"></label>';
    if (d[1] === 'Remove pages') controls.innerHTML = '<label>Pages to remove <input id="range" placeholder="2, 4-6" aria-label="Pages to remove"></label>';
    if (d[1] === 'Resize passport photo') controls.innerHTML = '<label>Width (px) <input id="width" type="number" min="1" value="413"></label><label>Height (px) <input id="height" type="number" min="1" value="531"></label><label>JPEG quality <input id="quality" type="number" min="0.1" max="1" step="0.05" value="0.9"></label>';
    if (d[1] === 'Add a signature') controls.innerHTML = '<label>Signature text <input id="signature" placeholder="Type your name"></label>';
    if (d[1] === 'Compress PDF') controls.innerHTML = '<label>Image quality <input id="quality" type="number" min="0.2" max="0.95" step="0.05" value="0.65"></label><small>Text becomes page images in this smaller output.</small>';
    if (d[1] === 'Redact a PDF') controls.innerHTML = '<small>Secure redaction is intentionally disabled until the output can be verified to remove hidden text and graphics.</small>';
    const go = document.createElement('button'); go.className='choose process'; go.textContent='Process file'; go.disabled=d[1]==='Redact a PDF'; go.onclick=process;
    if (d[1] !== 'Redact a PDF') controls.append(go);
    if (d[1] === 'Extract PDF text' || d[1] === 'Compare documents') controls.insertAdjacentHTML('beforeend','<textarea id="textout" rows="5" readonly placeholder="Results appear here"></textarea>');
    document.getElementById('file').click();
  };
  definitions.forEach(d => { const el=document.createElement('article'); el.className='tool';el.tabIndex=0;el.dataset.name=d[1];el.innerHTML=`<div class="ico">${d[0]}</div><b>${d[1]}</b><small>${d[2]}</small>`;el.onclick=()=>pick(d);el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(d)}};grid.append(el); });
  document.getElementById('choose').onclick=()=>input.click(); input.onchange=()=>{files=[...input.files];status.textContent=files.map(f=>`${f.name} · ${(f.size/1048576).toFixed(2)} MB`).join(' + ')};
  drop.ondragover=e=>{e.preventDefault();drop.classList.add('drag')};drop.ondragleave=()=>drop.classList.remove('drag');drop.ondrop=e=>{e.preventDefault();drop.classList.remove('drag');files=[...e.dataTransfer.files];status.textContent=files.map(f=>f.name).join(' + ')};
  const bytes = f => f.arrayBuffer();
  const download = (blob,name) => {const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)};
  const pageSet = (value,max) => {const out=new Set();for(const part of value.split(',').map(x=>x.trim()).filter(Boolean)){const m=part.match(/^(\d+)(?:\s*-\s*(\d+))?$/);if(!m)throw Error('Use pages like 1-3, 5.');let a=+m[1],b=+(m[2]||m[1]);if(a<1||b<a||b>max)throw Error(`Page numbers must be between 1 and ${max}.`);for(let n=a;n<=b;n++)out.add(n-1)}return [...out].sort((a,b)=>a-b)};
  async function process(){if(!files.length){input.click();return}const btn=controls.querySelector('.process');btn.disabled=true;btn.textContent='Working…';try{const name=current[1];
    if(name==='Merge PDFs'||name==='Remove pages'||name==='Split PDF'){const src=await PDFDocument.load(await bytes(files[0]));let indices=src.getPageIndices();if(name!=='Merge PDFs'){const selected=pageSet(document.getElementById('range').value,indices.length);indices=name==='Split PDF'?selected:indices.filter(i=>!selected.includes(i));if(!indices.length)throw Error('Choose at least one page to keep.')}const out=await PDFDocument.create();const pages=await out.copyPages(src,indices);pages.forEach(p=>out.addPage(p));if(name==='Merge PDFs'){for(const f of files.slice(1)){const other=await PDFDocument.load(await bytes(f));(await out.copyPages(other,other.getPageIndices())).forEach(p=>out.addPage(p))}}download(new Blob([await out.save()],{type:'application/pdf'}),'shoshin.pdf')}
    else if(name==='Images to PDF'){const out=await PDFDocument.create();for(const f of files){const data=new Uint8Array(await bytes(f));let img;if(/png/i.test(f.type)||/\.png$/i.test(f.name))img=await out.embedPng(data);else img=await out.embedJpg(data);const p=out.addPage([img.width,img.height]);p.drawImage(img,{x:0,y:0,width:img.width,height:img.height})}download(new Blob([await out.save()],{type:'application/pdf'}),'shoshin-images.pdf')}
    else if(name==='PDF pages to images'||name==='Compress PDF'||name==='Extract PDF text'){const doc=await pdfjsLib.getDocument({data:await bytes(files[0])}).promise;let extracted='';if(name==='Compress PDF'){const out=await PDFDocument.create(),q=+document.getElementById('quality').value;for(let n=1;n<=doc.numPages;n++){const page=await doc.getPage(n),vp=page.getViewport({scale:1.5}),c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;await page.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',q));const img=await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));const p=out.addPage([vp.width,vp.height]);p.drawImage(img,{x:0,y:0,width:vp.width,height:vp.height})}download(new Blob([await out.save()],{type:'application/pdf'}),'shoshin-compressed.pdf')}else{for(let n=1;n<=doc.numPages;n++){const page=await doc.getPage(n);if(name==='Extract PDF text'){const c=await page.getTextContent();extracted+=c.items.map(i=>i.str).join(' ')+'\n'}else{const vp=page.getViewport({scale:1.5}),c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;await page.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;download(await new Promise(r=>c.toBlob(r,'image/png')),'page-'+n+'.png')}}if(name==='Extract PDF text')document.getElementById('textout').value=extracted}}
    else if(name==='Resize passport photo'||name==='HEIC to JPG'){const img=new Image();img.src=URL.createObjectURL(files[0]);await img.decode();const c=document.createElement('canvas');c.width=name==='Resize passport photo'?+document.getElementById('width').value:img.naturalWidth;c.height=name==='Resize passport photo'?+document.getElementById('height').value:img.naturalHeight;c.getContext('2d').drawImage(img,0,0,c.width,c.height);download(await new Promise(r=>c.toBlob(r,'image/jpeg',Math.min(1,+document.getElementById('quality')?.value||.9))),'shoshin.jpg');URL.revokeObjectURL(img.src)}
    else if(name==='Add a signature'){const pdf=await PDFDocument.load(await bytes(files[0]));const p=pdf.getPages()[0];p.drawText(document.getElementById('signature').value||'Signature',{x:55,y:65,size:22,font:await pdf.embedFont(StandardFonts.TimesRomanItalic),color:rgb(.12,.12,.12)});download(new Blob([await pdf.save()],{type:'application/pdf'}),'shoshin-signed.pdf')}
    else if(name==='Compare documents'){if(files.length<2)throw Error('Choose two PDFs to compare.');let strings=[];for(const f of files.slice(0,2)){const d=await pdfjsLib.getDocument({data:await bytes(f)}).promise;let s='';for(let n=1;n<=d.numPages;n++)s+=(await (await d.getPage(n)).getTextContent()).items.map(x=>x.str).join(' ');strings.push(s)}document.getElementById('textout').value=strings[0]===strings[1]?'The extracted text matches.':'The extracted text differs. This compares text only, not layout or images.'}
    status.textContent='Done. Your result is ready.';
  }catch(e){status.textContent=e.message||'Could not process this file.'}finally{btn.disabled=false;btn.textContent='Process file'}}
})();


// Imported images never leave this browser. Only normalized PNG pixels are stored.
window.LogoLibrary=(()=>{
  const $=id=>document.getElementById(id);
  const storageKey='lensaid.public.logos.v1';
  const entries=new Map();
  const allowed=k=>k==='personal'||Object.hasOwn(FrameBrand.names,k);
  const title=k=>k==='personal'?'个人签名 / 工作室':FrameBrand.names[k];
  let personal=false,refresh=()=>{},busy=false,temporary=false;
  const notice=msg=>{$('libraryStatus').textContent=msg};
  const pngHeader='data:image/png;base64,';
  async function decode(input) {
    if(input.size>4*1024*1024)throw Error('单个文件请控制在 4 MB 内。');
    const bytes=new Uint8Array(await input.slice(0,32).arrayBuffer());
    const png=[137,80,78,71,13,10,26,10].every((v,i)=>v===bytes[i]);
    let source;
    if(png){
      if(bytes.length<24)throw Error('PNG 文件不完整。');
      const data=new DataView(bytes.buffer);
      if(data.getUint32(16)*data.getUint32(20)>24000000)throw Error('图片分辨率过高，请先缩小。');
      source=new Blob([input],{type:'image/png'});
    }else{
      const xml=await input.text();
      if(/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(xml))throw Error('请选择不含外部声明的 SVG 或 PNG。');
      const doc=new DOMParser().parseFromString(xml,'image/svg+xml'), svg=doc.documentElement;
      if(svg.localName!=='svg'||svg.namespaceURI!=='http://www.w3.org/2000/svg'||doc.querySelector('parsererror'))throw Error('只支持 PNG 或独立 SVG 文件。');
      const safe=['svg','g','path','rect','circle','ellipse','polygon','polyline','line','defs','linearGradient','radialGradient','stop','clipPath','mask','title','desc','text','tspan','style'];
      for(const el of doc.querySelectorAll('*')){
        if(!safe.includes(el.localName)||el.namespaceURI!==svg.namespaceURI||
          [...el.attributes].some(a=>/^on|href|src/i.test(a.localName)||/url\(\s*[^#]/i.test(a.value))||
          (el.localName==='style'&&/@import|url\(/i.test(el.textContent)))throw Error('请使用不含外链或脚本的静态 SVG，也可先转为透明 PNG。');
      }
      let [, ,w,h]=(svg.getAttribute('viewBox')||'').trim().split(/[ ,]+/).map(Number);
      if(!(w>0&&h>0)){
        w=parseFloat(svg.getAttribute('width'));h=parseFloat(svg.getAttribute('height'));
        if(!(w>0&&h>0))throw Error('SVG 缺少有效尺寸。');
        svg.setAttribute('viewBox','0 0 '+w+' '+h);
      }
      const factor=1600/Math.max(w,h);
      svg.setAttribute('width',Math.max(1,Math.round(w*factor)));
      svg.setAttribute('height',Math.max(1,Math.round(h*factor)));
      source=new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml'});
    }
    const url=URL.createObjectURL(source),img=new Image();
    try{img.src=url;await img.decode()}catch{throw Error('图像解码失败，请换用 PNG。')}finally{URL.revokeObjectURL(url)}
    const scale=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
    const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,canvas.width,canvas.height);
    const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    let l=canvas.width,r=-1,t=canvas.height,b=-1;
    for(let p=3;p<pixels.length;p+=4)if(pixels[p]>5){
      const i=(p-3)/4,x=i%canvas.width,y=Math.floor(i/canvas.width);
      l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
    }
    if(r<l)throw Error('图像完全透明，请重新选择。');
    const cropped=document.createElement('canvas');
    cropped.width=r-l+1;cropped.height=b-t+1;
    cropped.getContext('2d').drawImage(canvas,-l,-t);
    const data=cropped.toDataURL('image/png');
    if(data.length>1450000)throw Error('图片细节过多，请简化图形后再导入。');
    return {canvas:cropped,data,aspect:cropped.width/cropped.height};
  }
  function backup(){
    return JSON.stringify({format:'lensaid-logos-1',personal,logos:Object.fromEntries([...entries].map(([k,v])=>[k,v.data]))});
  }
  async function parseBackup(text){
    if(text.length>16000000)throw Error('备份过大。');
    const data=JSON.parse(text);
    if(data?.format!=='lensaid-logos-1'||!data.logos||typeof data.logos!=='object')throw Error('无法读取这份备份。');
    const map=new Map();
    for(const [key,value] of Object.entries(data.logos)){
      if(!allowed(key)||typeof value!=='string'||!value.startsWith(pngHeader+'iVBORw0KGgo'))throw Error('备份含未知条目。');
      const bin=atob(value.slice(pngHeader.length));
      map.set(key,await decode(new Blob([Uint8Array.from(bin,c=>c.charCodeAt(0))])));
    }
    return {map,personal:data.personal===true&&map.has('personal')};
  }
  async function init(onchange){
    refresh=onchange;
    try{
      const stored=localStorage.getItem(storageKey);
      if(stored){
        const restored=await parseBackup(stored);personal=restored.personal;
        for(const [k,v] of restored.map)entries.set(k,v);
      }
    }catch{temporary=true}
    drawPanel();
  }
  function save(msg){
    try{localStorage.setItem(storageKey,backup());temporary=false}catch{temporary=true}
    drawPanel();notice(temporary?'浏览器未能持久保存本次修改，请立即备份。':msg);
    refresh();
  }
  function drawPanel(){
    const k=$('bindBrand').value, entry=entries.get(k);
    $('libraryCount').textContent=entries.size+' 个';
    $('logoSample').replaceChildren();
    if(entry){const img=new Image();img.src=entry.data;img.alt=title(k);$('logoSample').append(img)}
    else $('logoSample').textContent=k==='personal'?'签名预览':title(k);
    $('uploadMark').textContent=entry?'替换图案':'导入 PNG / SVG';
    $('deleteMark').disabled=!entry;
    $('backupMarks').disabled=!entries.size;
    $('usePersonal').checked=personal;
    $('usePersonal').disabled=!entries.has('personal');
    $('markLinks').hidden=k==='personal';
    const name=encodeURIComponent(title(k));
    $('searchCommons').href='https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search='+name+'%20logo%20svg';
    $('searchWeb').href='https://www.bing.com/search?q='+name+'%20official%20brand%20guidelines%20logo';
    $('savedBrands').replaceChildren();
    for(const [id,e] of entries){
      const btn=document.createElement('button');btn.type='button';
      btn.textContent=title(id);btn.setAttribute('aria-pressed',String(id===k));
      btn.onclick=()=>{$('bindBrand').value=id;drawPanel()};
      $('savedBrands').append(btn);
    }
    notice(temporary?'本机存储受限或读取失败，请备份本次修改。':entry?'已绑定，可在编辑器里预览效果。':'请使用你拥有或获准使用的图案。');
  }
  function open(key){
    $('bindBrand').value=allowed(key)?key:'personal';drawPanel();$('logoLibrary').showModal();
  }
  for(const key of ['personal',...Object.keys(FrameBrand.names)])$('bindBrand').append(new Option(title(key),key));
  $('bindBrand').onchange=drawPanel;
  $('closeLibrary').onclick=()=>$('logoLibrary').close();
  $('usePersonal').onchange=()=>{personal=$('usePersonal').checked;save(personal?'所有照片优先使用个人签名。':'已恢复逐张匹配。')};
  $('deleteMark').onclick=()=>{
    const k=$('bindBrand').value;
    if(!confirm('从本机移除 '+title(k)+' 的图案？'))return;
    entries.delete(k);if(k==='personal')personal=false;save('已移除图案。');
  };
  $('backupMarks').onclick=()=>{
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([backup()],{type:'application/json'}));a.download='Lensaid-Logos.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  };
  for(const [button,file] of [['uploadMark','markFile'],['restoreMarks','backupFile']]){
    $(button).onclick=()=>$(file).click();
    $(file).onchange=async()=>{
      const input=$(file).files[0],k=$('bindBrand').value;
      $(file).value='';if(!input||busy)return;
      busy=true;$('libraryBody').inert=true;notice('正在处理…');
      try{
        if(file==='markFile'){
          const entry=await decode(input);
          entries.set(k,entry);if(k==='personal')personal=true;
          save(k==='personal'?'个人签名已启用。':'已绑定 '+title(k)+'，同品牌照片会自动使用。');
        }else{
          if(input.size>16000000)throw Error('备份过大。');
          const restored=await parseBackup(await input.text());
          if(!restored.map.size)throw Error('备份中没有图案。');
          if(entries.size&&!confirm('合并这份备份并替换同名图案？')){drawPanel();return}
          for(const [id,item] of restored.map)entries.set(id,item);
          personal=restored.personal;$('bindBrand').value=restored.map.keys().next().value;save('已恢复 '+restored.map.size+' 个图案。');
        }
      }catch(e){notice(e.message||'请检查文件格式。')}
      finally{busy=false;$('libraryBody').inert=false}
    };
  }
  $('logoLibrary').oncancel=e=>{if(busy)e.preventDefault()};
  return {init,open,get:key=>entries.get(key),choose:key=>personal?'personal':entries.has(key)?key:''};
})();

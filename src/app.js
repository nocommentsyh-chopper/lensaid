/* 光笺 / Lensaid — all image processing stays in this browser. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const core = window.FrameCore;
  const defaults = { ...FrameDesign.defaults, style: 'classic', margin: 4, fontScale: 1, params: true, time: true, location: false, lens: false, precise: false, locationText: '', signature: '', exportSize: '4096' };
  let settings = { ...defaults };
  try { settings = { ...defaults, ...JSON.parse(localStorage.getItem('guangjian.settings') || '{}') }; } catch {}
  if (!Object.hasOwn(FrameDesign.themes,settings.style)) settings.style = 'classic';
  settings.margin = Math.max(2, Math.min(8, Number(settings.margin) || 4));
  settings.fontScale = Math.max(.8, Math.min(1.4, Number(settings.fontScale) || 1));
  if (!['2560','4096','original'].includes(settings.exportSize)) settings.exportSize = '4096';
  if (!['auto','1440','1080'].includes(settings.momentsSize)) settings.momentsSize='auto';
  if (!['portrait','standard','landscape','square','natural'].includes(settings.rednoteSize)) settings.rednoteSize='portrait';
  if (!['','moments','rednote'].includes(settings.target)) settings.target='';
  const photos = [];
  let currentId = null, demo = null, importing = false, exporting = false, cancelled = false, comparing = false, renderVersion = 0;
  let toastTimer, renderTimer, resultUrl = null, batchResultUrls = [], styleKey = null;
  const styleNames = Object.fromEntries([...document.querySelectorAll('.style-card')].map(el=>[el.dataset.style,el.textContent.trim()]));
  function toast(message, duration = 5000) {
    $('toast').textContent = message; $('toast').classList.add('visible');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('visible'), duration);
  }
  const tick = () => new Promise(resolve => setTimeout(resolve, 0));
  const current = () => photos.find(p => p.id === currentId) || demo;
  const selected = () => photos.filter(p => p.selected);
  const shareSupported = (() => {
    try {
      return !!navigator.share && !!navigator.canShare?.({files:[new File(['x'],'photo.jpg',{type:'image/jpeg'})]});
    } catch { return false; }
  })();
  $('useShareLabel').hidden=!shareSupported;
  $('useShare').hidden=!shareSupported;
  const handheld=/iPhone|iPad|iPod|Android/.test(navigator.userAgent) ||
    (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
  $('useShare').value=shareSupported && handheld ? 'share' : 'download';
  function preferShare(){return shareSupported && $('useShare').value==='share';}
  function actionButton(label,handler) {
    const b=document.createElement('button');
    b.type='button'; b.textContent=label; b.onclick=handler;
    return b;
  }
  function showSaveDialog(files,target,downloads,issues=[]) {
    if(!files.length) return;
    $('saveTitle').textContent=`${platformNames[target]||'作品'} · ${files.length} 张`;
    $('saveActions').replaceChildren();
    $('saveDownloads').replaceChildren();
    $('saveHint').textContent='在系统菜单中选择“存储图像”。'+issues.join(' ');
    for(const {name,url} of downloads) {
      const a=document.createElement('a');
      a.download=name; a.href=url; a.textContent=files.length>1 ? '下载 '+name : '直接下载文件';
      $('saveDownloads').append(a);
    }
    function addGroup(group,index) {
      let supported=false;
      try { supported=navigator.canShare({files:group}); } catch {}
      if(!supported && group.length>1) {
        const mid=Math.ceil(group.length/2);
        addGroup(group.slice(0,mid),index); addGroup(group.slice(mid),index+mid); return;
      }
      const range=group.length===1 ? '第 '+(index+1)+' 张' : `第 ${index+1}–${index+group.length} 张`;
      const button=actionButton(files.length===group.length ? '保存到相册 / 分享' : '保存 / 分享 '+range,async()=>{
        try {
          await navigator.share({files:group});
          button.textContent='再次分享 '+range;
        } catch(error) {
          if(error.name==='AbortError') return;
          $('saveHint').textContent='系统未完成分享，可分组重试或直接下载。';
          if(group.length>1) {
            button.remove();
            group.forEach((file,i)=>addGroup([file],index+i));
          }
        }
      });
      button.className='primary-button';
      if(supported) $('saveActions').append(button);
      else $('saveHint').textContent='当前系统无法分享部分图片，请使用下方下载。';
    }
    for(let i=0;i<files.length;i+=9) addGroup(files.slice(i,i+9),i);
    $('saveDialog').showModal();
  }
  $('closeSave').onclick=()=>$('saveDialog').close();
  $('saveDialog').onclose=()=>{ $('saveActions').replaceChildren(); $('saveDownloads').replaceChildren(); };
  function releaseCanvas(canvas) { canvas.width = 1; canvas.height = 1; }
  async function loadImage(url) {
    const image = new Image(); image.decoding = 'async'; image.src = url;
    await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = () => reject(new Error('浏览器无法解码这张照片，请转成 JPG 后重试。')); });
    if (!image.naturalWidth || !image.naturalHeight) throw new Error('照片尺寸无效。');
    return image;
  }
  async function blobFromCanvas(canvas) {
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .95));
    if (!blob || blob.size < 100) throw new Error('画布导出失败，请降低导出尺寸。');
    return blob;
  }
  const targetNames={'':'通用',moments:'朋友圈',rednote:'小红书'};
  const sizeIds={'':'exportSize',moments:'momentsSize',rednote:'rednoteSize'};
  const exportItems=()=> $('scope').value==='current' && photos.length ? [current()] : selected();
  function edgeFor(item,snapshot){
    if(snapshot.target==='rednote')return 1920;
    if(snapshot.target==='moments')return core.momentsEdge(item,snapshot);
    return snapshot.exportSize==='original' ? 0 : Number(snapshot.exportSize);
  }
  function layoutFor(item,snapshot,edge){
    const g=snapshot.target==='rednote' ? core.rednoteGeometry(item,snapshot,edge)
      : core.geometry(item.width,item.height,snapshot,edge);
    const limit=handheld?12000000:40000000;
    const factor=Math.min(Math.sqrt(limit/(g.width*g.height)),16000/g.width,16000/g.height);
    if(factor>=1)return g;
    const max=Math.floor(Math.max(g.width,g.height)*factor);
    return {...core.geometry(item.width,item.height,snapshot,max),reduced:true};
  }
  function outputSize(item){
    const g=layoutFor(item,settings,edgeFor(item,settings));
    return g.width+' × '+g.height+' px'+(g.reduced?' · 已适配设备':'');
  }
  function syncExport() {
    const busy=exporting||importing, items=exportItems(), count=items.length;
    const target=settings.target;
    for(const b of document.querySelectorAll('[data-target]')){
      b.setAttribute('aria-pressed',b.dataset.target===target);b.disabled=busy;
    }
    for(const id of Object.values(sizeIds)){
      $(id).hidden=id!==sizeIds[target];$(id).disabled=busy;$(id).value=settings[id];
    }
    $('sizeLabel').htmlFor=sizeIds[target];
    $('scope').disabled=busy;
    $('scope').options[0].textContent='已选照片（'+selected().length+' 张）';
    $('formatHint').textContent=(target?'轻锐化 · ':'')+'JPG 95%';
    const item=items.includes(current())?current():items[0];
    const prefix=item===current()?'当前':'首张';
    $('outputInfo').textContent=item ? prefix+'成片 '+outputSize(item)+' · '+(preferShare()?'系统分享':count>1?'ZIP 打包':'JPG 下载')
      :photos.length?'请勾选照片，或切换为仅当前照片':'添加照片后即可导出';
    if($('exportSheet').open) refreshSheetPreview(item||current());
    $('selectionStatus').textContent=photos.length ? (current()?.selected?'已选中':'未选中') : '示例参数';
    $('exportBtn').disabled=busy||!count;
    $('exportBtn').querySelector('span').textContent=busy?(importing?'正在读取…':'正在导出…'):count?'导出 '+count+' 张'+(target?' · '+targetNames[target]:''):'导出作品';
    $('mobileExportBtn').disabled=busy;
    $('mobileExportBtn').querySelector('span').textContent=count?'导出设置 · '+count+' 张':'导出设置';
  }
  function syncSettings() {
    syncExport();
    $('logoScale').value=settings.logoScale;
    $('logoValue').value=settings.logoScale+'%';
    $('logoColor').value=settings.logoColor==='auto'?FrameDesign.themes[settings.style][3]:settings.logoColor;
    $('paramLayout').value=settings.paramLayout;
    $('paramOrder').value=settings.paramOrder;
    for(const b of document.querySelectorAll('[data-pos]')) b.setAttribute('aria-pressed',b.dataset.pos===settings.logoPosition);
    for(const b of document.querySelectorAll('[data-color]')) b.setAttribute('aria-pressed',b.dataset.color===settings.logoColor);
    $('layoutLabel').textContent=settings.logoPosition==='off'?'Logo 已隐藏':settings.logoScale+'% · '+$('paramLayout').selectedOptions[0].textContent;
    $('margin').value = settings.margin; $('fontScale').value = settings.fontScale;
    $('marginValue').value=settings.margin+'%';$('marginLabel').textContent=settings.style==='classic'?'底栏边距':'边框留白';
    $('fontValue').value = settings.fontScale === 1 ? '标准' : `${Math.round(settings.fontScale * 100)}%`;
    for (const [id, key] of [['showParams','params'],['showTime','time'],['showLocation','location'],['showLens','lens'],['preciseGps','precise']]) $(id).checked = settings[key];
    $('locationText').value = settings.locationText; $('signature').value = settings.signature; $('exportSize').value = settings.exportSize;
    $('locationField').hidden = !settings.location;
    $('signLabel').textContent=settings.signature.trim()||'选填';
    for (const card of document.querySelectorAll('.style-card')) { const active = card.dataset.style === settings.style; card.classList.toggle('active', active); card.setAttribute('aria-pressed', active); }
  }
  function invalidate() {
    if (resultUrl) { URL.revokeObjectURL(resultUrl); resultUrl = null; }
    batchResultUrls.forEach(url=>URL.revokeObjectURL(url)); batchResultUrls=[];
    $('exportResult').hidden = true;
  }
  function changed() {
    comparing=false; invalidate(); syncSettings();
    try { localStorage.setItem('guangjian.settings', JSON.stringify(settings)); } catch {}
    queueRender();
  }
  function queueRender() { clearTimeout(renderTimer); renderTimer = setTimeout(renderPreview, 70); }
  function updateControls() {
    syncExport();
    const count = selected().length;
    const busy=exporting||importing;
    $('useShare').disabled=busy;
    $('picker').hidden=!photos.length;
    $('dropHint').hidden=!!photos.length;
    $('dropHint').disabled=busy;
    $('sortBtn').disabled=busy||photos.length<2;
    $('coverBtn').disabled=busy||photos.length<2||photos[0]?.id===currentId;
    $('coverBtn').textContent=photos[0]?.id===currentId?'首张照片':'设为首图';
    $('selectAllBtn').textContent=count===photos.length?'取消全选':'全选';
    $('savePreset').disabled=busy;
    for(const b of document.querySelectorAll('#presets button,#strip button')) b.disabled=busy;
    $('mobileImportBtn').disabled=busy;
    $('removeBtn').disabled=busy;
    $('selectionCount').textContent = `已选 ${count} / ${photos.length} 张`;
    $('importBtn').disabled = exporting || importing;
    $('clearBtn').disabled = exporting || importing;
    $('selectAllBtn').disabled = exporting || importing;
    document.body.classList.toggle('busy', importing || exporting);
    for (const element of document.querySelectorAll('.editing button,.editing input,.editing select,#strip input')) element.disabled = busy;
  }
  $('openLibrary').onclick=()=>{
    const item=current();
    LogoLibrary.open(item?captionData(item,settings).device:'');
  };
  const logoMenu=$('brandPicker');
  for(const [label,keys] of [
    ['相机与运动影像','canon sony nikon hasselblad fujifilm leica panasonic lumix olympus ricoh pentax sigma kodak dji gopro insta360'],
    ['手机与平板','apple huawei honor xiaomi oppo vivo samsung google oneplus realme motorola asus meizu nokia']
  ]){
    const group=document.createElement('optgroup');group.label=label;
    for(const key of keys.split(' '))group.append(new Option(key==='apple'?'Apple · iPhone':FrameBrand.names[key],key));
    logoMenu.append(group);
  }
  function captionData(item,snapshot,manual=item.overrides.brand){
    const model=item.overrides.camera?.trim() || item.meta.model;
    const data=core.display(item.meta,snapshot,item.overrides);
    if(item.overrides.camera && FrameBrand.detect("",model))data.make="";
    return FrameBrand.resolve(data,manual,model);
  }
  logoMenu.onchange=()=>{
    const item=current();if(!item)return;
    item.overrides.brand=logoMenu.value;comparing=false;invalidate();queueRender();
  };
  function updateMetadata() {
    const item = current(); if (!item) return;
    const meta = item.meta;
    const auto=captionData(item,settings,'');
    logoMenu.options[0].textContent='自动识别 · '+(FrameBrand.names[auto.device]||meta.make||'未识别');
    logoMenu.value=item.overrides.brand||'';
    const match=captionData(item,settings);
    $('logoHint').textContent=match.key==='personal'?'使用个人签名':match.key?'已匹配本地图案':'使用文字 · 可在本地 Logo 库导入';
    const camera = item.overrides.camera || (auto.device?[FrameBrand.names[auto.device],auto.camera]:[meta.make,meta.model]).filter(Boolean).join(' ');
    $('cameraMeta').textContent = camera || '未读取到机型';
    $('exifBadge').textContent = item.demo ? '示例' : meta.hasExif ? 'EXIF' : '信息缺失';
    $('paramsMeta').textContent = [meta.focal,meta.aperture,meta.shutter,meta.iso].filter(Boolean).join(' · ') || '没有可读取的拍摄参数';
    $('lensMeta').textContent = item.demo ? '演示参数，导入后以真实信息为准' : [meta.lens, meta.time || '拍摄时间缺失', meta.gps ? '含 GPS' : meta.location || '地点缺失'].filter(Boolean).join(' · ');
    $('previewName').textContent = item.name;
    $('previewSize').textContent=comparing?'原图 · '+item.width+' × '+item.height : targetNames[settings.target]+' · '+(item.demo?styleNames[settings.style]:outputSize(item));
    $('previewCount').textContent = item.demo ? '示例照片' : `${photos.indexOf(item)+1} / ${photos.length}`;
    for (const [id,key] of [['overrideCamera','camera'],['overrideTime','time'],['overrideLocation','location']]) $(id).value = item.overrides[key] || '';
  }
  function choosePhoto(photo) {
    if(!photo || exporting || importing) return;
    currentId=photo.id; comparing=false; invalidate(); renderList(); renderPreview();
  }
  function renderList() {
    $('strip').replaceChildren();
    for (const photo of photos) {
      const row=document.createElement('div'); row.className='photo-row';
      const tile=actionButton('',()=>choosePhoto(photo));
      tile.className='photo-select';tile.setAttribute('aria-label','预览 '+photo.name);
      tile.setAttribute('aria-current',photo.id===currentId);
      const img=document.createElement('img');img.src=photo.thumbUrl;img.alt='';img.loading='lazy';
      tile.append(img);
      const check=document.createElement('input');check.type='checkbox';check.checked=photo.selected;
      check.setAttribute('aria-label','选择 '+photo.name);
      check.onchange=()=>{photo.selected=check.checked;$('scope').value='selected';invalidate();updateControls();};
      row.append(tile,check);$('strip').append(row);
    }
    updateControls();
  const active=$('strip').querySelector('[aria-current=true]');
    if(active) $('strip').scrollLeft=active.parentElement.offsetLeft-($('strip').clientWidth-active.clientWidth)/2;
  }
  $('removeBtn').onclick=()=>{
    const index=photos.indexOf(current());
    if(index<0)return;
    const [photo]=photos.splice(index,1);URL.revokeObjectURL(photo.thumbUrl);
    currentId=photos[Math.min(index,photos.length-1)]?.id||null;
    invalidate();renderList();renderPreview();
  };
  $('coverBtn').onclick=()=>{
    const photo=current();
    photo.selected=true;
    photos.splice(photos.indexOf(photo),1); photos.unshift(photo);
    invalidate(); renderList(); renderPreview(); toast('已移到导出顺序第一张');
  };
  $('sortBtn').onclick=()=>{
    const stamp=p=>p.overrides.time?.trim() || p.meta.time || '';
    photos.sort((a,b)=>Number(!stamp(a))-Number(!stamp(b)) || stamp(a).localeCompare(stamp(b),undefined,{numeric:true}));
    invalidate(); renderList(); renderPreview(); toast('按拍摄时间从早到晚排列，缺少时间的照片排在最后');
  };
  let swipe;
  $('dropZone').addEventListener('touchstart',event=>{
    swipe=event.touches.length===1 ? event.touches[0] : null;
  },{passive:true});
  $('dropZone').addEventListener('touchend',event=>{
    if(!swipe || !photos.length) return;
    const dx=event.changedTouches[0].clientX-swipe.clientX, dy=event.changedTouches[0].clientY-swipe.clientY;
    swipe=null;
    if(Math.abs(dx)>45 && Math.abs(dx)>1.6*Math.abs(dy)) choosePhoto(photos[photos.indexOf(current())-Math.sign(dx)]);
  },{passive:true});
  async function importFiles(files) {
    if (importing || exporting) return;
    $('scope').value='selected';comparing=false;
    importing = true; cancelled = false; updateControls();
    $('progress').hidden = false; $('progressBar').max = files.length; $('progressBar').value = 0;
    let added = 0, noExif = 0; const failures = [];
    for (let index = 0; index < files.length; index++) {
      if (cancelled) break;
      const file = files[index]; $('progressText').textContent = `正在读取 ${index+1} / ${files.length}`;
      if (/\.(cr[23]|nef|arw|dng|raf|rw2)$/i.test(file.name)) { failures.push(`${file.name}：请先把 RAW 转为 JPG`); $('progressBar').value = index+1; continue; }
      let image, canvas, sourceUrl;
      try {
        if (photos.some(p => p.name === file.name && p.file.size === file.size && p.file.lastModified === file.lastModified)) continue;
        let raw = {}; try { raw = await exifr.parse(file, { tiff: true, xmp: true, iptc: true, icc: false, reviveValues: false }) || {}; } catch {}
        sourceUrl = URL.createObjectURL(file); image = await loadImage(sourceUrl);
        const width = image.naturalWidth, height = image.naturalHeight;
        const scale = Math.min(1, 1400 / Math.max(width,height));
        canvas = document.createElement('canvas'); canvas.width = Math.round(width*scale); canvas.height = Math.round(height*scale);
        canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
        const thumb = await blobFromCanvas(canvas), meta = core.metadata(raw);
        const photo = { id: crypto.randomUUID ? crypto.randomUUID() : `photo-${Date.now()}-${index}`, file, name: file.name, width, height, meta, overrides: {}, selected: true, thumbUrl: URL.createObjectURL(thumb) };
        photos.push(photo); if (!currentId) currentId = photo.id; if (!meta.hasExif) noExif++; added++;
      } catch (error) { failures.push(`${file.name}：${error.message}`); }
      finally { if (image) image.src = ''; if (canvas) releaseCanvas(canvas); if (sourceUrl) URL.revokeObjectURL(sourceUrl); $('progressBar').value = index+1; }
      await tick();
    }
    importing = false; $('fileInput').value = ''; $('progress').hidden = true; invalidate(); renderList(); await renderPreview();
    const message = [cancelled ? '已停止导入' : `已添加 ${added} 张`, noExif ? `${noExif} 张缺少拍摄信息` : '', failures.length ? `${failures.length} 张无法读取` : ''].filter(Boolean).join(' · ');
    toast(message);
    if (failures.length) showResult(null, '导入提示', failures);
  }
  function text(ctx, value, x, y, maxWidth, size, color, weight = '400', align = 'left', family = '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif') {
    if (!value) return;
    ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.font = `${weight} ${size}px ${family}`;
    const measured = ctx.measureText(value).width;
    if (measured > maxWidth && maxWidth > 0) ctx.font = `${weight} ${Math.max(size*.62,size*maxWidth/measured)}px ${family}`;
    ctx.fillText(value,x,y,maxWidth);
  }
  function drawCover(ctx, image, width, height) {
    const sourceWidth = image.naturalWidth || image.width, sourceHeight = image.naturalHeight || image.height;
    const factor = Math.max(width/sourceWidth,height/sourceHeight);
    ctx.drawImage(image,(width-sourceWidth*factor)/2,(height-sourceHeight*factor)/2,sourceWidth*factor,sourceHeight*factor);
  }
  function drawCameraTitle(ctx, data, centerX, centerY, maxWidth, size, dark, ink, snapshot, maxHeight) {
    if (!data.key) {
      text(ctx,[data.make,data.camera].filter(Boolean).join('  /  '),centerX,centerY,maxWidth,size*Math.min(snapshot.logoScale/100,1.25),FrameBrand.color('',snapshot,ink),'600','center');
      return;
    }
    const logo=FrameBrand.size(data.key,size*.92*snapshot.logoScale/100,maxWidth*.55);
    const logoWidth=logo.width*Math.min(1,maxHeight/logo.height);
    const gap = size * .7, modelSize = size * .88;
    ctx.font = `500 ${modelSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    const modelWidth = ctx.measureText(data.camera).width;
    const groupWidth = logoWidth + (data.camera ? gap + modelWidth : 0);
    const scale = Math.min(1,maxWidth/groupWidth);
    ctx.save(); ctx.translate(centerX-groupWidth*scale/2,centerY); ctx.scale(scale,scale);
    FrameBrand.draw(ctx,data.key,0,0,logoWidth,FrameBrand.color(data.key,snapshot,dark?'#ffffff':'#222822'));
    if (data.camera) {
      ctx.strokeStyle = dark ? '#ffffff66' : '#22282244'; ctx.lineWidth = Math.max(1,size*.025);
      ctx.beginPath(); ctx.moveTo(logoWidth+gap/2,-size*.36); ctx.lineTo(logoWidth+gap/2,size*.36); ctx.stroke();
      text(ctx,data.camera,logoWidth+gap,0,modelWidth+1,modelSize,ink,'500');
    }
    ctx.restore();
  }
  async function drawFrame(item, image, canvas, maxEdge, snapshot = settings) {
    const dimensions=layoutFor(item,snapshot,maxEdge);
    const reduced=!!dimensions.reduced;
    const { width, height, x, y, photoWidth, photoHeight, reference } = dimensions;
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d',{colorSpace:'srgb'}); if (!ctx) throw new Error('画布不可用，请降低导出尺寸。');
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    const dark = snapshot.style === 'dark' || snapshot.style === 'blur';
    FrameDesign.background(ctx,dimensions,snapshot);
    if (snapshot.style === 'blur') {
      const bg = document.createElement('canvas'); bg.width = 90; bg.height = Math.max(1,Math.round(90*height/width));
      const bgCtx = bg.getContext('2d'); drawCover(bgCtx,image,bg.width,bg.height);
      ctx.save(); ctx.filter = `blur(${reference*.035}px)`;
      ctx.drawImage(bg,-reference*.1,-reference*.1,width+reference*.2,height+reference*.2); ctx.restore();
      ctx.fillStyle = '#061b17a6'; ctx.fillRect(0,0,width,height); releaseCanvas(bg);
    }
    if (snapshot.target) {
      const left=Math.round(x), top=Math.round(y);
      const w=Math.max(1,snapshot.target==='rednote' ? Math.round(photoWidth) : width-2*left);
      const h=Math.max(1,Math.round(photoHeight));
      ctx.drawImage(image,left,top,w,h);
      const pixels=ctx.getImageData(left,top,w,h);
      core.sharpenPhoto(pixels,dimensions.scale);
      ctx.putImageData(pixels,left,top);
    } else ctx.drawImage(image,x,y,photoWidth,photoHeight);
    const data = captionData(item,snapshot);
    if(FrameDesign.custom(snapshot)){
      FrameDesign.caption(ctx,image,dimensions,snapshot,data);
      return {reduced,width,height};
    }
    const ink = dark ? '#f5f4ef' : '#222822', muted = dark ? '#ced4c7' : '#787e72';
    const base = reference*snapshot.fontScale, startY = y+photoHeight, footerHeight = dimensions.footerHeight ?? height-startY;
    const pad = Math.max(reference*.034,reference*snapshot.margin/100), small = base*.019, primary = base*.033;
    if (snapshot.style === 'classic') {
      const inset = pad + (snapshot.target==='rednote' ? x : 0);
      const available = width-inset*2;
      const leftWidth = available*.41, rightWidth = available*.55;
      const make = data.make || 'PHOTOGRAPH';
      if(data.key){
        const w=FrameBrand.size(data.key,primary*1.02*snapshot.logoScale/100,leftWidth);
        FrameBrand.draw(ctx,data.key,inset,startY+footerHeight*.32,Math.min(w.width,w.width*footerHeight*.4/w.height),FrameBrand.color(data.key,snapshot,ink));
      }
      else text(ctx,make,inset,startY+footerHeight*.32,leftWidth,primary*Math.min(snapshot.logoScale/100,1.32),FrameBrand.color('',snapshot,ink),'600');
      text(ctx,data.camera,inset,startY+footerHeight*.62,leftWidth,small,ink,'500');
      text(ctx,[data.lens,data.signature].filter(Boolean).join(' · '),inset,startY+footerHeight*.84,leftWidth,small*.77,muted);
      text(ctx,data.params,width-inset,startY+footerHeight*.32,rightWidth,small,ink,'500','right');
      text(ctx,[data.time,data.location].filter(Boolean).join('  /  '),width-inset,startY+footerHeight*.62,rightWidth,small*.85,muted,'400','right');
      if (!data.lens && !data.signature && !data.time && !data.location && !data.params) text(ctx,'FRAME YOUR LIGHT',width-inset,startY+footerHeight*.53,rightWidth,small*.8,muted,'400','right');
    } else {
      const secondary = [data.time,data.location].filter(Boolean).join('   ·   ');
      const lines = [{brand:true,value:data.camera||data.make,size:primary},{value:data.params,size:small,color:muted},{value:secondary,size:small*.88,color:muted},{value:data.lens,size:small*.8,color:muted},{value:data.signature,size:small*.82,color:muted}].filter(line=>line.value);
      const spacing = Math.min(base*.034,footerHeight*.75/lines.length);
      const desired=data.key?FrameBrand.size(data.key,primary*.92*snapshot.logoScale/100,width*.5).height:primary;
      const maxHeight=Math.min(desired,Math.max(primary,footerHeight*.86-spacing*(lines.length-1)));
      const extra=Math.max(0,(maxHeight-primary)/2);
      const top = startY+(footerHeight-(lines.length-1)*spacing-extra)/2;
      lines.forEach((line,index)=>{
        const lineY = top+index*spacing+(index?extra:0);
        if (line.brand) drawCameraTitle(ctx,data,width/2,lineY,width-pad*2,line.size,dark,ink,snapshot,maxHeight);
        else text(ctx,line.value,width/2,lineY,width-pad*2,line.size,line.color,line.weight || '400','center');
      });
    }
    return { reduced, width, height };
  }
  async function renderPreview() {
    const item = current(); if (!item) return;
    const version = ++renderVersion; updateMetadata(); syncExport();
    $('compareBtn').querySelector('span').textContent = comparing ? '返回边框' : '查看原图'; $('compareBtn').setAttribute('aria-pressed',comparing);
    let image;
    try {
      image = await loadImage(item.thumbUrl); if (version !== renderVersion) return;
      const canvas = document.createElement('canvas');
      if (comparing) { canvas.width=image.naturalWidth; canvas.height=image.naturalHeight; canvas.getContext('2d').drawImage(image,0,0); }
      else await drawFrame(item,image,canvas,Math.min(1500,edgeFor(item,settings)||1500));
      const nextKey=JSON.stringify([item.thumbUrl,item.overrides,settings]);
      if(styleKey!==nextKey){
        for(const card of document.querySelectorAll('.style-card')){
          await drawFrame(item,image,card.querySelector('canvas'),210,{...settings,style:card.dataset.style});
        }
        styleKey=nextKey;
      }
      if (version !== renderVersion) { releaseCanvas(canvas); return; }
      const destination = $('previewCanvas'); destination.width=canvas.width; destination.height=canvas.height; destination.getContext('2d').drawImage(canvas,0,0); releaseCanvas(canvas);
      $('previewPlaceholder').hidden=true;
    } catch (error) { toast(error.message); }
    finally { if (image) image.src=''; }
  }
  async function renderExport(item, snapshot) {
    const sourceUrl = URL.createObjectURL(item.file); let image, canvas;
    try {
      image = await loadImage(sourceUrl); canvas = document.createElement('canvas');
      const size=edgeFor(item,snapshot);
  let result = await drawFrame(item,image,canvas,size,snapshot);
      let blob;
      try { blob = await blobFromCanvas(canvas); }
      catch {
        const retryEdge = Math.floor(Math.max(result.width,result.height)*.75);
        result = await drawFrame(item,image,canvas,Math.max(1,Math.min(2560,retryEdge)),snapshot);
        result.reduced=true; blob = await blobFromCanvas(canvas);
      }
      return { blob, ...result };
    } finally { if (image) image.src=''; if (canvas) releaseCanvas(canvas); URL.revokeObjectURL(sourceUrl); }
  }
  function triggerDownload(blob,name) {
    const url = URL.createObjectURL(blob), link = document.createElement('a'); link.href=url; link.download=name;
    document.body.append(link); link.click(); link.remove(); setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  function showResult(blob, name, messages = []) {
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    $('exportResult').replaceChildren(); $('exportResult').hidden=false;
    if (blob) { resultUrl=URL.createObjectURL(blob); const link=document.createElement('a'); link.href=resultUrl; link.download=name; link.textContent=`再次下载 ${name}`; $('exportResult').append(link); }
    for (const message of messages) { const line=document.createElement('div'); line.textContent=message; $('exportResult').append(line); }
  }
  function outputName(item,snapshot) {
    const suffix = snapshot.target==='rednote' ? '_xhs_'+snapshot.rednoteSize :
      snapshot.target==='moments' ? '_moments_' + (snapshot.momentsSize==='auto' ? '2560' : 's'+snapshot.momentsSize) : '';
    return core.fileName(item.name,photos.indexOf(item),snapshot.style+suffix);
  }
  const platformNames = {rednote:'小红书',moments:'朋友圈'};
  async function singleExport(item,target) {
    const snapshot={...settings,target};
    exporting=true; updateControls(); $('progress').hidden=false; $('cancelBtn').hidden=true; $('progressText').textContent='正在生成当前作品…'; $('progressBar').value=0; $('progressBar').max=1;
    try {
      const {blob,reduced,width,height}=await renderExport(item,snapshot);
      const name=outputName(item,snapshot);
      const messages=[`${target ? platformNames[target]+' · 轻锐化' : '导出尺寸'} ${width} × ${height} · ${(blob.size/1048576).toFixed(2)} MB${reduced ? '（已为设备降低尺寸）' : ''}`];
      showResult(blob,name,messages);
      if (preferShare()) {
        showSaveDialog([new File([blob],name,{type:'image/jpeg'})],target,[{name,url:resultUrl}],reduced?['已降低尺寸。']:[]);
      } else { triggerDownload(blob,name); toast(reduced ? '尺寸已适配设备，作品已导出。' : '作品已导出。'); }
    } catch(error) { toast(error.message); }
    finally { exporting=false; $('progress').hidden=true; $('cancelBtn').hidden=false; updateControls(); }
  }
  async function batchExport(target) {
    const items=exportItems(); if (!items.length || exporting || importing) return;
    if (items.length===1) return singleExport(items[0],target);
    const snapshot={...settings,target}; exporting=true; cancelled=false; updateControls();
    $('progress').hidden=false; $('cancelBtn').hidden=false; $('progressBar').max=items.length; $('progressBar').value=0;
    const sharing=preferShare(), files=[];
    const failures=[], reduced=[], chunks=[]; let completed=0, chunkBytes=0, zipError=null;
    // ZIP entries are stored without recompressing JPEG, and split into 80 MB parts.
    let zip = new fflate.Zip((error,data) => { if(error) zipError=error; else chunks.push(data); });
    let archiveNumber=1;
    const links=[];
    async function finishPart() {
      zip.end(); if(zipError) throw zipError;
      const blob=new Blob(chunks,{type:'application/zip'});
      const stamp=new Date().toISOString().slice(0,10), name=`Lensaid_光笺_${target ? platformNames[target]+'_' : ''}${stamp}_${String(archiveNumber).padStart(2,'0')}.zip`;
      if(!sharing) triggerDownload(blob,name);
      links.push({blob,name}); chunks.length=0; chunkBytes=0; archiveNumber++;
      // Keep retry links for each part. Avoid retaining more than one raw JPEG or canvas.
      zip=new fflate.Zip((error,data)=>{if(error)zipError=error;else chunks.push(data);});
    }
    try {
      for (let index=0;index<items.length;index++) {
        if(cancelled) break;
        const item=items[index]; $('progressText').textContent=`正在加框 ${index+1} / ${items.length}`; await tick();
        try {
          const result=await renderExport(item,snapshot);
          if(result.reduced) reduced.push(item.name);
          if(chunkBytes>0 && chunkBytes+result.blob.size>80*1024*1024) await finishPart();
          const name=outputName(item,snapshot);
          const entry=new fflate.ZipPassThrough(name); zip.add(entry); entry.push(new Uint8Array(await result.blob.arrayBuffer()),true);
          if(zipError) throw zipError;
          if(sharing) files.push(new File([result.blob],name,{type:'image/jpeg'}));
          chunkBytes+=result.blob.size; completed++;
        } catch(error) { failures.push(`${item.name}：${error.message}`); }
        $('progressBar').value=index+1; await tick();
      }
      if(chunkBytes) await finishPart();
      if(resultUrl) { URL.revokeObjectURL(resultUrl); resultUrl=null; }
      $('exportResult').replaceChildren(); $('exportResult').hidden=false;
      batchResultUrls.forEach(url=>URL.revokeObjectURL(url)); batchResultUrls=[];
      for(const entry of links) { const link=document.createElement('a'); const url=URL.createObjectURL(entry.blob); batchResultUrls.push(url); link.href=url; link.download=entry.name; link.textContent=`下载 ${entry.name}`; link.style.display='block'; $('exportResult').append(link); }
      const messages=[`${cancelled ? '已停止，已完成的照片已打包' : '完成'}：${completed} 张 · ${links.length} 个 ZIP`, reduced.length ? `${reduced.length} 张为适配设备降低了导出尺寸。` : '', ...failures].filter(Boolean);
      for(const message of messages){const line=document.createElement('div');line.textContent=message;$('exportResult').append(line);}
      if(sharing && completed) showSaveDialog(files,target,links.map(({name},i)=>({name,url:batchResultUrls[i]})),messages.slice(1));
      else toast(`已导出 ${completed} 张${failures.length ? `，${failures.length} 张失败` : ''}${cancelled ? '（已取消余下任务）' : ''}。`);
    } catch(error) { toast(error.message); }
    finally { exporting=false; $('progress').hidden=true; updateControls(); }
  }
  async function initDemo() {
    let image,canvas;
    try {
      image=await loadImage(window.DEMO_SOURCE || 'demo.jpg');
      canvas=document.createElement('canvas'); canvas.width=900; canvas.height=1200;
      canvas.getContext('2d').drawImage(image,0,0,900,1200);
      const blob=await blobFromCanvas(canvas);
      demo={demo:true,name:'远帆',width:900,height:1200,thumbUrl:URL.createObjectURL(blob),overrides:{},meta:core.metadata({Make:'Canon',Model:'Canon EOS R6 Mark III',FocalLength:24,FNumber:2.8,ExposureTime:1/250,ISO:100,DateTimeOriginal:'2026:10:10 17:30:00'})};
      await renderPreview();
    } catch { $('previewPlaceholder').textContent='添加照片，开始你的创作'; }
    finally { if(image)image.src=''; if(canvas)releaseCanvas(canvas); }
  }
  $('importBtn').onclick=()=>$('fileInput').click();
  $('mobileImportBtn').onclick=()=>$('fileInput').click();
  const presetKeys=[...Object.keys(FrameDesign.defaults),'target','style','margin','fontScale','params','time','lens','signature','exportSize','momentsSize','rednoteSize'];
  let presets=[];
  try {
    const saved=JSON.parse(localStorage.getItem('guangjian.presets')||'[]');
    if(Array.isArray(saved)) presets=saved.filter(p=>p && typeof p.name==='string' && p.options);
  } catch {}
  function storePresets(next) {
    try {localStorage.setItem('guangjian.presets',JSON.stringify(next));}
    catch {toast('浏览器无法保存预设，请检查本机存储空间。');return false;}
    presets=next; renderPresets(); return true;
  }
  function renderPresets() {
    $('presetEmpty').hidden=!!presets.length;
    $('presets').replaceChildren();
    for(const preset of presets) {
      const chip=document.createElement('div');
      const apply=actionButton(preset.name,()=>{
        Object.assign(settings,FrameDesign.defaults);
        for(const key of presetKeys) if(key in preset.options) settings[key]=preset.options[key];
        $('presetList').close(); comparing=false; changed(); toast('已套用 '+preset.name);
      });
      const remove=actionButton('×',()=>{
        if(confirm('移除预设“'+preset.name+'”？')) storePresets(presets.filter(p=>p!==preset));
      });
      remove.setAttribute('aria-label','移除预设 '+preset.name);
      chip.append(apply,remove); $('presets').append(chip);
    }
  }
  renderPresets();
  $('savePreset').onclick=()=>{
    $('presetName').value=''; $('presetDialog').showModal(); $('presetName').focus();
  };
  $('cancelPreset').onclick=()=>$('presetDialog').close();
  $('presetName').oninput=()=>$('presetName').setCustomValidity('');
  $('presetForm').onsubmit=event=>{
    event.preventDefault();
    const input=$('presetName'), name=input.value.trim();
    if(!name || presets.some(p=>p.name===name)){
      input.setCustomValidity(name?'已有同名预设，请换一个名称':'请输入名称');input.reportValidity();return;
    }
    const options=Object.fromEntries(presetKeys.map(key=>[key,settings[key]]));
    if(storePresets([...presets,{name,options}])) $('presetDialog').close();
  };
  $('useShare').onchange=$('scope').onchange=()=>{invalidate();syncExport();};
  $('dropHint').onclick=()=>$('fileInput').click();
  for(const b of document.querySelectorAll('[data-pos]')) b.onclick=()=>{settings.logoPosition=b.dataset.pos;changed();};
  for(const b of document.querySelectorAll('[data-color]')) b.onclick=()=>{settings.logoColor=b.dataset.color;changed();};
  $('logoScale').oninput=()=>{settings.logoScale=Number($('logoScale').value);changed();};
  $('logoColor').oninput=()=>{settings.logoColor=$('logoColor').value;changed();};
  for(const id of ['paramLayout','paramOrder']) $(id).onchange=()=>{settings[id]=$(id).value;changed();};
  $('resetLayout').onclick=()=>{if(current())delete current().overrides.brand;Object.assign(settings,FrameDesign.defaults);changed();};
  $('managePresets').onclick=()=>$('presetList').showModal();
  $('closeList').onclick=()=>$('presetList').close();
  $('resetSettings').onclick=()=>{
    const prior=settings;
    if(current())delete current().overrides.brand;
    settings={...defaults,target:prior.target,exportSize:prior.exportSize,rednoteSize:prior.rednoteSize,momentsSize:prior.momentsSize};changed();
  };
  $('expand').onclick=()=>{
    const dest=$('large'), src=$('previewCanvas');
    dest.width=src.width;dest.height=src.height;dest.getContext('2d').drawImage(src,0,0);$('zoom').showModal();
  };
  $('closeZoom').onclick=()=>$('zoom').close();
  $('previewCanvas').onclick=()=>$('expand').click();
  const mobile=matchMedia('(max-width: 800px)');
  function placeExport(){
    const sheet=$('exportSheet');
    if(sheet.open)sheet.close();
    (mobile.matches?sheet:$('exportDock')).append($('exports'));
  }
  placeExport();mobile.addEventListener('change',placeExport);
  let sheetVersion=0;
  async function refreshSheetPreview(item){
    const version=++sheetVersion;
    if(!item)return;
    try {
      const image=await loadImage(item.thumbUrl);
      if(version===sheetVersion && $('exportSheet').open)
        await drawFrame(item,image,$('sheetPreview'),420,settings);
      image.src='';
    } catch { $('sheetPreview').hidden=true; }
  }
  $('mobileExportBtn').onclick=()=>{ $('exportSheet').showModal(); syncExport(); };
  $('closeExport').onclick=()=>$('exportSheet').close();
  for(const tab of document.querySelectorAll('[data-target]')) tab.onclick=()=>{
    settings.target=tab.dataset.target;changed();
  };
  for(const id of ['momentsSize','rednoteSize']) $(id).onchange=()=>{
    settings[id]=$(id).value;changed();
  };
  $('fileInput').onchange=()=>importFiles(Array.from($('fileInput').files));
  $('compareBtn').onclick=()=>{comparing=!comparing;renderPreview();};
  $('clearBtn').onclick=()=>{
    if(!confirm('清空本次选片和逐张补充的信息？原文件会保留。'))return;
    for(const photo of photos)URL.revokeObjectURL(photo.thumbUrl);
    photos.length=0;currentId=null;comparing=false;invalidate();renderList();renderPreview();
  };
  $('selectAllBtn').onclick=()=>{invalidate();$('scope').value='selected';const value=photos.some(p=>!p.selected);photos.forEach(p=>p.selected=value);renderList();};
  $('cancelBtn').onclick=()=>{cancelled=true;$('progressText').textContent='将在当前照片处理完成后停止…';};
  for(const card of document.querySelectorAll('.style-card'))card.onclick=()=>{settings.style=card.dataset.style;changed();};
  for(const [id,key]of[['showParams','params'],['showTime','time'],['showLocation','location'],['showLens','lens'],['preciseGps','precise']])$(id).onchange=()=>{settings[key]=$(id).checked;changed();};
  for(const [id,key]of[['signature','signature'],['locationText','locationText'],['exportSize','exportSize']])$(id).addEventListener(id==='exportSize'?'change':'input',()=>{settings[key]=$(id).value;changed();});
  for(const [id,key]of[['margin','margin'],['fontScale','fontScale']])$(id).oninput=()=>{settings[key]=Number($(id).value);changed();};
  for(const [id,key]of[['overrideCamera','camera'],['overrideTime','time'],['overrideLocation','location']])$(id).oninput=()=>{const item=current();if(item){item.overrides[key]=$(id).value;invalidate();queueRender();}};
  $('exportBtn').onclick=()=>{ if($('exportSheet').open)$('exportSheet').close(); batchExport(settings.target); };
  $('helpBtn').onclick=()=>$('helpDialog').showModal(); $('closeHelp').onclick=()=>$('helpDialog').close();
  $('helpDialog').onclick=event=>{if(event.target===$('helpDialog')){const rect=$('helpDialog').getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)$('helpDialog').close();}};
  let dragDepth=0;
  document.addEventListener('dragenter',event=>{if(event.dataTransfer?.types.includes('Files')){event.preventDefault();dragDepth++;$('dropZone').classList.add('dragover');}});
  document.addEventListener('dragover',event=>{if(event.dataTransfer?.types.includes('Files'))event.preventDefault();});
  document.addEventListener('dragleave',()=>{dragDepth=Math.max(0,dragDepth-1);if(!dragDepth)$('dropZone').classList.remove('dragover');});
  document.addEventListener('drop',event=>{event.preventDefault();dragDepth=0;$('dropZone').classList.remove('dragover');if(event.dataTransfer?.files.length)importFiles(Array.from(event.dataTransfer.files));});
  syncSettings();updateControls();
  $('openLibrary').disabled=true;
  LogoLibrary.init(()=>{styleKey=null;invalidate();queueRender()}).then(()=>{
    styleKey=null;updateControls();initDemo();if(current())renderPreview();
  });
  if(location.protocol.startsWith('http') && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
})();

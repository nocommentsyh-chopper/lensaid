// Device names are text only. The user supplies all artwork.
(() => {
  const names = {
    canon:'Canon',sony:'SONY',nikon:'Nikon',hasselblad:'Hasselblad',fujifilm:'FUJIFILM',
    leica:'Leica',panasonic:'Panasonic',lumix:'LUMIX',olympus:'OLYMPUS',ricoh:'RICOH',
    pentax:'PENTAX',sigma:'SIGMA',kodak:'Kodak',dji:'DJI',gopro:'GoPro',insta360:'Insta360',
    apple:'Apple',huawei:'HUAWEI',honor:'HONOR',xiaomi:'Xiaomi',oppo:'OPPO',vivo:'vivo',
    samsung:'SAMSUNG',google:'Google',oneplus:'OnePlus',realme:'realme',motorola:'Motorola',
    asus:'ASUS',meizu:'MEIZU',nokia:'Nokia'
  };
  const aliases = {
    '佳能':'canon','尼康':'nikon','索尼':'sony','哈苏':'hasselblad','徕卡':'leica','大疆':'dji',
    '富士':'fujifilm','华为':'huawei','荣耀':'honor','小米':'xiaomi','三星':'samsung','苹果':'apple',
    '一加':'oneplus','松下':'panasonic','理光':'ricoh','宾得':'pentax','奥林巴斯':'olympus',
    '适马':'sigma','魅族':'meizu','华硕':'asus','诺基亚':'nokia','真我':'realme',
    'asustek':'asus','victor hasselblad':'hasselblad',
    'iphone':'apple','ipad':'apple','ipod':'apple','pixel':'google','one plus':'oneplus',
    'fuji photo':'fujifilm','eastman kodak':'kodak','samsung techwin':'samsung'
  };
  function match(value){
    const v=(value||'').trim().toLowerCase();
    for(const [alias,key] of Object.entries(aliases)){
      if(v===alias || (v.startsWith(alias) && (!/^[a-z]/.test(alias)|| !/[a-z]/.test(v[alias.length]))))return key;
    }
    return Object.keys(names).find(k=>v===k || (v.startsWith(k) && !/[a-z]/.test(v[k.length]))) || '';
  }
  function detect(make,model){
    const fromMake=match(make), fromModel=match(model);
    if(/^hmd global$/i.test(make) && /^nokia/i.test(model))return 'nokia';
    if(fromMake==='ricoh' && fromModel==='pentax')return 'pentax';
    if(fromMake==='panasonic' && fromModel==='lumix')return 'lumix';
    if(fromMake==='huawei' && fromModel==='honor')return 'honor';
    if(fromMake)return fromMake;
    if(fromModel)return fromModel;
    if(/^EOS\b/i.test(model))return 'canon';
    if(/^(ILCE|ILME|DSC|SLT|NEX)-/i.test(model))return 'sony';
    if(/^SM-[A-Z]\d/i.test(model))return 'samsung';
    if(/^DC-[GSF]|^DMC-/i.test(model))return 'lumix';
    return '';
  }
  function resolve(data,override,model){
    const key=Object.hasOwn(names,override)?override:detect(data.make,model);
    const make=key?names[key]:data.make;
    let camera=model || (make?'':'PHOTO STUDY');
    if(key && camera){
      const shortened=camera.replace(new RegExp('^'+key+'(?:\\s+corporation)?\\s+','i'),'');
      if(shortened)camera=shortened;
    }
    const local=window.LogoLibrary.choose(key);
    return {...data,make:local==='personal'?'个人签名':make,camera,key:local,device:key};
  }
  function color(key,settings,fallback){
    if(settings.logoColor!=='auto')return settings.logoColor;
    if(key)return null;
    return ['classic','gallery'].includes(settings.style)?'#212c29':fallback;
  }
  function size(key,height,limit=Infinity){
    const aspect=window.LogoLibrary.get(key).aspect;
    const h=Math.min(height*Math.min(1.25,Math.sqrt(5/aspect)),limit/aspect);
    return {width:h*aspect,height:h};
  }
  function draw(ctx,key,x,cy,width,ink){
    const mark=window.LogoLibrary.get(key);
    if(!mark || width<=0)return;
    let canvas=mark.canvas;
    if(ink){
      if(!mark.tinted || mark.ink!==ink){
        const c=document.createElement('canvas');c.width=canvas.width;c.height=canvas.height;
        const t=c.getContext('2d');t.drawImage(canvas,0,0);
        t.globalCompositeOperation='source-in';t.fillStyle=ink;t.fillRect(0,0,c.width,c.height);
        mark.tinted=c;mark.ink=ink;
      }
      canvas=mark.tinted;
    }
    const h=width/mark.aspect;ctx.drawImage(canvas,x,cy-h/2,width,h);
  }
  window.FrameBrand={names,detect,resolve,color,size,draw};
})();

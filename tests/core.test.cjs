const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../src/core.js');
const settings = {style:'classic',margin:4,fontScale:1,params:true,time:true,location:false,lens:false,precise:false,signature:'',locationText:''};
test('自定义参数顺序跳过缺失字段，手填 Canon 机型不会重复品牌',()=>{
  const meta=core.metadata({FocalLength:50,ISO:400,ExposureTime:1/500});
  const result=core.display(meta,{...settings,paramOrder:'iso'},{camera:'Canon EOS R6 Mark III'});
  assert.equal(result.make,'Canon');
  assert.equal(result.camera,'EOS R6 Mark III');
  assert.equal(result.params,'ISO 400   1/500s   50mm');
  assert.equal(core.display(meta,{...settings,params:false,paramOrder:'iso'}).params,'');
});
test('新样式在最大字标下保持照片比例，适配小红书竖幅',()=>{
  for (const style of ['noir','paper','film','palette']) {
    const prefs={...settings,style,logoScale:180,rednoteSize:'portrait'};
    const g=core.rednoteGeometry({width:6000,height:4000},prefs);
    assert.deepEqual([g.width,g.height],[1440,1920]);
    assert.ok(Math.abs(g.photoWidth-1.5*g.photoHeight)<=1.5);
    assert.ok(g.x>0 && g.y>0 && g.y+g.photoHeight+g.footerHeight<=g.height+1);
  }
});
test('读取实际相机与曝光信息，不把缺失值补成佳能',()=>{
  const meta=core.metadata({Make:'Canon',Model:'Canon EOS R6 Mark III',FocalLength:35,FNumber:1.8,ExposureTime:1/125,ISO:800,DateTimeOriginal:'2026:08:13 18:35:12'});
  assert.equal(meta.model,'EOS R6 Mark III');assert.equal(meta.shutter,'1/125s');assert.equal(meta.aperture,'f/1.8');assert.equal(meta.time,'2026.08.13 18:35');
  const empty=core.display(core.metadata(),settings);assert.equal(empty.make,'');assert.equal(empty.camera,'PHOTO STUDY');assert.equal(empty.time,'');assert.equal(empty.params,'');
});
test('拍摄时间保持相机本地时间，不使用文件日期或时区换算',()=>{
  assert.equal(core.dateText('2026-10-10T17:30:00+08:00'),'2026.10.10 17:30');
  assert.equal(core.dateText('invalid'),'');
  assert.equal(core.metadata({ModifyDate:'2026:10:10 18:00:00'}).time,'');
});
test('地点默认隐藏，零坐标有效，补充地点优先于批量地点',()=>{
  const meta=core.metadata({latitude:0,longitude:0});assert.deepEqual(meta.gps,{latitude:0,longitude:0});assert.equal(core.display(meta,settings).location,'');
  assert.equal(core.coordinate(meta.gps),'0.00°N  0.00°E');
  assert.equal(core.display(meta,{...settings,location:true,locationText:'大理'},{location:'洱海'}).location,'洱海');
  assert.equal(core.metadata({latitude:100,longitude:20}).gps,null);
});
test('边框增加画布，不裁剪横图竖图，尺寸上限不放大小照片',()=>{
  const portrait=core.geometry(800,1200,{...settings,style:'gallery'},1000);
  assert.ok(Math.max(portrait.width,portrait.height)<=1000);assert.ok(Math.abs(portrait.photoWidth/portrait.photoHeight-2/3)<1e-12);
  const landscape=core.geometry(1200,800,settings,4096);assert.equal(landscape.width,1200);assert.equal(landscape.photoWidth,1200);assert.equal(landscape.photoHeight,800);assert.ok(landscape.height>800);
});
test('导出文件名有序、可区分同名输入，移除非法路径字符',()=>{
  assert.equal(core.fileName('DSC_1001.JPG',0,'classic'),'001_DSC_1001_classic.jpg');
  assert.notEqual(core.fileName('a.jpg',0,'dark'),core.fileName('a.jpg',1,'dark'));
  assert.equal(core.fileName('a:b.jpg',2,'gallery'),'003_a_b_gallery.jpg');
});
test('按设备名称匹配，未导入图案时仅显示文字',()=>{
  const vm=require('node:vm'), fs=require('node:fs'), path=require('node:path');
  const context=vm.createContext({window:{LogoLibrary:{choose:()=>''}}});
  for(const file of ['brand.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',file),'utf8'),context);
  const brand=context.window.FrameBrand;
  assert.equal(Object.keys(brand.names).length,30);
  for(const [key,make] of Object.entries(brand.names)){
    assert.equal(brand.detect(make,''),key);
    assert.equal(brand.resolve({make},'', 'X').key,'');
  }
  for(const [make,model,key] of [
    ['NIKON CORPORATION','NIKON Z 8','nikon'],['Victor Hasselblad AB','X2D 100C','hasselblad'],
    ['','iPhone 16 Pro','apple'],['','ILCE-7M4','sony'],['RICOH IMAGING COMPANY, LTD.','PENTAX K-1','pentax'],
    ['HUAWEI','ELE-AL00','huawei'],['Google','Pixel 9','google'],['Unknown','XYZ',''],['','','']
  ])assert.equal(brand.detect(make,model),key);
  assert.equal(brand.resolve({make:'NIKON CORPORATION'},'','NIKON Z 8').camera,'Z 8');
  assert.equal(brand.resolve({make:'Unknown'},'sony','A7').device,'sony');
});

// All measurements are fractions of the short edge, independent of export size.
window.FrameDesign = (() => {
  const defaults={logoScale:100,logoColor:'auto',logoPosition:'auto',paramLayout:'auto',paramOrder:'focal'};
  const themes={
    noir: ['#101115','#f6eee1','#bcb2a2','#dcbd82','center','split'],
    paper:['#f1eadc','#392e26','#715f4f','#7b422f','center','stack'],
    film:['#1a1917','#fff4df','#ecae6f','#ff9943','left','line'],
    palette:['#fafafa','#222629','#56605e','#303935','right','split'],
    classic:['#ffffff','#212527','#727773','#cc0000','left','split'],
    gallery:['#f4f0e8','#222822','#787e72','#cc0000','center','stack'],
    blur:['#1d2421','#fff','#e4e8e3','#ffffff','center','stack'],
    dark:['#1d2421','#fff','#d2dace','#ffffff','center','stack']
  };
  const mono='"SFMono-Regular",Consolas,monospace',serif='Georgia,"Songti SC",serif',sans='-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif';
  const custom=s=>['noir','paper','film','palette'].includes(s.style)||s.paramLayout!=='auto'||s.logoPosition!=='auto';
  const palettes=new WeakMap();
  function swatches(image){
    if(palettes.has(image)) return palettes.get(image);
    const c=document.createElement('canvas'); c.width=24;c.height=24;
    const cx=c.getContext('2d');cx.drawImage(image,0,0,24,24);
    const raw=cx.getImageData(0,0,24,24).data, pixels=[];
    for(let i=0;i<raw.length;i+=4)pixels.push([raw[i],raw[i+1],raw[i+2]]);
    // Split into clusters along the most varied colour channel, then
    // order the resulting swatches by lightness.
    const groups=[pixels];
    while(groups.length<5){
      let best=-1, chosen, channel;
      groups.forEach((group,index)=>{
        for(let ch=0;ch<3;ch++){
          const values=group.map(p=>p[ch]);
          const score=(Math.max(...values)-Math.min(...values)+1)*Math.sqrt(group.length);
          if(group.length>1 && score>best){best=score;chosen=index;channel=ch;}
        }
      });
      const sorted=groups[chosen].sort((a,b)=>a[channel]-b[channel]);
      const half=sorted.length>>1;
      groups.splice(chosen,1,sorted.slice(0,half),sorted.slice(half));
    }
    const colors=[];
    for(let i=0;i<5;i++){
      const group=groups[i];
      const avg=[0,1,2].map(ch=>Math.round(group.reduce((sum,p)=>sum+p[ch],0)/group.length));
      colors.push(avg);
    }
    const light=([r,g,b])=>r*.21+g*.72+b*.07;
    const result=colors.sort((a,b)=>light(b)-light(a)).map(rgb=>'rgb('+rgb.join(',')+')');
    palettes.set(image,result);return result;
  }
  function background(ctx,g,s){
    const {width:w,height:h,x,y,photoWidth:pw,photoHeight:ph,reference:r}=g;
    const [bg,,,gold]=themes[s.style];
    ctx.save();
    ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
    if(s.style==='noir'){
      const glaze=ctx.createLinearGradient(0,0,w,h);
      ['#27282b','#101113','#1e2023','#0e0e11'].forEach((c,i)=>glaze.addColorStop(i/3,c));
      ctx.fillStyle=glaze;ctx.fillRect(0,0,w,h);
      const d=r*.013;
      ctx.strokeStyle=gold;ctx.lineWidth=r*.0011;
      ctx.strokeRect(d,d,w-2*d,h-2*d);
      ctx.strokeStyle='#b2997077';ctx.strokeRect(x-r*.005,y-r*.005,pw+r*.01,ph+r*.01);
    }
    if(s.style==='paper'){
      const c=document.createElement('canvas');c.width=c.height=128;
      const cx=c.getContext('2d'), grain=cx.createImageData(128,128);
      let seed=23;
      for(let i=0;i<grain.data.length;i+=4){
        seed=(seed*16807)%2147483647;
        grain.data[i]=grain.data[i+1]=grain.data[i+2]=seed%2?255:48;
        grain.data[i+3]=seed%15;
      }
      cx.putImageData(grain,0,0);ctx.fillStyle=ctx.createPattern(c,'repeat');ctx.fillRect(0,0,w,h);
      ctx.shadowBlur=r*.016;ctx.shadowOffsetY=r*.006;ctx.shadowColor='#43280c44';ctx.fillStyle='#fffdf7';
      const d=r*.018;
      ctx.fillRect(x-d,y-d,pw+d*2,ph+d*2);
    }
    if(s.style==='film'){
      const slots=Math.max(10,Math.round(pw/(r*.066)));
      const step=pw/slots;
      ctx.fillStyle='#e5dcca';
      for(let n=0;n<slots;n++){
        const left=x+(n+.28)*step;
        for(const top of [y-r*.026,y+ph+r*.012]) {
          ctx.beginPath();
          if(ctx.roundRect)ctx.roundRect(left,top,step*.44,r*.014,r*.003);
          else ctx.rect(left,top,step*.44,r*.014);
          ctx.fill();
        }
      }
      ctx.fillStyle=gold;
      for(let n=0;n<11;n++)ctx.fillRect(x+pw+.01*r,y+n*ph/11,r*.004,ph*.042);
    }
    ctx.restore();
  }
  function caption(ctx,image,g,s,data){
    const {x,y,photoWidth:pw,photoHeight:ph,reference:r}=g;
    const [,ink,sub,accent,defaultPos,defaultLayout]=themes[s.style];
    const pos=s.logoPosition==='auto'?defaultPos:s.logoPosition;
    const mode=s.paramLayout==='auto'?defaultLayout:s.paramLayout;
    const logoColor=FrameBrand.color(data.key,s,accent);
    const maker=pos==='off'?'':data.make;
    const mark=maker && data.key;
    const face=s.style==='film'?mono:['noir','paper'].includes(s.style)?serif:sans;
    const start=y+ph, foot=g.footerHeight??(g.height-start);
    const inset=s.style==='classic'?r*Math.max(.034,s.margin/100):r*.013;
    const l=x+inset, right=x+pw-inset, span=right-l, mid=(l+right)/2;
    const size=r*s.fontScale, margin=r*.026;
    let logoHeight=maker?Math.min(r*.033*s.logoScale/100,foot*.35):0;
    const dimensions=mark?FrameBrand.size(mark,logoHeight,span*.32):null;
    const logoWidth=dimensions?dimensions.width:Math.min(span*.32,logoHeight*maker.length*.87);
    if(dimensions)logoHeight=dimensions.height;
    const lx=pos==='center'?mid-logoWidth/2:pos==='right'?right-logoWidth:l;
    const logo=(cy)=>{
      if(!maker)return;
      if(mark)FrameBrand.draw(ctx,mark,lx,cy,logoWidth,logoColor);
      else label(maker,lx,cy,logoWidth,logoHeight*1.14,logoColor,'left',sans,'600');
    };
    function label(str,px,py,max,font,color,align='left',family=sans,weight='400'){
      if(!str||max<=0)return;
      ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=color;
      ctx.font=weight+' '+font+'px '+family;
      const measured=ctx.measureText(str).width;
      if(measured>max)ctx.font=weight+' '+Math.max(font*.73,font*max/measured)+'px '+family;
      ctx.fillText(str,px,py,max);
    }
    const join=(...v)=>v.filter(Boolean).join('   ·   ');
    const details=join(data.time,data.location);
    const camera=data.camera||(!maker?'PHOTO STUDY':''),params=data.params;
    const top=start+r*({paper:.033,film:.035,palette:.046,noir:.012}[s.style]||.005);
    const bottom=start+foot-r*(s.style==='noir'?.027:.013);
    const cy=(top+bottom)/2,area=bottom-top;
    ctx.save();
    if(s.style==='palette'){
      const colors=swatches(image),sw=pw/colors.length;
      colors.forEach((c,i)=>{ctx.fillStyle=c;ctx.fillRect(x+i*sw,start+r*.012,sw+.1,r*.021);});
    }
    if(s.style==='paper'){
      ctx.fillStyle=accent;ctx.fillRect(mid-r*.022,top+r*.006,r*.044,r*.0016);
    }
    function group(rows,a,b,align){
      const active=rows.filter(row=>row[0]);
      const spacing=Math.min(area*.82/Math.max(1,active.length),size*.034);
      const px=align==='left'?a:align==='right'?b:(a+b)/2;
      active.forEach(([str,scale,color,font],i)=>label(str,px,cy+(i-(active.length-1)/2)*spacing,b-a,
        Math.min(scale*size,spacing*1.02),color,align,font));
    }
    if(maker && !camera && !params && !details && !data.lens && !data.signature){
      logo(cy);
    } else if(mode==='line' && pos==='center'){
      const lines=[join(camera,params),join(details,data.lens,data.signature)].filter(Boolean);
      const step=Math.min(size*.034,(area-logoHeight)/(lines.length+.6));
      const startY=cy-(logoHeight+(lines.length+.1)*step)/2;
      logo(startY+logoHeight/2);
      lines.forEach((str,n)=>label(str,mid,startY+logoHeight+step*(n+.7),span,Math.min(step*.8,size*(n?.017:.024)),n?sub:ink,'center',face));
    } else if(mode==='stack'){
      const rows=[[camera,.028,ink,face],[params,.020,ink,sans],[details,.017,sub,sans],[join(data.lens,data.signature),.016,sub,face]].filter(row=>row[0]);
      const gap=Math.min(area*.08,r*.012), dy=Math.min((area-logoHeight-(maker?gap:0))/Math.max(rows.length,1),size*.032);
      const baseline=cy-(dy*rows.length+logoHeight+(maker?gap:0))/2;
      logo(baseline+logoHeight/2);
      rows.forEach(([str,k,c,f],i)=>label(str,mid,baseline+logoHeight+(maker?gap:0)+dy*(i+.5),span,Math.min(size*k,dy*.96),c,'center',f));
    } else if(mode==='line'){
      logo(cy);
      const a=l+(maker&&pos==='left'?logoWidth+margin:0),b=right-(maker&&pos==='right'?logoWidth+margin:0);
      const second=join(details,data.lens,data.signature);
      const text=join(camera,params);
      label(text,(a+b)/2,cy-(second?size*.015:0),b-a,size*.024,ink,'center',face,'500');
      label(second,(a+b)/2,cy+size*.017,b-a,size*.017,sub,'center',face);
    } else {
      logo(cy);
      const center=maker&&pos==='center';
      const a=l+(maker&&pos==='left'?logoWidth+margin:0),b=right-(maker&&pos==='right'?logoWidth+margin:0);
      const endLeft=center?lx-margin:(a+b)/2-margin*.5;
      const startRight=center?lx+logoWidth+margin:(a+b)/2+margin*.5;
      const showRule=s.style==='noir'||s.style==='film';
      if(showRule){
        ctx.fillStyle=accent;ctx.globalAlpha=.62;
        for(const rule of (center?[lx-margin*.5,lx+logoWidth+margin*.5]:[(a+b)/2]))ctx.fillRect(rule,cy-r*.023,r*.001,r*.046);
        ctx.globalAlpha=1;
      }
      group([[camera,.027,ink,face],[data.lens,.017,sub,sans],[data.signature,.017,sub,face]],a,endLeft,'left');
      group([[params,.021,ink,s.style==='film'?mono:sans],[details,.017,sub,sans]],startRight,b,'right');
    }
    ctx.restore();
  }
  return {defaults,custom,background,caption,themes};
})();

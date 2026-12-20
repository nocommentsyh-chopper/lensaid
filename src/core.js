(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FrameCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const clean = value => typeof value === 'string' ? value.replace(/[\u0000-\u001f]/g, '').trim() : '';
  const num = value => Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : null;
  function decimal(value, digits = 1) { return Number(Number(value).toFixed(digits)).toString(); }
  function exposure(value) {
    const n = num(value);
    if (!n) return '';
    return n < 1 ? `1/${Math.round(1 / n)}s` : `${decimal(n, 2)}s`;
  }
  function dateText(value) {
    if (typeof value === 'string') {
      const match = value.match(/(\d{4})[:-](\d{2})[:-](\d{2})[ T](\d{2}):(\d{2})/);
      if (match) return `${match[1]}.${match[2]}.${match[3]} ${match[4]}:${match[5]}`;
    }
    if (value instanceof Date && !Number.isNaN(value.valueOf())) {
      const pad = n => String(n).padStart(2, '0');
      return `${value.getFullYear()}.${pad(value.getMonth()+1)}.${pad(value.getDate())} ${pad(value.getHours())}:${pad(value.getMinutes())}`;
    }
    return '';
  }
  function metadata(raw = {}) {
    const make = clean(raw.Make), rawModel = clean(raw.Model);
    const model = rawModel.replace(/^Canon\s+/i, '').trim();
    const latitude = Number(raw.latitude), longitude = Number(raw.longitude);
    const gps = raw.latitude != null && raw.longitude != null && Number.isFinite(latitude) && Number.isFinite(longitude) && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? { latitude, longitude } : null;
    const location = clean(raw.Location || raw.SubLocation || raw.City || raw['photoshop:City']);
    return {
      make, model, lens: clean(raw.LensModel || raw.Lens),
      focal: num(raw.FocalLength) ? `${decimal(raw.FocalLength)}mm` : '',
      aperture: num(raw.FNumber) ? `f/${decimal(raw.FNumber)}` : '',
      shutter: exposure(raw.ExposureTime), iso: num(raw.ISO || raw.ISOSpeedRatings) ? `ISO ${Math.round(raw.ISO || raw.ISOSpeedRatings)}` : '',
      time: dateText(raw.DateTimeOriginal || raw.DateTimeDigitized || raw.CreateDate), location, gps,
      hasExif: Boolean(make || model || raw.FocalLength || raw.ExposureTime || raw.DateTimeOriginal),
      orientation: Number(raw.Orientation) || 1
    };
  }
  function coordinate(gps, precise = false) {
    if (!gps) return '';
    const digits = precise ? 5 : 2;
    return `${Math.abs(gps.latitude).toFixed(digits)}°${gps.latitude < 0 ? 'S' : 'N'}  ${Math.abs(gps.longitude).toFixed(digits)}°${gps.longitude < 0 ? 'W' : 'E'}`;
  }
  function display(meta, settings, overrides = {}) {
    const model = clean(overrides.camera) || meta.model;
    const make = /^Canon\b/i.test(model) ? 'Canon' : clean(meta.make) || (/^EOS\b/i.test(model) ? 'Canon' : '');
    const camera = model.replace(/^Canon\s+/i,'');
    const order = {
      focal:['focal','aperture','shutter','iso'], aperture:['aperture','shutter','iso','focal'],
      shutter:['shutter','aperture','focal','iso'], iso:['iso','shutter','aperture','focal']
    };
    const fields=order[settings.paramOrder] || order.focal;
    return {
      make,
      camera: camera || 'PHOTO STUDY',
      params: settings.params ? fields.map(key=>meta[key]).filter(Boolean).join('   ') : '',
      time: settings.time ? clean(overrides.time) || meta.time : '',
      location: settings.location ? clean(overrides.location) || clean(settings.locationText) || meta.location || coordinate(meta.gps, settings.precise) : '',
      lens: settings.lens ? meta.lens : '',
      signature: clean(settings.signature)
    };
  }
  function geometry(width, height, settings, maxEdge) {
    const reference = Math.min(width, height);
    const extra = {paper:.04,film:.015,palette:.012,noir:.01}[settings.style] || 0;
    const border = Math.round(reference * (settings.margin / 100 + extra));
    const room = {paper:.05,film:.04,palette:.06,noir:.04}[settings.style] || 0;
    const logoRoom = Math.max(0,(settings.logoScale||100)-100)*.00038;
    const bottom = Math.round(reference * (0.15 + room + logoRoom + (settings.fontScale - 1) * 0.09));
    const inset = settings.style !== 'classic';
    const outerWidth = width + (inset ? border * 2 : 0);
    const outerHeight = height + (inset ? border * 2 : 0) + bottom;
    const scale = maxEdge ? Math.min(1, maxEdge / Math.max(outerWidth, outerHeight)) : 1;
    return {width: Math.max(1, Math.round(outerWidth*scale)), height: Math.max(1, Math.round(outerHeight*scale)), x: inset ? border*scale : 0, y: inset ? border*scale : 0, photoWidth: width*scale, photoHeight: height*scale, bottom: bottom*scale, reference: reference*scale, scale};
  }
  // Target the finished print, including the footer. Keep the long-edge
  // ceiling for panoramas even when a short-edge preference is selected.
  function momentsEdge(item, settings) {
    const {width, height} = geometry(item.width,item.height,settings,0);
    const short = Number(settings.momentsSize);
    return short === 1440 || short === 1080
      ? Math.min(2560, short * Math.max(width,height) / Math.min(width,height))
      : 2560;
  }
  const rednoteSizes = {
    portrait: [1440,1920], standard: [1080,1440], landscape: [1920,1440], square: [1440,1440]
  };
  // Fit the entire framed photo into the note. Extra space belongs to the
  // background, not to the caption block. Never enlarge a small original.
  function rednoteGeometry(item, settings, maxEdge = 1920) {
    if (settings.rednoteSize === 'natural') return geometry(item.width,item.height,settings,maxEdge);
    const [targetW,targetH] = rednoteSizes[settings.rednoteSize] || rednoteSizes.portrait;
    const g = geometry(item.width,item.height,settings,0);
    const unit = targetW === targetH ? 1 : 4;
    const long = Math.max(targetW,targetH);
    const factor = Math.min(1,maxEdge/long,Math.max(g.width/targetW,g.height/targetH));
    const edge = Math.max(unit,Math.floor(long*factor/unit+1e-8)*unit);
    const width = Math.round(targetW*edge/long), height = Math.round(targetH*edge/long);
    const scale = Math.min(1,width/g.width,height/g.height);
    const photoWidth = Math.max(1,Math.round(item.width*scale));
    const photoHeight = Math.max(1,Math.round(item.height*scale));
    return {width,height,photoWidth,photoHeight,scale,reference:g.reference*scale,
      x:Math.floor((width-photoWidth)/2),
      y:Math.round((height-g.height*scale)/2+g.y*scale),
      footerHeight:(g.y+g.bottom)*scale};
  }
  // Mild luminance-only unsharp mask at output resolution. Read a fixed
  // luminance plane, reject low-amplitude noise and limit edge overshoot.
  function sharpenPhoto({data, width, height}, scale) {
    const luma = new Uint8Array(width * height);
    for (let i=0, p=0; i<luma.length; i++, p+=4) {
      luma[i] = (54*data[p] + 183*data[p+1] + 19*data[p+2] + 128) >> 8;
    }
    const amount = .26 + .30 * (1-scale);
    for (let y=1; y<height-1; y++) {
      const end = (y+1)*width-1;
      for (let i=y*width+1; i<end; i++) {
        const up=i-width, down=i+width;
        const blur = (4*luma[i] + 2*(luma[up]+luma[down]+luma[i-1]+luma[i+1])
          + luma[up-1]+luma[up+1]+luma[down-1]+luma[down+1])/16;
        const delta = luma[i]-blur;
        if (Math.abs(delta)<=2) continue;
        const p=i*4;
        const boost = Math.sign(delta)*Math.min(8,Math.round((Math.abs(delta)-2)*amount));
        const shift = Math.max(-Math.min(data[p],data[p+1],data[p+2]),
          Math.min(boost,255-Math.max(data[p],data[p+1],data[p+2])));
        data[p]+=shift; data[p+1]+=shift; data[p+2]+=shift;
      }
    }
  }
  function fileName(name, index, style) {
    return `${String(index+1).padStart(3,'0')}_${name.replace(/\.[^.]+$/, '').replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_')}_${style}.jpg`;
  }
  return { metadata, display, exposure, dateText, coordinate, geometry, momentsEdge, rednoteGeometry, sharpenPhoto, fileName };
});

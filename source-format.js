/* Source-format paste: isolated CSS cascade -> safe, persistent inline HTML.
   No scripts, external CSS/fonts, network images, embedded documents or OLE run. */
(() => {
  'use strict';
  const PROPS = (`color background-color font-family font-size font-weight font-style font-variant
    text-align text-decoration-line text-decoration-style text-decoration-color text-transform
    line-height letter-spacing word-spacing text-indent direction unicode-bidi vertical-align
    white-space overflow-wrap word-break box-sizing
    padding-top padding-right padding-bottom padding-left margin-top margin-right margin-bottom margin-left
    border-top-width border-right-width border-bottom-width border-left-width
    border-top-style border-right-style border-bottom-style border-left-style
    border-top-color border-right-color border-bottom-color border-left-color border-collapse border-spacing
    border-top-left-radius border-top-right-radius border-bottom-left-radius border-bottom-right-radius
    table-layout list-style-type list-style-position caption-side empty-cells`).split(/\s+/);
  const DIMS = ['width','height','min-width','max-width','min-height','max-height'];
  const SAFE = new Set([...PROPS,...DIMS,'font','background','border','border-width','border-style','border-color',
    'border-top','border-right','border-bottom','border-left','padding','margin','list-style','display']);
  const forbidden = /url\s*\(|expression\s*\(|javascript:|@import|[<>\\]/i;
  /* --- Frame containment ---------------------------------------------------
     Source geometry is measured in a 1200px-wide frame, so the absolutely sized
     widths / min-widths copied from Word, Excel or websites would spill out of
     the Rich Textbox they are pasted into. Everything below rewrites those
     inline sizes so a pasted block always reflows inside its own box.
     Only physical properties are written: BookCloud.cleanHtml keeps exactly those. */
  const UNIT_PX = {px:1,pt:96/72,pc:16,cm:96/2.54,mm:96/25.4,in:96,q:96/101.6};
  const absPx = v => {
    const m = String(v||'').trim().match(/^(-?\d+(?:\.\d+)?)\s*(px|pt|pc|cm|mm|in|q)$/i);
    return m ? Number(m[1]) * UNIT_PX[m[2].toLowerCase()] : null;
  };
  const pctVal = v => {
    const m = String(v||'').trim().match(/^(-?\d+(?:\.\d+)?)%$/);
    return m ? Number(m[1]) : null;
  };
  const IMAGE_TAGS = /^(IMG|VIDEO|CANVAS|SVG|PICTURE|IFRAME|EMBED|OBJECT)$/;
  const CELL_TAGS = /^(TD|TH|COL|COLGROUP)$/;
  const NEG = /(^|[\s(])-/;
  function containTree(root){
    if(!root) return root;
    const nodes = [root,...root.querySelectorAll('*')];
    for(const el of nodes){
      const st = el.style;
      if(!st) continue;
      const tag = el && el.tagName ? el.tagName : '';
      const get = p => String(st.getPropertyValue(p)||'').trim();
      const set = (p,v) => st.setProperty(p,v,'important');
      // ۱) هیچ عنصری با موقعیت‌دهی مطلق/چسبان از کادر بیرون نمی‌زند
      const pos = get('position').toLowerCase();
      if(pos==='absolute'||pos==='fixed'||pos==='sticky') set('position','static');
      // ۲) کمینه‌اندازه‌ها بزرگ‌ترین عامل سرریز جدول‌های ورد هستند
      for(const p of ['min-width','min-inline-size']) if(get(p)) set(p,'0');
      // ۳) بیشینه‌اندازه هرگز از عرض کادر بیشتر نمی‌شود
      for(const p of ['max-width','max-inline-size']){
        const v = get(p);
        if(!v) continue;
        const pct = pctVal(v);
        if(!v.trim() || /^none$/i.test(v) || absPx(v)!=null || (pct!=null && pct>100)) set(p,'100%');
      }
      const imgLike = IMAGE_TAGS.test(tag), cellLike = CELL_TAGS.test(tag);
      // ۴) عرض‌های مطلق: جدول/سلول سیال می‌شوند تا شبکه داخل کادر جا شود
      for(const p of ['width','inline-size']){
        const v = get(p);
        if(!v) continue;
        const pct = pctVal(v), abs = absPx(v);
        if(pct!=null && pct>100) set(p,'100%');
        else if(abs!=null){
          if(imgLike) set(p,'auto');        // عنصر جانشینی: اندازهٔ ذاتی + max-width
          else if(cellLike) set(p,'auto');  // سلول: عرض را جدول توزیع می‌کند
          else set(p,'100%');               // بلوک/جدول: سیال و درون کادر
        }
      }
      // ۵) تصویر/ویدئوی محدودشده نسبت تصویر را حفظ می‌کند
      if(imgLike){
        if(absPx(get('width'))!=null||pctVal(get('width'))!=null) set('height','auto');
        set('max-width','100%');
      }
      if(tag==='TABLE'){
        set('max-width','100%');
        if(String(get('table-layout')).toLowerCase()==='fixed') set('table-layout','auto');
      }
      // ۶) جعبهٔ مدل: padding و border داخل عرض حساب می‌شوند
      set('box-sizing','border-box');
      // ۷) حاشیهٔ منفی یا حاشیهٔ کنار عرض ۱۰۰٪، محتوا را بیرون می‌برد
      for(const p of ['margin','margin-top','margin-right','margin-bottom','margin-left','margin-inline','margin-inline-start','margin-inline-end']){
        const v = get(p);
        if(!v) continue;
        if(NEG.test(v) || /-/.test(v.split(/\s+/)[0]||'')) set(p,'0');
      }
      const wPct = pctVal(get('width'))!=null ? pctVal(get('width')) : pctVal(get('inline-size'));
      if(wPct!=null && wPct>=100){ set('margin-left','0'); set('margin-right','0'); }
      // ۸) تورفتگی منفی و فاصلهٔ سخت: متن باید داخل کادر بشکند
      const ti = get('text-indent');
      if(ti && /^-/.test(ti)) set('text-indent','0');
      const ws = String(get('white-space')).toLowerCase();
      if(ws==='nowrap'||ws==='pre'||ws==='pre-line'||ws==='break-spaces') set('white-space','pre-wrap');
      if(!imgLike) set('overflow-wrap','anywhere');
    }
    return root;
  }
  function contain(html){
    const box = document.createElement('div');
    box.innerHTML = String(html||'');
    containTree(box);
    return box.innerHTML;
  }
  function cssText(style) {
    const out=[];
    for(const p of SAFE) {
      const v=style.getPropertyValue(p);
      if(v&&!forbidden.test(v))out.push(`${p}:${v}${style.getPropertyPriority(p)?' !important':''}`);
    }
    return out.join(';');
  }
  function sheetText(text) {
    try {
      const sheet=new CSSStyleSheet();sheet.replaceSync(text.replace(/<!--|-->/g,''));
      const walk=rules=>[...rules].map(rule=>{
        if(rule.selectorText&&rule.style) return `${rule.selectorText}{${cssText(rule.style)}}`;
        if(rule.type===CSSRule.MEDIA_RULE&&matchMedia(rule.conditionText).matches)return walk(rule.cssRules);
        if(rule.type===CSSRule.SUPPORTS_RULE&&CSS.supports(rule.conditionText))return walk(rule.cssRules);
        return '';
      }).join('\n');
      return walk(sheet.cssRules);
    }catch(_){return '';}
  }
  function mso(el) {
    const raw=el.getAttribute('style')||'';
    const get=n=>raw.match(new RegExp('(?:^|;)\\s*'+n+'\\s*:\\s*([^;]+)','i'))?.[1]?.trim();
    const set=(p,v)=>{if(v&&!el.style.getPropertyValue(p))el.style.setProperty(p,v);};
    const color=get('mso-highlight')||get('mso-shading');
    if(color&&CSS.supports('color',color))set('background-color',color);
    set('font-family',get('mso-bidi-font-family')||get('mso-ascii-font-family'));
    set('font-size',get('mso-bidi-font-size'));
    for(const side of ['', '-top','-right','-bottom','-left']) {
      const b=get('mso-border'+side+'-alt');
      if(b) {
        const val=b.replace(/\bsingle\b/gi,'solid').replace(/\bwindowtext\b/gi,'black');
        if(CSS.supports('border'+side,val))set('border'+side,val);
      }
    }
    for(const p of ['width','height']) {
      const v=el.getAttribute(p);
      if(v&&/^\d+(\.\d+)?%?$/.test(v))set(p,v.endsWith('%')?v:v+'px');
    }
    const bg=el.getAttribute('bgcolor');if(bg&&CSS.supports('color',bg))set('background-color',bg);
    const al=el.getAttribute('align');if(/^(left|right|center|justify)$/i.test(al||'')&&el.tagName!=='TABLE')set('text-align',al);
    const va=el.getAttribute('valign');if(/^(top|middle|bottom|baseline)$/i.test(va||''))set('vertical-align',va);
    if(el.tagName==='FONT') {
      set('font-family',el.getAttribute('face'));set('color',el.getAttribute('color'));
    }
    el.setAttribute('style',cssText(el.style));
  }
  function convert(html,text) {
    if(!window.BookCloud?.sanitizerReady())return '';
    // Already frozen fragments must not be measured or wrapped again.
    const doc=new DOMParser().parseFromString(String(html||''),'text/html');
    if(doc.body.firstElementChild?.matches('[data-paste-source="1"]')&&doc.body.children.length===1)
      return contain(BookCloud.cleanHtml(doc.body.innerHTML));
    const styles=[...doc.querySelectorAll('style')].map(n=>sheetText(n.textContent||'')).join('\n');
    doc.querySelectorAll('script,style,link,meta,base,title,iframe,object,embed,applet,svg,math,xml').forEach(n=>n.remove());
    // Unwrap Office namespaces without dropping their ordinary text / fallback image.
    [...doc.body.querySelectorAll('*')].forEach(el=>{
      if(el.tagName.includes(':'))el.replaceWith(...el.childNodes);
    });
    doc.body.querySelectorAll('img').forEach(img=>{
      if(!/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=\s]+$/i.test(img.getAttribute('src')||'')) {
        const note=doc.createElement('span');note.textContent='['+(img.getAttribute('alt')||'تصویر در کلیپ‌بورد موجود نیست')+']';img.replaceWith(note);
      }
    });
    [doc.body,...doc.body.querySelectorAll('*')].forEach(mso);
    if(!html)doc.body.style.whiteSpace='pre-wrap';
    if(!doc.body.textContent.trim()&&!doc.body.querySelector('img,table,hr')&&text)doc.body.textContent=text;
    const clean=DOMPurify.sanitize(doc.body.innerHTML,{
      ALLOW_DATA_ATTR:false,ALLOW_ARIA_ATTR:false,
      ALLOWED_TAGS:['p','br','b','strong','i','em','u','s','strike','span','div','font','ul','ol','li','a','blockquote','pre','code','h1','h2','h3','h4','h5','h6','sub','sup','table','caption','thead','tbody','tfoot','tr','th','td','hr','img','mark','colgroup','col','figure','figcaption'],
      ALLOWED_ATTR:['id','class','style','href','title','dir','color','face','size','align','colspan','rowspan','start','type','src','alt','width','height','valign','bgcolor','border','cellpadding','cellspacing','span']
    });
    const frame=document.createElement('iframe');
    frame.setAttribute('sandbox','allow-same-origin');frame.setAttribute('aria-hidden','true');frame.tabIndex=-1;
    frame.style.cssText='position:fixed;left:-20000px;top:0;width:1200px;height:900px;visibility:hidden;pointer-events:none';
    document.body.appendChild(frame);
    try {
      const fd=frame.contentDocument;fd.open();
      fd.write('<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:;"></head><body></body></html>');fd.close();
      const style=fd.createElement('style');style.textContent=styles;fd.head.appendChild(style);
      // Browser defaults (not application typography) form the source baseline.
      fd.body.setAttribute('style',doc.body.getAttribute('style')||'');
      fd.body.innerHTML=clean;
      const nodes=[fd.body,...fd.body.querySelectorAll('*')];
      /* آیا منبع، این ویژگی را «صریحاً» تعیین کرده است؟ (صفت، استایل درون‌خطی یا قاعدهٔ CSS) */
      const authored=(el,prop)=>{
        try{
          const inline=String((el.getAttribute&&el.getAttribute('style'))||'');
          if(new RegExp('(?:^|;)\\s*'+prop.replace(/-/g,'\\-')+'\\s*:','i').test(inline))return true;
          if(el.hasAttribute&&el.hasAttribute('dir')&&(prop==='direction'||prop==='unicode-bidi'))return true;
          if(el.hasAttribute&&el.hasAttribute('align')&&prop==='text-align')return true;
          if(el.hasAttribute&&el.hasAttribute('valign')&&prop==='vertical-align')return true;
          const rules=style.sheet?style.sheet.cssRules:[];
          for(const rule of rules){
            if(!rule.selectorText||!rule.style)continue;
            if(!rule.style.getPropertyValue(prop))continue;
            try{if(el.matches(rule.selectorText))return true;}catch(_){}
          }
        }catch(_){}
        return false;
      };
      // Read the complete cascade before writing anything, to avoid changing layout midway.
      const snapshots=nodes.map(el=>{
        const cs=frame.contentWindow.getComputedStyle(el), values=[];
        for(const p of PROPS){
          let v=cs.getPropertyValue(p);
          if(!v)continue;
          /* جهت و تراز: قاب اندازه‌گیری همیشه LTR است؛ اگر مقدارِ محاسبه‌شده را کورکورانه
             بنویسیم، متن فارسیِ چسبانده‌شده «چپ‌چین» و LTR می‌شود و ترازِ راست/وسط از بین
             می‌رود. پس فقط وقتی می‌نویسیم که خودِ منبع تعیینش کرده باشد؛ در غیر این صورت
             محتوا جهت و تراز کادر مقصد را به ارث می‌برد. */
          if(p==='direction'||p==='unicode-bidi'){if(!authored(el,p))continue;}
          if(p==='vertical-align'){if(!authored(el,p))continue;}
          if(p==='text-align'){
            // ترازِ خودِ جدول، «متن‌تراز» نیست (margin/auto است)؛ نوشتنش ترازِ
            // پیش‌فرض سلول‌ها را هم به چپ می‌برد.
            if(el.tagName==='TABLE')continue;
            if(!authored(el,p))continue;
            if(/^(start|end)$/i.test(v)){
              const rtl=cs.getPropertyValue('direction')==='rtl';
              v=v==='start'?(rtl?'right':'left'):(rtl?'left':'right');
            }
          }
          values.push([p,v]);
        }
        // Table/column/cell widths are materialized to keep the grid's geometry.
        // Ordinary text blocks keep auto width and reflow only where the source permits it.
        for(const p of DIMS) {
          let value=el.style.getPropertyValue(p);
          if(!value) {
            const authored=[...style.sheet.cssRules].some(rule=>rule.selectorText&&rule.style.getPropertyValue(p)&&(()=>{try{return el.matches(rule.selectorText);}catch(_){return false;}})());
            if(authored||/^(TABLE|TD|TH|COL|COLGROUP|TR)$/.test(el.tagName)||!['width','height'].includes(p))value=cs.getPropertyValue(p);
          }
          if(value)values.push([p,value]);
        }
        return values;
      });
      nodes.forEach((el,i)=>{
        el.removeAttribute('class');el.removeAttribute('id');el.removeAttribute('style');
        for(const [p,v] of snapshots[i])if(v)el.style.setProperty(p,v.replace(/(-?\d+\.\d{3,})(?=px|pt|em|rem|%|cm|mm|in|\b)/g,n=>String(Math.round(Number(n)*100)/100)),'important');
      });
      const wrapper=document.createElement('div');wrapper.setAttribute('data-paste-source','1');
      wrapper.setAttribute('style',fd.body.getAttribute('style')||'');
      // Body margins are a document viewport detail, not copied-content spacing.
      for(const p of ['margin-top','margin-right','margin-bottom','margin-left'])wrapper.style.setProperty(p,'0','important');
      if(frame.contentWindow.getComputedStyle(fd.body).backgroundColor==='rgba(0, 0, 0, 0)')wrapper.style.setProperty('background-color','#fff','important');
      // قاب هدف هر چقدر هم باریک باشد، قطعهٔ منبع باید داخل همان قاب بماند.
      wrapper.style.setProperty('width','auto','important');
      wrapper.style.setProperty('max-width','100%','important');
      wrapper.style.setProperty('min-width','0','important');
      wrapper.style.setProperty('box-sizing','border-box','important');
      wrapper.style.setProperty('overflow-wrap','anywhere','important');
      wrapper.innerHTML=fd.body.innerHTML;
      containTree(wrapper);
      return BookCloud.cleanHtml(wrapper.outerHTML);
    } finally {frame.remove();}
  }
  const fileData=file=>new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);});
  async function withImages(html,text,files=[]) {
    const images=files.filter(f=>/^image\/(png|jpeg|webp)$/i.test(f.type));
    if(!images.length)return {html,text};
    const data=await Promise.all(images.map(fileData));
    const doc=new DOMParser().parseFromString(html||'','text/html');
    const missing=[...doc.body.querySelectorAll('img')].filter(n=>!/^(data:)/i.test(n.getAttribute('src')||''));
    if(missing.length)data.forEach((src,i)=>missing[i]?.setAttribute('src',src));
    else if(!html||/<(?:object|embed|svg|v:|o:OLEObject)\b/i.test(html)){
      doc.body.replaceChildren();
      data.forEach(src=>{const img=doc.createElement('img');img.src=src;doc.body.appendChild(img);});
    }
    return {html:doc.documentElement.outerHTML,text};
  }
  window.SourceFormat=Object.freeze({convert,withImages,contain,containTree});
})();

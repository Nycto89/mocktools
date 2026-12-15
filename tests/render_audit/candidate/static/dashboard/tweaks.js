import {backgroundClock} from './motion.js';
import {glyphBatch} from './glyph-batch.js';

(() => {
  const $ = s=>document.querySelector(s);
  const clock=$('[data-clock]');
  function time(){ clock.textContent=new Date().toISOString().slice(11,19)+' UTC'; }
  time(); setInterval(time,1000);
  const role=document.body.dataset.preview;
  const trial=window.atlasRenderTrial;
  // Comparison fixtures have no role routes and must not publish a demo identity.
  if(role && !trial){
    document.querySelectorAll('[data-switch-view]').forEach(button=>{
      button.addEventListener('click',()=>location.assign(button.dataset.switchView));
    });
    document.addEventListener('click',event=>{
      const link=event.target.closest('[data-team-window]');
      if(!link||event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      const teams=window.open(link.href,'soctoolsTeams','popup,width=1160,height=840');
      if(teams){event.preventDefault();teams.focus();}
    });
    // Let other open demo windows pick up a change of view from the server.
    const key='soctools-demo-view';
    try{localStorage.setItem(key,role);}catch{}
    window.addEventListener('storage',event=>{
      if(event.key===key && event.newValue!==role)location.replace(location.pathname);
    });
    window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
  }
  document.querySelectorAll('[data-directory]').forEach(el=>el.addEventListener('click',()=>$('#directory').showModal()));
  $('[data-settings]')?.addEventListener('click',()=>$('#settings').showModal());
  document.querySelectorAll('dialog').forEach(dialog=>{
    dialog.querySelector('[data-close]')?.addEventListener('click',()=>dialog.close());
    dialog.addEventListener('click',e=>{
      if(e.target!==dialog)return;
      const r=dialog.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
    });
  });
  const root=document.documentElement;
  const toggle=$('[data-theme-toggle]');
  const themeKey='soctools-theme';
  function setTheme(theme,save=false){
    root.dataset.theme=theme==='light'?'light':'dark';
    const light=root.dataset.theme==='light';
    toggle.title=light?'Switch to dark mode':'Switch to light mode';
    toggle.setAttribute('aria-label',toggle.title);
    $('meta[name="theme-color"]').content=light?'#e9edf3':'#060d1b';
    document.querySelectorAll('[data-option="theme"] button').forEach(button=>{
      button.setAttribute('aria-pressed',button.dataset.value===root.dataset.theme);
    });
    if(save){
      const url=new URL(location.href);
      url.searchParams.delete('theme');
      history.replaceState(null,'',url);
      if($('#settings'))syncLinks();
      try{localStorage.setItem(themeKey,root.dataset.theme);}catch{}
    }
  }
  setTheme(root.dataset.theme);
  toggle.onclick=()=>setTheme(root.dataset.theme==='dark'?'light':'dark',true);
  document.querySelectorAll('[data-option="theme"] button').forEach(button=>{
    button.onclick=()=>setTheme(button.dataset.value,true);
  });
  window.addEventListener('storage',event=>{
    if(event.key===themeKey)setTheme(event.newValue);
  });
  if(!$('#settings'))return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const prefsKey='secops-tweaks';
  function loadPrefs(){
    const prefs={ocean:role?'binary':'travelers',motion:'auto',lift:'on'};
    let saved;
    try{saved=JSON.parse(localStorage.getItem(prefsKey));}catch{return prefs;}
    // Earlier versions stored motion in "ocean" and the pattern in "script".
    if(saved?.ocean && !saved.motion){
      saved.motion={particles:'still',contours:'still',off:'off'}[saved.ocean]||'auto';
      saved.ocean={dots:'particles',glyphs:'travelers',matrix:'matrix'}[saved.script]||
        (saved.motion==='still'?'particles':'travelers');
    }
    for(const key of Object.keys(prefs)){
      if(saved?.[key] && validChoice(key,saved[key]))prefs[key]=saved[key];
    }
    return prefs;
  }
  let prefs=loadPrefs();
  function validChoice(key,value){
    return Array.from($('[data-option="'+key+'"]').children).some(b=>b.dataset.value===value);
  }
  // Temporary style links leave the user's saved choices intact.
  const query=new URLSearchParams(location.search),preview=new URLSearchParams();
  for(const key of ['ocean','motion']){
    const option=key==='motion'&&query.get(key)==='drift'?'live':query.get(key);
    if(option && validChoice(key,option)){
      preview.set(key,option);
    }
  }
  function syncLinks(){
    const params=new URLSearchParams(preview);
    const theme=new URLSearchParams(location.search).get('theme');
    if(theme==='light'||theme==='dark')params.set('theme',theme);
    document.querySelectorAll('a[data-tab], .switcher a[href$="#tools"]').forEach(a=>a.search=params.toString());
  }
  syncLinks();

  const svg=(name,attrs={})=>{
    const el=document.createElementNS('http://www.w3.org/2000/svg',name);
    for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
    return el;
  };
  function particles(host){
    const sea=svg('svg',{viewBox:'0 0 1600 340',preserveAspectRatio:'none'});
    for(let layer=0;layer<2;layer++){
      const group=svg('g');
      for(let row=0;row<32;row++){
        const z=row/31;
        let curve='';
        for(let x=-160;x<=1760;x+=10){
          const u=x/1600;
          const y=102+layer*61+z*(22+149*z)+(38+19*z)*Math.sin(u*8.8+z*1.9+layer*2.4-2.2)
            +22*Math.sin(u*19.2-z*2.7+layer*1.2)+7*Math.sin(u*34+z*1.3+layer*3.2);
          curve+=(x===-160?'M':'L')+x+','+y.toFixed(1);
        }
        if(row===0||row===20){
          group.append(svg('path',{d:curve,class:'crest',opacity:.54}));
        }else{
          group.append(svg('path',{d:curve,'stroke-width':1+z*.85,'stroke-dasharray':'.16 '+(3.5+z*4.1),
            opacity:(.24*(1+Math.cos(z*5+layer*.5)**2)).toFixed(2)}));
        }
      }
      sea.append(group);
    }
    host.append(sea);
  }

  // Draw a local alphabet once per ocean selection. Coordinates use a 10-unit
  // square centered in an 18px cell, leaving room for stems and descenders.
  // Paths keep the symbols legible even on systems without Japanese fonts.
  function oceanAlphabet(style){
    const text=chars=>Array.from(chars,char=>({char}));
    const shapes=(paths,options={})=>paths.map(d=>({path:new Path2D(d),...options}));
    if(style==='binary')return text('01');

    if(style==='travelers'){
      // Square counters, intersecting stems and short return strokes from the
      // title sequence. Double the digit weight among the two cases of Latin.
      const symbols=shapes([
        'M2 4V10M1 8H8V0', 'M1 9V2H9V9M5 0V5',
        'M1 2H8V9H1', 'M1 0V8H9V4M5 4V10',
        'M1 2H8V9H1M8 2L10 0M5 5V6', 'M1 8V5H9V8M5 0V10',
        'M1 2H9V8H1ZM5 2V5', 'M1 8H9V2H1V5H5',
        'M2 9V1H8V7H5V4', 'M1 3V8H9V3M5 1V8',
        'M2 9V1H8V9M5 4V10', 'M2 1V9H8V1ZM5 4V6',
        'M1 1H9V9H5V5H1ZM5 5V1', 'M1 9H8V1H3M2 5H8M5 8V10',
        'M2 1H9V8H2ZM2 4H5V6', 'M2 9V2H8V9H6M5 0V5',
        'M2 1H8V5H2ZM5 5V10', 'M1 3H9M3 1V9H7V6',
        'M1 8H9M3 2V10M8 8V1H5', 'M1 1H8V8H1M4 5H8M4 8V10',
        'M1 9V2H6V7H1M9 1V9', 'M1 2H9M5 0V9H2V6',
        'M1 9V3H9V9M5 3V7', 'M2 0V7H8V0M5 4V10',
        'M1 9H9V2H1M1 5H5V2', 'M2 9V1H8V6H5V9',
        'M2 2H8V9H2ZM5 0V4M5 7V10', 'M2 2V8H8V2M1 5H9',
        'M2 0V8H9V5H5M2 2H7', 'M1 8V2H9V8H5V5',
        'M2 1H8V9H2V6H5M5 1V3', 'M1 5H9V9M3 1V9M6 1V5',
        'M1 3H8V9H2V6M5 0V3', 'M1 1V9H6V5H1M9 1V6',
        'M1 9H9M2 9V2H8V6H5', 'M1 4V2H9V7H5V10M2 7H5'
      ],{sx:.84,weight:1.45});
      return [...text('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz01234567890123456789'),...symbols];
    }

    if(style==='matrix'){
      // Half-width katakana, drawn upright here and reflected in the sheet.
      const kana=shapes([
        // ハ ヒ シ ツ ウ ー
        'M3 2Q2.5 6 0 9M7 2Q9 5 10 9', 'M1 0V8Q1 10 10 9M1 5Q6 4 9 2',
        'M2 1L5 2.5M0 4L3 5.5M1 10Q7 9 10 3', 'M0 2L1.5 5M4 1L5 4M10 1Q9 8 3 10',
        'M5 0V2M1 5V2H9Q9 9 3 10', 'M0 5H10',
        // ナ ミ モ ニ サ ワ
        'M0 3H10M6 0Q6 8 2 10', 'M2 1L9 2.5M2 4.5L8 6M1 8L9 10',
        'M1 1H9M0 5H10M4 1V8Q4 10 9 9', 'M1 2H9M0 8H10',
        'M0 3H10M3 0V6M7 0Q8 8 3 10', 'M1 5V1H9Q9 9 3 10',
        // オ リ ホ マ エ キ
        'M0 3H10M7 0V10H4M7 3Q4 7 0 8', 'M2 0V6M8 0V5Q8 9 3 10',
        'M0 3H10M5 0V10H3M2 5L0 8M8 5L10 8', 'M0 2H10L5 7M2 5L7 10',
        'M1 2H9M5 2V8M0 8H10', 'M1 3L9 2M0 7L10 5M4 0L6 10',
        // ム テ ケ メ カ ユ
        'M5 0L1 9L9 8M7 5L10 10', 'M1 1H9M0 4H10M6 4Q6 9 2 10',
        'M3 0Q2 4 0 5M2 3H10M7 3Q7 8 3 10', 'M8 0Q7 6 0 10M2 3L9 8',
        'M0 3H9L8 10H5M5 0Q5 7 0 10', 'M1 2H8L7 8M0 8H10',
        // ラ セ ネ ス タ ヌ
        'M1 1H9M0 4H9Q8 9 3 10', 'M0 4L10 2L7 6M3 0V8Q3 10 9 9',
        'M4 0L6 1M1 3H9Q6 6 0 8M5 6V10M7 6L10 8', 'M1 1H8Q6 7 0 10M6 5L10 10',
        'M4 0Q3 3 0 5M3 2H9Q8 8 2 10M3 5L7 7', 'M1 1H9Q7 8 0 10M2 4L9 9'
      ],{sx:-.77,weight:1.65});
      const digits=text('0123456789').map(({char})=>({
        char,sx:'259'.includes(char)?-1:1,sy:'36'.includes(char)?-1:1
      }));
      const sun=shapes(['M2 1H8V9H2ZM2 5H8']);
      // * + : = . < > " ｜ ¦ _
      const punctuation=shapes([
        'M5 1V9M2 3L8 7M2 7L8 3','M1 5H9M5 1V9','M5 2V4M5 7V9',
        'M1 3H9M1 7H9','M5 8V10','M8 1L2 5L8 9','M2 1L8 5L2 9',
        'M3 0V3M7 0V3','M5 -1V11','M5 0V4M5 6V10','M1 10H9'
      ]);
      return [...kana,...sun,...digits,...text('Z'),...punctuation];
    }

    // Sci-Fi draws from one pool. The three writing systems keep their
    // different silhouettes even in the smallest, most distant wave.
    const aurebesh=shapes([
      // A–F
      'M0 1V3H5L10 0M0 9V7H5L10 10',
      'M0 4L2 1H8L10 4M0 6L2 9H8L10 6M3 5H7',
      'M2 0V7M5 3V7M8 3V10',
      'M1 1H9L2 10M1 5H6',
      'M0 0L4 10L8 1H10M9 1V10',
      'M10 1Q6 4 1 4V9H10M5 0V9',
      // G–L
      'M1 0V9H6L10 1H3V3',
      'M0 1H10M1 5H9M0 9H10',
      'M2 3L5 0V10',
      'M0 5Q6 5 10 0L6 9H0',
      'M0 1H9V9H0',
      'M2 6L8 10V0',
      // M–R
      'M9 1H7L2 9H9',
      'M2 0Q-1 5 2 10L6 0L10 10',
      'M0 9L3 1H7L10 9Z',
      'M5 1H2Q0 5 2 9H8V0',
      'M9 5V1H1V9H6',
      'M0 1H9L2 10',
      // S–Z
      'M0 0L9 10V0M0 6L5 9',
      'M0 5L3 9H7L10 5M5 0V9',
      'M1 0V9H9V1H6L3 4',
      'M1 0L5 5L9 0M5 5V10',
      'M0 1H10V9H0Z',
      'M1 9L5 0L9 9Z',
      'M5 3L4 1H1L5 10L9 0',
      'M9 0V9H1V7M2 6L5 3H9',
      // Ch, Ae, Eo, Kh, Ng, Oo, Sh, Th
      'M0 1H6L10 9H0',
      'M1 4V1H9V9H1V6M5 5H9',
      'M0 7Q2 5 3 1H7Q8 5 10 7M1 9H9',
      'M0 10L4 5H9M9 0V10',
      'M1 1H9V10M4 1L0 10',
      'M4 1H1V9H4M6 1H9V9H6',
      'M0 0V3M0 7V10M2 2V1H10L6 9H2V8',
      'M1 1H9V9H1ZM1 5H5'
    ],{weight:1.8});

    // Common Sith has flat cuts across the tops and slightly concave sides.
    const sith=shapes([
      // A–F
      'M0 10Q2 6 1 0L7 6L8 0H11Q9 4 9 10L3 5L2 10Z',
      'M1 0H9Q7 5 8 10H1V8H6Q7 5 6 2H1Z',
      'M1 10Q4 5 4 0H8Q5 3 5 8H9L10 10Z',
      'M3 0H9Q7 6 7 10H4Q6 7 6 3H4Z',
      'M0 0H3Q5 6 7 6L8 0H11Q9 3 9 8Q5 8 2 11H-1L4 8Q3 4 0 0',
      'M0 0H4L6 3L9 0H11Q5 5 10 10H0V8H6Q5 5 3 3H1Z',
      // G–L
      'M0 8H3Q5 4 4 0H8Q6 4 6 8H10V10H0Z',
      'M0 0H10Q9 5 11 10H8L7 2H1ZM1 4H5Q3 6 3 10H1Z',
      'M0 0H5L6 5H4L3 2Q2 5 3 8H7L9 0H11L9 8H11L12 10H1Z',
      'M0 10L2 2Q6 2 9 -1H12L6 4L10 10H7L4 5L3 10Z',
      'M0 0H3L4 8H7L8 2H11Q9 6 10 10H1Z',
      'M0 10Q2 6 2 0H6Q3 4 3 8H10L9 11L8 10Z',
      // M–R
      'M0 0H11Q9 5 10 10L5 8V6L8 7V2H5Q3 4 3 10H0Q3 6 2 3H1Z',
      'M0 0H10L9 2H4Q5 6 8 8H10V10H6L3 6L2 10H-1Q4 6 0 0',
      'M0 0H3Q2 4 3 8H10V10H1ZM7 0H10L8 6H7Z',
      'M0 0H5L4 2H3V8H6L9 0H11Q9 4 9 8H11V10H1Z',
      'M0 0H11Q9 4 9 10H5L6 8H7L8 2H0ZM1 4H5Q3 7 3 10H2Z',
      'M0 0H11L10 2H9L10 10H7Q8 5 6 2H4Q2 6 3 10H0Q2 5 0 0',
      // S–Z
      'M-1 0H2L4 8L6 0H8L7 8L10 0H12L9 10H2Z',
      'M0 0H10L11 10H8V2H5Q3 5 5 10H0L1 8H2Q4 3 0 2Z',
      'M0 0H8L7 2H2V8H6Q9 5 9 0H12Q9 6 11 10H9L8 8L6 10H1Z',
      'M3 0H7Q5 4 6 10H3Q5 5 3 0',
      'M1 0H10L9 2H4L3 8H10V10H0Q2 6 1 0',
      'M-1 10L3 0H10Q9 6 11 10H8L7 2L6 10H4L4 3L1 10Z',
      'M2 0H5V2H3ZM2 4H4L5 7H7L8 10H3Z',
      'M0 0H11L10 2H7Q6 6 7 10H4Q5 5 4 2H1Z',
      // 0–9
      'M-1 10L2 0H10Q9 6 11 10H8L7 2H4Q2 6 2 10ZM4 8H6L5 11H4Z',
      'M2 -1H4V1H9Q7 5 7 10H4L6 3H1Z',
      'M0 10L1 0H6Q7 5 11 10H8L4 3Q3 6 4 10Z',
      'M0 7L4 0H6Q8 7 11 10H7L6 7ZM3 5H6L5 2Z',
      'M1 0H10V2L4 6L10 4L4 10H1Q2 4 1 0M4 2V5L7 2Z',
      'M1 0H9V2L6 4L9 5V8H5L4 10H0L3 7H7L4 5L6 2H2Z',
      'M1 0H9Q8 5 10 10H7L6 7H2V5H6V2H1Z',
      'M0 0H10L9 2H4L3 4H9V10H3L4 8H7V6H1ZM0 7H2V9H1Z',
      'M0 0H6L5 2H3L4 4H7L8 0H11L9 10H1V8H7V6H1Z',
      'M0 0H10Q8 5 9 10H1L2 8H6Q8 5 7 2H4V6H2L1 2H0Z'
    ],{fill:true});

    // Klingon pIqaD. Keep the pointed terminals and curved, tapered strokes.
    const piqad=shapes([
      // a b ch D e gh H
      'M0 8L7 0H11Q5 3 8 4L10 5H5Q10 6 10 11Q9 8 6 8Z',
      'M0 3L3 0L4 2Q7 0 11 0Q2 4 8 11Q4 9 3 4L1 5Z',
      'M0 8L4 0Q7 9 11 0L10 8Q9 12 3 9Q10 8 6 6Q4 5 0 8',
      'M3 0Q4 4 10 7Q8 10 4 10Q10 8 5 5Q2 3 3 0M3 5Q1 8 4 9L3 10Q-1 10 3 5',
      'M2 0H10L9 2H5Q3 3 5 8L3 10Q2 6 2 0',
      'M2 0H9L11 2H8L6 7Q9 7 11 9Q6 8 -1 11Q1 8 4 7L6 2H3Z',
      'M2 3L6 0Q11 2 6 5Q3 7 7 11Q2 9 2 3M4 3L7 2L6 1Z',
      // I j l m n ng o
      'M2 0H5Q0 4 5 5Q8 3 6 0H9Q11 3 6 6Q5 8 9 11Q4 10 0 3Z',
      'M0 2L3 0Q5 1 10 1Q10 5 6 9Q10 0 5 4Q4 8 0 10Q5 3 0 2',
      'M1 9L7 0L10 3Q6 2 5 6Q9 7 10 11Q7 8 1 9',
      'M1 3L6 0Q12 1 7 7Q8 1 5 3Q3 7 7 11Q1 9 1 3',
      'M0 4L5 0Q8 0 9 3Q6 2 4 4H9L10 6H5Q6 9 10 11Q4 11 0 4',
      'M-1 0H11L9 5Q8 -1 6 4Q0 4 8 10Q2 9 0 5Q6 3 -1 0',
      'M0 0H9L10 3L8 2L9 4Q4 6 9 11Q2 9 6 4Q7 3 4 2Z',
      // p q Q r S t tlh
      'M0 6Q3 3 4 0L5 3Q10 3 8 6Q6 9 0 10Q10 4 4 4Z',
      'M2 4L6 0Q10 2 6 4Q8 6 5 10Q6 6 2 4',
      'M1 5L5 1L10 0L6 4Q6 9 1 10Q6 6 1 5',
      'M0 0H10L11 3H8V2Q6 4 10 4Q6 5 0 11Q7 3 0 0',
      'M1 0Q4 2 10 1Q3 4 7 7L11 10Q5 8 0 10Q6 6 1 0',
      'M0 10Q0 6 3 4Q2 10 10 0Q8 4 10 7Q5 7 0 10',
      'M0 3Q2 0 5 0L4 5Q8 2 6 0H11L6 5Q4 7 10 10Q5 11 3 8L1 5Q4 1 0 3',
      // u v w y and glottal stop
      'M0 10Q3 4 9 0Q6 3 9 3Q5 3 4 7L8 5L11 7Q7 6 0 10',
      'M0 10Q0 6 2 3Q3 7 7 5Q9 1 12 0Q9 4 11 10L7 7Q2 6 0 10',
      'M1 0H11L9 2Q0 1 6 11Q2 9 1 0',
      'M11 0Q6 6 11 11Q6 9 1 5Q1 0 5 0ZM7 2Q4 1 6 6Z',
      'M4 0Q8 2 6 5Q4 7 6 10Q2 8 4 5Q6 3 4 0',
      // 0–9
      'M0 5Q0 3 10 4Q12 7 1 6Z',
      'M0 10Q1 3 3 1L11 0Q4 2 3 5Z',
      'M8 0Q2 5 8 10Q-1 5 8 0',
      'M6 0Q2 3 10 3Q0 5 10 10Q-3 6 6 0',
      'M0 0L10 10H1L-1 6L2 8H5ZM3 2Q6 0 10 0L5 3Z',
      'M3 10Q-2 0 9 0Q2 3 5 5L9 4Q5 6 9 6Q3 6 5 11Z',
      'M0 0Q5 5 11 2Q9 5 9 10L7 6Q2 4 2 9Q3 4 0 0',
      'M0 3L3 1L4 3L9 0Q4 5 10 11L4 5L2 6L2 4Z',
      'M-1 0Q3 1 4 4L3 0H7L6 4Q7 1 11 0Q5 5 11 10Q7 9 6 6L7 10H3L4 6Q3 9 -1 10Q5 5 -1 0',
      'M0 4L5 0L10 4Q4 2 7 8L8 10L5 9L2 10Q6 2 0 4'
    ],{fill:true});
    return [...aurebesh,...sith,...piqad];
  }

  // Rasterize at the final pixel size. Each wave gets one row of the sheet.
  function makeGlyphs(alphabet,colors,cell){
    const sheet=document.createElement('canvas');
    sheet.width=cell*alphabet.length;
    sheet.height=cell*colors.length;
    const pen=sheet.getContext('2d');
    pen.scale(cell/18,cell/18);
    pen.font='bold 15px Consolas, monospace';
    pen.textAlign='center';
    pen.textBaseline='middle';
    pen.lineJoin='bevel';
    colors.forEach((color,row)=>{
      pen.strokeStyle=pen.fillStyle=color;
      const depth=.91+row*.03;
      alphabet.forEach(({char,path,sx=1,sy=1,weight=1.5,fill},i)=>{
        pen.save();
        pen.translate(9+i*18,9+row*18);
        pen.scale(sx*depth,sy*depth);
        if(char)pen.fillText(char,0,0);
        else{
          pen.translate(-5,-5);
          pen.lineWidth=weight;
          if(fill)pen.fill(path,'evenodd');
          else pen.stroke(path);
        }
        pen.restore();
      });
    });
    return sheet;
  }

  let gpuUnavailable=false;
  function characterWaves(host,style){
    const alphabet=oceanAlphabet(style);
    // A new Sci-Fi mix on each selection, stable while paused or recoloring.
    const sequenceSeed=style==='sci-fi' ? Math.floor(Math.random()*4294967296) : 1842;
    // Explicit renderer selection belongs only to the isolated comparison.
    // Ordinary pages try one GPU batch, then use the more legible Canvas
    // spacing if the browser cannot keep a working WebGL2 context.
    const steady=trial?.steady;
    const fixedDigits=trial?.flow;
    const plain=trial?.mode==='canvas';
    let large=trial?.mode==='large'||!!fixedDigits||gpuUnavailable;
    let canvas=document.createElement('canvas'),gpu,ctx;
    if(!plain&&trial?.mode!=='large'&&!gpuUnavailable){
      try{
        gpu=glyphBatch(canvas);
        canvas.addEventListener('webglcontextlost',fallback);
      }catch{
        // A failed shader can leave the canvas bound to WebGL.
        if(trial?.mode==='webgl')trial.fail();
        gpuUnavailable=large=true;
        canvas=document.createElement('canvas');
      }
    }
    if(!gpu)ctx=canvas.getContext('2d');
    canvas.dataset.renderer=gpu?'webgl2':large?'large':'canvas';
    host.append(canvas);
    function dispose(){
      if(!gpu)return;
      canvas.removeEventListener('webglcontextlost',fallback);
      gpu.dispose();
      gpu=null;
    }
    function fallback(){
      if(!gpu)return;
      if(trial?.mode==='webgl')trial.fail();
      dispose();
      gpuUnavailable=large=true;
      const replacement=canvas.cloneNode(false);
      replacement.dataset.renderer='large';
      canvas.replaceWith(replacement);
      canvas=replacement;
      ctx=canvas.getContext('2d');
      // Rebuild the glyphs immediately, even in Still. Preserve the clock
      // and random sequence without starting a second animation loop.
      width=cell=undefined;
      resize();
    }
    // Four crests like Particles, ordered from farthest to nearest.
    // Speed controls travel direction while the rain always falls down the face.
    const layers=[
      {ink:'--rain-teal',   speed:-.31, frequency:.78, phase: 2.4,  level:.53, depth:.12, scale:.8},
      {ink:'--rain-violet', speed: .38, frequency:1.1, phase:-1.75, level:.60, depth:.13, scale:.87},
      {ink:'--rain-amber',  speed:-.42, frequency:.92, phase: 4.7,  level:.67, depth:.14, scale:.94},
      {ink:'--rain-blue',   speed: .5,  frequency:1,   phase: 0,    level:.74, depth:.16, scale:1}
    ];
    let width,height,ratio,top,amplitude,sheet,cell,elapsed=0;
    const spacing=4, padding=12;
    canvas.style.position='absolute';
    canvas.style.bottom='0';
    function palette(){
      const css=getComputedStyle(root);
      const colors=layers.map(layer=>css.getPropertyValue(layer.ink).trim());
      sheet=makeGlyphs(alphabet,colors,cell);
      paint();
    }
    function resize(){
      const scale=Math.min(2,window.devicePixelRatio||1);
      if(width===host.clientWidth&&height===host.clientHeight&&ratio===scale)return;
      width=host.clientWidth;
      height=host.clientHeight;
      ratio=scale;
      amplitude=Math.min(height*.095,40);
      // Keep the original host coordinates for modal launches. Allocate only
      // the part that can contain ink, including a margin for a full glyph.
      top=Math.max(0,Math.floor(Math.min(...layers.map(layer=>
        height*layer.level-1.27*amplitude*layer.scale))-(large?13:10)));
      canvas.style.height=(height-top)+'px';
      canvas.width=Math.round(width*ratio);
      canvas.height=Math.round((height-top)*ratio);
      const nextCell=Math.max(1,Math.round((large?24:18)*ratio));
      // Fixed seeds preserve the code and timing on a theme or size change.
      let seed=sequenceSeed;
      const random=()=>(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
      const step=large ? 19 : style==='travelers'||style==='sci-fi' ? 16 : 14;
      for(const layer of layers){
        layer.crest=new Float32Array(Math.ceil((width+2*padding)/spacing)+1);
        // Precompute the spatial terms of sin(a-b) and cos(a-b) on resize.
        const basis=layer.crestBasis=new Float64Array(layer.crest.length*6);
        for(let i=0,j=0;i<layer.crest.length;i++,j+=6){
          const u=(i*spacing-padding)/width*layer.frequency;
          const a=14*u+layer.phase,b=25*u+layer.phase*.5+.8,c=40*u+layer.phase*1.3;
          basis[j]=.77*Math.sin(a);   basis[j+1]=-.77*Math.cos(a);
          basis[j+2]=.35*Math.sin(b); basis[j+3]=-.35*Math.cos(b);
          basis[j+4]=.15*Math.cos(c); basis[j+5]=.15*Math.sin(c);
        }
        layer.rows=Math.max(2,Math.round(height*layer.depth/((large?23:17)*layer.scale)));
        layer.streams=Array.from({length:Math.ceil(width/step)+12},(_,i)=>({
          x:(i-6)*step,offset:random(),rate:.44+random()*.35,
          strength:.7+.3*random(),
          chars:Array.from({length:32},()=>Math.floor(random()*alphabet.length))
        }));
      }
      if(cell!==nextCell){
        cell=nextCell;
        palette();
      }else paint();
    }

    function surface(layer,x,depth,t){
      const u=x/width*layer.frequency;
      const wave=.77*Math.sin(14*u-.91*t+layer.phase+.67*depth)
        +.35*Math.sin(25*u-1.26*t+layer.phase*.5-.5*depth+.8)
        +.15*Math.cos(40*u-.45*t+layer.phase*1.3+.6*depth);
      return height*(layer.level+layer.depth*depth)+amplitude*layer.scale*wave;
    }

    function stream(layer,c,t,ink,light){
      c.visible=false;
      if(c.x < -24 || c.x > width+52)return;
      // Nearby streams rise and fall together as a crest rolls past.
      const phase=14*c.x/width*layer.frequency-.91*t+layer.phase;
      const x0=c.x-8*layer.scale*Math.cos(phase);
      const bend=8*Math.sin(phase);
      const flow=Math.abs(t)*c.rate+c.offset;
      const leading=steady ? Math.abs(light)*c.rate+c.offset : flow;
      // A glint runs along the crest. The rest of the rain cascades
      // along the curve and trails away towards the foreground.
      for(let j=0;j<=layer.rows;j++){
        const depth=j/layer.rows;
        const x=x0+layer.scale*depth*(bend-24*depth);
        if(x < -8 || x > width+8)continue;
        const y=surface(layer,x,depth,t);
        const size=((large?20:15)+depth)*layer.scale;
        const crest=j===0;
        // Trails yield to any crest. Where crests cross, the nearer one stays bright.
        const sample=(x+padding)/spacing;
        const left=Math.floor(sample),fraction=sample-left;
        let clearance=1;
        for(let k=crest ? ink+1 : 0;k<layers.length;k++){
          if(k===ink)continue;
          const heights=layers[k].crest;
          const gap=heights[left]+fraction*(heights[left+1]-heights[left])-y;
          if(!crest && k>ink && gap<=0){
            clearance=0;
            break;
          }
          clearance=Math.min(clearance,Math.abs(gap)/size);
        }
        if(!clearance && !crest)continue;
        // Calculate the pulse and select the glyph only for visible rain.
        const age=(crest ? leading : flow)-depth;
        const pulse=crest ? .5+.5*Math.cos(phase*3.3-2.5*light) : 1-(age-Math.floor(age));
        const square=pulse*pulse;
        const shine=square*square;
        const brightness=crest ? (.64+.36*shine*pulse)*(.16+.84*clearance)
          : (.15+.52*shine)*(1-.87*depth)*clearance;
        const alpha=c.strength*brightness;
        if(alpha<.025)continue;
        const index=Math.floor(age*3)+j*7;
        const ch=c.chars[index & (c.chars.length-1)];
        // Keep the actual crest positions, including the bend and crossings.
        if(crest){
          c.crestX=x;
          c.crestY=y;
          c.visible=alpha>.28;
        }
        put(x,y,ink,ch,alpha);
      }
    }
    function put(x,y,ink,ch,alpha){
      // A one-to-one copy avoids resampling tiny bright strokes as the wave moves.
      const leftPx=Math.round(x*ratio-cell/2);
      const topPx=Math.round((y-top)*ratio-cell/2);
      if(gpu)gpu.add(leftPx,topPx,ch,ink,alpha);
      else{
        ctx.globalAlpha=alpha;
        ctx.drawImage(sheet,cell*ch,cell*ink,cell,cell,leftPx,topPx,cell,cell);
      }
    }
    function paint(){
      if(!sheet||!width||!height)return;
      if(!gpu)return render();
      try{render();}catch{fallback();}
    }
    function render(){
      const started=trial && performance.now();
      if(gpu)gpu.begin(sheet,cell);
      else ctx.clearRect(0,0,canvas.width,canvas.height);
      if(fixedDigits)fixedDigits(layers,elapsed,surface,width,height,top,put);
      else drawStreams();
      gpu?.end();
      trial?.record(started);
    }
    function drawStreams(){
      // The Steady trial sends light along fixed crests. Only their leading
      // symbols change, so entire columns of small strokes no longer drift.
      const position=steady ? 0 : elapsed;
      for(const layer of layers){
        const t=position*layer.speed;
        const ca=Math.cos(.91*t),sa=Math.sin(.91*t);
        const cb=Math.cos(1.26*t),sb=Math.sin(1.26*t);
        const cc=Math.cos(.45*t),sc=Math.sin(.45*t);
        const q=layer.crestBasis,base=height*layer.level,amp=amplitude*layer.scale;
        for(let i=0,j=0;i<layer.crest.length;i++,j+=6){
          layer.crest[i]=base+amp*(q[j]*ca+q[j+1]*sa+q[j+2]*cb+q[j+3]*sb+q[j+4]*cc+q[j+5]*sc);
        }
      }
      for(const [ink,layer] of layers.entries()){
        const t=position*layer.speed,light=elapsed*layer.speed;
        for(const current of layer.streams)stream(layer,current,t,ink,light);
      }
    }
    resize();
    function crests(bounds){
      return layers.flatMap((layer,row)=>layer.streams.filter(c=>c.visible).map(c=>({
        x:bounds.left+c.crestX,y:bounds.top+c.crestY,color:'var('+layer.ink+')',sheet,row,cell
      })));
    }
    return {resize,palette,crests,dispose,advance(seconds){elapsed+=seconds;paint();}};
  }

  const host=$('.ocean');
  let scene,frame;
  let lastOrigin=-Infinity;
  function waveOrigin(){
    const bounds=host.getBoundingClientRect();
    if(!bounds.height)return;
    // Particle crests drift via SVG transforms. Sample them in screen coordinates.
    const points=scene ? scene.crests(bounds) : Array.from(host.querySelectorAll('.crest')).flatMap(path=>{
      const matrix=path.getScreenCTM();
      if(!matrix)return [];
      const length=path.getTotalLength(),color=getComputedStyle(path).stroke;
      return Array.from({length:16},(_,i)=>{
        const at=length*(i+Math.random())/16;
        const {x,y}=path.getPointAtLength(at).matrixTransform(matrix);
        return {x,y,color};
      });
    });
    const grid=$('.tool-grid')?.getBoundingClientRect();
    const visible=points.filter(({x,y})=>x>36 && x<bounds.right-36 &&
      y>bounds.top+.22*bounds.height && y<bounds.bottom-46);
    const open=visible.filter(({x,y})=>!grid || y>grid.bottom+5 || x<grid.left || x>grid.right);
    const clear=open.filter(p=>p.x>96 && p.x<bounds.right-96);
    const pool=clear.length ? clear : open.length ? open : visible;
    const fresh=pool.filter(p=>Math.abs(p.x-lastOrigin)>bounds.width*.16);
    const choices=fresh.length ? fresh : pool;
    const point=choices[Math.floor(Math.random()*choices.length)];
    if(point)lastOrigin=point.x;
    return point;
  }

  // Pull a handful of the selected wave's glyphs (or dots) up behind the
  // panel. Each sprite is painted once, then moves with a compositor transform.
  function drawWake(wake,origin,box,dx,dy,duration){
    const {sheet,row,cell}=origin;
    const at=(x,y,s)=>'translate('+x+'px,'+y+'px) scale('+s+')';
    for(let i=0;i<24;i++){
      const mote=document.createElement(sheet?'canvas':'i');
      if(sheet){
        mote.width=mote.height=32;
        const column=Math.floor(Math.random()*sheet.width/cell);
        mote.getContext('2d').drawImage(sheet,column*cell,row*cell,cell,cell,0,0,32,32);
      }
      wake.append(mote);
      const spread=(i+Math.random())/24-.5;
      const x=spread*box.width*.8-dx, y=-dy+Math.random()*14;
      const bend=spread*64;
      mote.animate([
        {opacity:0,transform:at(bend,0,.4)},
        {opacity:.9,transform:at(bend+x*.11,y*.07,1),offset:.22},
        {opacity:.65,transform:at(bend+x*.65,y*.48,.85),offset:.64},
        {opacity:0,transform:at(x,y,.45)}
      ],{delay:Math.random()*duration*.38,duration:duration*(.5+Math.random()*.1),fill:'both'});
    }
  }

  // Bootstrap still handles focus, Escape, backdrop clicks and dismissal.
  // Suppress its slide only while a tool is rising from an animated ocean.
  function canLift(){
    // apply() resolves the system preference unless Animate was chosen.
    const {motion,lift}=document.body.dataset;
    return lift==='on' && motion==='live' && !!Element.prototype.animate;
  }
  document.addEventListener('show.bs.modal',event=>{
    const modal=event.target;
    if(!modal.matches('[data-tool-modal]'))return;
    modal.classList.toggle('ocean-lift',canLift()&&!event.defaultPrevented);
  });
  document.addEventListener('shown.bs.modal',event=>{
    const modal=event.target;
    if(!modal.classList.contains('ocean-lift'))return;
    const panel=modal.querySelector('.modal-content');
    const origin=canLift() && waveOrigin();
    if(!origin || !panel){
      modal.classList.remove('ocean-lift');
      return;
    }
    const box=panel.getBoundingClientRect();
    // A long form may extend below the viewport. Keep its pivot above water.
    const pivot=Math.min(box.height,origin.y-box.top-60);
    const dx=origin.x-box.left-box.width/2,dy=origin.y-box.top-pivot;
    const width=innerWidth,height=innerHeight;
    const duration=560;
    const wake=document.createElement('div');
    wake.className='ocean-wake';
    wake.setAttribute('aria-hidden','true');
    wake.style.left=origin.x+'px';
    wake.style.top=origin.y+'px';
    modal.style.setProperty('--lift-ink',origin.color);
    modal.prepend(wake);

    // Keep the lower edge close to the surface as the top unfurls, then
    // let it catch up. Tilt towards the destination and settle exactly at rest.
    const frames=Array.from({length:21},(_,i)=>{
      const t=i/20;
      const p=1-(1-t)**3*(1+3*t);
      const x=dx*(1-p),y=dy*(1-p*p);
      const tilt=32*x/width;
      const w=.065+.935*p,h=.02+.98*p+.7*t*(1-t)**2;
      return {
        transformOrigin:'50% '+pivot+'px',
        opacity:Math.min(1,.28+2*p),
        transform:'translate3d('+x+'px,'+y+'px,0) skewX('+tilt+'deg) '+
          'perspective('+2*box.height+'px) rotateX('+(-48*(1-p))+'deg) scale('+w+','+h+')'
      };
    });
    const lift=panel.animate(frames,{duration,fill:'both'});
    const stop=()=>lift.cancel();
    function resized(){
      if(width!==innerWidth || height!==innerHeight)stop();
    }
    function finish(){
      lift.cancel();
      wake.remove();
      modal.classList.remove('ocean-lift');
      modal.style.removeProperty('--lift-ink');
      modal.removeEventListener('hide.bs.modal',stop);
      window.removeEventListener('resize',resized);
      reduced.removeEventListener('change',stop);
    }
    lift.finished.then(finish,finish); // A cancellation also clears the wake.
    modal.addEventListener('hide.bs.modal',stop);
    window.addEventListener('resize',resized);
    reduced.addEventListener('change',stop);
    drawWake(wake,origin,box,dx,dy,duration);
  });

  function play(){
    cancelAnimationFrame(frame);
    if(!scene||document.hidden||document.body.dataset.motion!=='live')return;
    const step=backgroundClock();
    function tick(now){
      const dt=step(now);
      if(dt!==null)scene.advance(dt);
      frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
  }
  new ResizeObserver(()=>scene?.resize()).observe(host);
  window.addEventListener('resize',()=>scene?.resize());
  new MutationObserver(()=>scene?.palette()).observe(root,{attributes:true,attributeFilter:['data-theme']});
  document.addEventListener('visibilitychange',play);
  function drawOcean(){
    const {ocean,motion}=document.body.dataset;
    const style=motion==='off'?'off':ocean;
    if(host.dataset.rendered===style)return;
    host.dataset.rendered=style;
    scene?.dispose();
    scene=null;
    host.replaceChildren();
    if(style==='particles')particles(host);
    else if(style!=='off')scene=characterWaves(host,style);
  }
  function apply(){
    document.querySelectorAll('[data-option]').forEach(group=>{
      const key=group.dataset.option;
      if(key==='theme')return;
      let value=preview.get(key)||prefs[key];
      if(value==='auto')value=reduced.matches?'still':'live';
      for(const button of group.children){
        const active=button.dataset.value===value;
        button.setAttribute('aria-pressed',active);
        if(active)document.body.dataset[key]=value;
      }
    });
    drawOcean();
    play();
  }
  reduced.addEventListener('change',apply);
  window.addEventListener('storage',event=>{
    if(event.key===prefsKey || event.key===null){
      prefs=loadPrefs();
      apply();
    }
  });
  document.querySelectorAll('[data-option]:not([data-option="theme"]) button').forEach(button=>button.addEventListener('click',()=>{
    const key=button.parentNode.dataset.option;
    if(preview.has(key)){
      preview.delete(key);
      const url=new URL(location.href);
      url.searchParams.delete(key);
      history.replaceState(null,'',url);
      syncLinks();
    }
    prefs[key]=button.dataset.value;
    apply();
    try{localStorage.setItem(prefsKey,JSON.stringify(prefs));}catch{}
  }));
  apply();
})();

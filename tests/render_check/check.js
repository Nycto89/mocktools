// Only the standalone loopback check loads this script. It never submits results.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const WARMUP = 900;
  const SAMPLE = 4000;
  const scenes = [
    {name:'Globe paused', globe:'pause'},
    {name:'Globe moving', globe:'live'},
    {name:'Wireframe', globe:'wire'},
    {name:'Ocean hidden', motion:'off'},
    {name:'Binary still', motion:'still'},
    {name:'Binary moving', motion:'live'},
    {name:'Particles', motion:'live', svg:true}
  ];
  const trials = [
    {name:'Globe · Canvas', globe:'live', renderer:'canvas'},
    {name:'Globe · Worker', globe:'live', renderer:'worker'},
    {name:'Binary · Canvas', motion:'live', renderer:'canvas'},
    {name:'Binary · WebGL2', motion:'live', renderer:'webgl'},
    {name:'Binary · Larger', motion:'live', renderer:'large'}
  ];
  const standardHeadings = [...document.querySelectorAll('thead th')].map(th=>th.textContent);
  const trialHeadings = ['Scene','Draws/s','P95 spacing','Gaps > 50 ms','P95 main','P95 return','Scale'];
  let active, latest, previous, showing;
  const viewport = () => [innerWidth, innerHeight, devicePixelRatio].join('/');
  const size = () => innerWidth + ' × ' + innerHeight + ' CSS px  ·  Browser pixel ratio ' + devicePixelRatio.toFixed(2);
  const round = number => Number(number.toFixed(1));
  function p95(values) {
    if (!values.length) return null;
    values.sort((a,b) => a-b);
    return round(values[Math.ceil(.95 * values.length) - 1]);
  }

  function cancel(reason) {
    if (active) active.abort(new Error(reason));
  }
  function resize() {
    $('size').textContent = size();
    if (active && active.viewport !== viewport()) cancel('Window size or zoom changed. Run again at a fixed size.');
  }
  resize();
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancel('The tab was hidden. Keep it visible and start a new run.');
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') cancel('Check stopped. No partial results saved.');
  });
  $('stop').onclick = () => cancel('Check stopped. No partial results saved.');

  function paused(win) {
    return win.document.querySelector('[data-motion][aria-label="Play animation"]');
  }

  async function prepare(frame, scene) {
    const ocean = scene.svg ? 'particles' : 'binary';
    const url = scene.globe ? '/login/?theme=dark' :
      '/tools/?theme=dark&ocean=' + ocean + '&motion=' + scene.motion;
    await new Promise(resolve => {
      frame.onload = resolve;
      frame.src = scene.renderer ? '/compare-' + url.slice(1) + '&renderer=' + scene.renderer : url;
      $('stage').append(frame);
    });
    const win = frame.contentWindow, doc = win.document;
    await doc.fonts.ready;
    const fonts = [...doc.fonts].filter(f => f.family === 'Public');
    if (fonts.length < 2 || fonts.some(font => font.status !== 'loaded')) {
      throw new Error('The bundled fonts did not load. Check the preview files and retry.');
    }
    if (scene.globe) {
      const globe = doc.querySelector('#network-globe.drawn');
      if (!globe || paused(win)) throw new Error('The login globe did not start.');
      if (scene.globe === 'pause') doc.querySelector('[data-motion]').click();
      if (scene.globe === 'wire') doc.querySelector('[data-wire]').click();
      if ((scene.globe === 'pause') !== !!paused(win) ||
          (scene.globe === 'wire') !== !!doc.querySelector('[data-wire][aria-pressed=true]')) {
        throw new Error('Globe controls did not reach the requested state.');
      }
      return globe;
    }
    const canvas = doc.querySelector('.ocean canvas');
    const svg = doc.querySelector('.ocean svg');
    if (!doc.querySelector('.tool-card') || doc.body.dataset.motion !== scene.motion ||
        doc.body.dataset.ocean !== ocean || (scene.svg ? !svg : !!canvas !== (scene.motion !== 'off'))) {
      throw new Error('The Tools page did not reach the requested ocean state.');
    }
    return canvas;
  }

  function measure(win, canvas, scene, signal) {
    return new Promise((resolve,reject) => {
      const draws = [], gaps = [];
      const renderer = canvas?.dataset.renderer;
      const gpu = renderer === 'webgl2';
      const ctx = canvas?.getContext(gpu ? 'webgl2' : '2d');
      const clear = gpu ? 'clear' : 'clearRect';
      const original = ctx?.[clear];
      let first, last, recording = false, handle;
      function cleanup() {
        recording = false;
        if (ctx) ctx[clear] = original;
        win.cancelAnimationFrame(handle);
        signal.removeEventListener('abort', cleanup);
      }
      signal.addEventListener('abort', cleanup, {once:true});
      // Both real canvas painters clear the visible surface exactly once per redraw.
      // Time only the issuing task, never force pixel readback or a GPU flush.
      if (ctx) ctx[clear] = function(...args) {
        if (recording) {
          const start = performance.now();
          queueMicrotask(() => { if (recording) draws.push(performance.now() - start); });
        }
        return original.apply(this, args);
      };
      function tick() {
        if (canvas && !canvas.isConnected) {
          cleanup();
          reject(new Error('The renderer changed during measurement. Run the check again.'));
          return;
        }
        const now = performance.now();
        if (first === undefined) {
          first = now;
          recording = true;
        } else {
          gaps.push(now - last);
        }
        last = now;
        if (now - first < SAMPLE) {
          handle = win.requestAnimationFrame(tick);
          return;
        }
        cleanup();
        const seconds = (now - first) / 1000;
        const moving = scene.globe ? scene.globe !== 'pause' : scene.motion === 'live';
        if (canvas && moving !== (draws.length > 0)) {
          reject(new Error('Unexpected redraws or stopped animation. Check the browser and retry.'));
          return;
        }
        const scale = canvas ? Number((canvas.width / canvas.getBoundingClientRect().width).toFixed(2)) : null;
        const engine = gpu ? 'WebGL2' : renderer === 'large' ? 'Larger' : '';
        const name = engine ? scene.name+' · '+engine : scene.name;
        resolve({name, callbacks:round(gaps.length / seconds), gap:p95(gaps),
          stalls:gaps.filter(gap => gap > 50).length, draws:canvas ? round(draws.length / seconds) : null,
          draw:p95(draws), scale});
      }
      handle = win.requestAnimationFrame(tick);
    });
  }

  // A worker owns its canvas after transfer. Measure replies rather than
  // counting submitted jobs or accessing the transferred drawing context.
  function measureTrial(win, canvas, scene, signal) {
    const trial = win.atlasRenderTrial;
    const unavailable = {name:scene.name, unavailable:true};
    if (!trial || trial.mode !== scene.renderer || trial.failed) return unavailable;
    return new Promise(resolve => {
      const main = [], elapsed = [], gaps = [];
      let start, last, handle;
      const waiting = performance.now();
      function cleanup() {
        trial.sample = null;
        win.cancelAnimationFrame(handle);
        signal.removeEventListener('abort', cleanup);
      }
      signal.addEventListener('abort', cleanup, {once:true});
      function observe(issued, total) {
        const now = performance.now();
        if (last !== undefined) gaps.push(now - last);
        last = now;
        main.push(issued);
        elapsed.push(total);
      }
      function tick() {
        const now = performance.now();
        if (trial.failed || (!trial.ready && now - waiting > 3000)) {
          cleanup();
          resolve(unavailable);
          return;
        }
        if (trial.ready && start === undefined) {
          start = now;
          trial.sample = observe;
        }
        if (start === undefined || now - start < SAMPLE) {
          handle = win.requestAnimationFrame(tick);
          return;
        }
        cleanup();
        if (!elapsed.length) { resolve(unavailable); return; }
        resolve({name:scene.name, draws:round(1000*elapsed.length/(now-start)), gap:p95(gaps),
          stalls:gaps.filter(gap=>gap>50).length, main:p95(main), total:p95(elapsed),
          scale:Number(((trial.width || canvas.width)/canvas.getBoundingClientRect().width).toFixed(2))});
      }
      handle = win.requestAnimationFrame(tick);
    });
  }

  async function checkScene(scene, controller) {
    const signal = controller.signal;
    const frame = document.createElement('iframe');
    frame.title = 'Sample ' + scene.name;
    frame.setAttribute('inert', '');
    const timeout = setTimeout(() => cancel('The scene took too long to load or draw. Retry in a visible tab.'), 20000);
    let interrupted;
    const stop = new Promise((_, reject) => {
      interrupted = () => reject(signal.reason);
      signal.addEventListener('abort', interrupted, {once:true});
    });
    try {
      const canvas = await Promise.race([prepare(frame, scene), stop]);
      await Promise.race([new Promise(r => setTimeout(r, WARMUP)), stop]);
      const sample = scene.renderer ? measureTrial : measure;
      return await Promise.race([sample(frame.contentWindow, canvas, scene, signal), stop]);
    } finally {
      clearTimeout(timeout);
      signal.removeEventListener('abort', interrupted);
      frame.contentWindow?.atlasRenderTrial?.close();
      frame.remove();
    }
  }

  async function run(experiment) {
    if (active || document.hidden) return;
    const controller = new AbortController();
    controller.viewport = viewport();
    active = controller;
    const sequence = experiment ? trials : scenes;
    const result = {size:$('build').textContent+' · '+size(), viewport:controller.viewport, dpr:devicePixelRatio, rows:[], experiment};
    $('message').textContent = '';
    $('manual').hidden = true;
    $('stage').hidden = false;
    document.querySelector('main').inert = true;
    $('stop').focus();
    try {
      for (const [index, scene] of sequence.entries()) {
        $('step').textContent = (index+1) + ' / ' + sequence.length + '   ·   ' + scene.name;
        result.rows.push(await checkScene(scene, controller));
        if (viewport() !== result.viewport) throw new Error('Window scale changed. Please retry.');
      }
      previous = latest;
      latest = result;
      show(latest);
    } catch (error) {
      $('message').textContent = error.message || 'Check interrupted. Please retry.';
    } finally {
      active = null;
      $('stage').hidden = true;
      document.querySelector('main').inert = false;
      if (latest === result) $('heading').focus();
      else $('start').focus();
    }
  }

  const value = (v, unit = '') => v === null ? '—' : v + unit;
  function show(result) {
    showing = result;
    $('intro').hidden = true;
    $('results').hidden = false;
    $('manual').hidden = true;
    const experiment = result.experiment;
    $('start').textContent = experiment ? 'Start check' : 'Run again';
    $('results').classList.toggle('trial',experiment);
    $('standardGuide').hidden = experiment;
    $('trialGuide').hidden = !experiment;
    const headings = experiment ? trialHeadings : standardHeadings;
    document.querySelectorAll('thead th').forEach((th,i)=>th.textContent=headings[i]);
    $('previous').hidden = !previous;
    $('previous').textContent = showing === latest ? 'View previous' : 'View latest';
    $('heading').textContent = showing === latest ? 'Latest run' : 'Previous run';
    $('runInfo').textContent = result.size + '  ·  4 seconds per scene';
    $('rows').replaceChildren();
    for (const row of result.rows) {
      const tr = $('rows').insertRow();
      const name = document.createElement('th');
      name.scope = 'row';
      name.textContent = row.name;
      tr.append(name);
      if (row.unavailable) {
        const td = tr.insertCell();
        td.colSpan = headings.length-1;
        td.className = 'unavailable';
        td.textContent = 'Unavailable';
        continue;
      }
      const cells = experiment
        ? [row.draws,value(row.gap,' ms'),row.stalls,value(row.main,' ms'),value(row.total,' ms'),value(row.scale,'×')]
        : [row.callbacks,value(row.gap,' ms'),row.stalls,value(row.draws),value(row.draw,' ms'),value(row.scale,'×')];
      for (const cell of cells) tr.insertCell().textContent = cell;
    }
    const limited = result.rows.filter(r => r.scale && r.scale + .02 < result.dpr);
    $('scaling').textContent = limited.length ? 'Canvas below the browser pixel ratio in ' +
      limited.map(r => r.name).join(', ') + '. Check sharpness at this size.' : '';
    if (experiment) {
      $('compare').textContent = 'Target 30 FPS · Larger uses Canvas with more space between characters.';
      $('summary').value = ['Atlas renderer comparison v1 | ' + result.size + ' | 4 s per scene | 30 FPS target',
        'Scene | draws/s | P95 spacing ms | gaps >50 ms | P95 main ms | P95 return ms | canvas scale',
        ...result.rows.map(r => r.unavailable ? r.name+' | Unavailable' :
          [r.name,r.draws,r.gap??'-',r.stalls,r.main,r.total,r.scale].join(' | '))].join('\n');
      return;
    }
    let comparison = '';
    if (previous && !previous.experiment && !latest.experiment) {
      const change = i => previous.rows[i].gap + ' → ' + latest.rows[i].gap + ' ms';
      comparison = previous.viewport === latest.viewport
        ? 'P95 gap, previous → latest. Globe moving ' + change(1) + ' · Binary moving ' + change(5) + '. Lower is better.'
        : 'The two runs used different viewport sizes or pixel ratios. Match them before comparing.';
    }
    $('compare').textContent = comparison;
    $('summary').value = ['Atlas rendering check v3 | ' + result.size + ' | 4 s per scene | 30 FPS target',
      'Scene | callbacks/s | P95 gap ms | gaps >50 ms | redraws/s | P95 draw ms | canvas scale',
      ...result.rows.map(row => [row.name,row.callbacks,row.gap,row.stalls,row.draws,row.draw,row.scale]
        .map(v => v === null ? '-' : v).join(' | '))].join('\n');
  }
  $('start').onclick = () => run(false);
  $('experiments').onclick = () => run(true);
  $('previous').onclick = () => show(showing === latest ? previous : latest);
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('summary').value);
      $('message').textContent = 'Summary copied. It contains only the displayed measurements.';
    } catch {
      $('manual').hidden = false;
      $('summary').select();
    }
  };
})();

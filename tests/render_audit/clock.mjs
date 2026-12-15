// Run with Node from any working directory. Pass --json to emit the replay data.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { backgroundClock as previous } from '../../static/dashboard/motion.js';
import { backgroundClock as current, backgroundFps } from './candidate/static/dashboard/motion.js';

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8').replaceAll('\r\n','\n');
const digest = source => createHash('sha256').update(source).digest('hex');
const baselineSha256 = digest(read('../../static/dashboard/motion.js'));
assert.equal(backgroundFps, 30);

// The offline detail page embeds the same clock without the module exports.
const app = read('./candidate/static/dashboard/motion.js');
const inline = app.slice(app.indexOf('export const backgroundFps')).replaceAll('export ', '').trim();
assert.ok(inline.includes('function backgroundClock()') && read('../render_check/detail.html').includes(inline),
  'Offline and application clocks must agree');
const seconds = 60, repetitions = 3;
const traces = [];
const round = value => Number(value.toFixed(4));

function fixed(hz, offset = () => 0) {
  const length = Math.floor(hz * seconds);
  return Array.from({length}, (_, i) => (i + 1) * 1000 / hz + (i + 1 === length ? 0 : offset(i + 1)));
}
function uniform(amplitude, state) {
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return amplitude * (2 * state / 4294967296 - 1);
  };
}
function stats(gaps) {
  const sorted = [...gaps].sort((a,b) => a-b);
  const p = f => round(sorted[Math.ceil(f * gaps.length) - 1]);
  return {
    count: gaps.length, rateHz: round(gaps.length / seconds), minMs: round(sorted[0]),
    p50Ms: p(.5), p95Ms: p(.95), p99Ms: p(.99), maxMs: round(sorted.at(-1)),
    gapsOver50Ms: gaps.filter(g => g > 50).length
  };
}
function run(clock, stamps) {
  const gate = clock();
  assert.equal(gate(0), 0);
  let lastDraw = 0;
  const gaps = [], perTenSeconds = [0,0,0,0,0,0];
  for (const t of stamps) {
    const dt = gate(t);
    if (dt === null) continue;
    const gap = t - lastDraw;
    assert(gap >= 12);
    assert.equal(dt, Math.min(gap,80)/1000);
    gaps.push(gap);
    perTenSeconds[Math.ceil(t/10000) - 1]++;
    lastDraw = t;
  }
  return { ...stats(gaps), perTenSeconds };
}

const checks = [];
function test(name, stamps, hz, expectEvery = false) {
  const callbacks = stats(stamps.map((t, i) => t - (stamps[i-1] || 0)));
  assert(callbacks.minMs > 0 && stamps.at(-1) <= seconds * 1000, name);
  const baseline = run(previous, stamps);
  assert(baseline.minMs >= 20, name);
  const trial = run(current, stamps);
  for (let i=1; i<repetitions; ++i) {
    assert.deepEqual(run(previous, stamps), baseline);
    assert.deepEqual(run(current, stamps), trial);
  }
  traces.push({ name, callbacks, baseline, trial });
  checks.push(() => {
    assert(trial.rateHz <= 30.5, name);
    if (expectEvery) {
      assert.equal(trial.count, stamps.length, name);
      assert.equal(trial.gapsOver50Ms, callbacks.gapsOver50Ms, name);
    }
    if (typeof hz === "number" && hz >= 31) assert(Math.abs(trial.count - seconds * 30) <= 1, name);
    if (typeof hz === "number" && hz >= 60) assert.equal(trial.gapsOver50Ms, 0, name);
    if (Array.isArray(hz)) hz.forEach((rate, idx) => {
      const target = rate <= 30.5 ? rate : 30;
      assert(Math.abs(trial.perTenSeconds[idx] - target * 10) <= 1, name + ' segment ' + idx);
    });
  });
}
for (const hz of [20,24,25,29.97,30,30.1,30.5,31,32,48,59.94,60,60.1,90,120,144,165,240]) {
  test(hz + ' Hz', fixed(hz), hz, hz <= 30.5);
}
for (const amplitude of [5,10]) {
  for (const seed of [17,318,417,1842,2026]) {
    test('30 Hz uniform +/-' + amplitude + ' ms seed ' + seed, fixed(30,uniform(amplitude,seed)),30,true);
  }
}
for (const amplitude of [8,12]) {
  test('30 Hz sine +/-'+amplitude+' ms, 10 frames per cycle',
    fixed(30,i => amplitude * Math.sin(i * 2 * Math.PI / 10)),30,true);
}
// Combine slow clock drift and callback jitter. A gate that only examines
// the most recent input interval can pass the first 20 traces and fail here.
const mixedStart = traces.length;
for (const hz of [29.97,30.1,30.2,30.5]) {
  for (const seed of [17,318,417,1842,2026]) {
    test(hz + ' Hz uniform +/-10 ms seed ' + seed, fixed(hz,uniform(10,seed)),hz,true);
  }
}
const near30 = traces.slice(mixedStart);
assert.equal(near30.length, 20);
for (const hz of [60,90,120,144]) {
  test(hz + ' Hz uniform +/-2 ms seed 318', fixed(hz,uniform(2,318)),hz);
}
for (const rates of [[60,30,120,24,30.1,60],[30.1,144,25,32,48,30],[30,24,60,30,25,120]]) {
  test('10 s each, Hz ' + rates.join('/'), rates.flatMap((hz, j) =>
    Array.from({length:hz*10}, (_,i) => j*10000 + (i+1)*1000/hz)), rates);
}
assert.equal(traces.length, 57);
for (const gate of [previous(), current()]) {
  assert.equal(gate(1234), 0);
  assert.equal(gate(1235), null);
  assert.equal(gate(1734), .08);
  assert.equal(gate(1736), null);
  assert.equal(gate(1767), .033);
}

for (const check of checks) check();

// Rate sweep to catch threshold artifacts between common refresh rates.
const sweep = { lowest: 20, highest: 240, step: .1, cases: 0, maximumDrawsPerSecond: 0 };
for (let tenths = 200; tenths <= 2400; tenths++) {
  const hz = tenths / 10, gate = current();
  gate(0);
  let draws = 0;
  for (let i = 1; i <= tenths * 6; i++) if (gate(i * 10000 / tenths) !== null) draws++;
  assert(draws <= 1830, hz + ' over ceiling');
  if (hz <= 30.5) assert.equal(draws,tenths*6, hz + ' under rate');
  else assert(Math.abs(draws - 1800) <= 1, hz + ' missed target');
  sweep.cases++;
  sweep.maximumDrawsPerSecond = Math.max(sweep.maximumDrawsPerSecond,draws / seconds);
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({
    baselineSha256, trialSha256: digest(app), seconds, repetitions,
    method: 'Synthetic 60-second callback timelines using the shipped and trial gates. Initial callback at t=0 primes the clock. Counts exclude that first draw. P95 uses nearest rank. Gaps count exact elapsed times >50 ms. Each case is replayed three times and must match exactly.',
    limits: 'Draws count accepted simulation updates. Browser execution, display, painting, GPU and remote delivery are outside this test. Jitter is an offset from nominal arrival time, with both endpoints fixed.',
    sweep, traces
  }, null, 2));
} else {
  const gaps = key => near30.reduce((sum, trace) => sum + trace[key].gapsOver50Ms, 0);
  console.log('PASS clock', { timelines:traces.length, repetitions, ...sweep });
  console.log('Gaps over 50 ms in 20 one-minute runs near 30 Hz with jitter', {
    input:gaps('callbacks'), baseline:gaps('baseline'), current:gaps('trial')
  });
}

import fs from 'node:fs';
import {parseCode, pitchToMidi} from '@k-l-lambda/lilylet';
const doc = parseCode(fs.readFileSync('/home/camus/work/youtube-piano-score/scores/GBe7gjgGYo8/spartito.lyl', 'utf8'));
const M = i => doc.measures[i - 1];
function notes(m, staff) {
  const out = [];
  const walk = (evs) => { for (const e of evs) {
    if (e.type === 'tuplet') { walk(e.events); continue; }
    if (e.type === 'note') for (const p of e.pitches) out.push({midi: pitchToMidi(p), grace: !!e.grace, staff});
  }};
  m.parts.forEach(p => p.voices.forEach(v => { if (v.staff === staff) walk(v.events); }));
  return out;
}
const tests = [];
const ok = (name, cond, extra = '') => tests.push([name, cond, extra]);

// 1 m1: right hand silent
ok('m1 RH has no notes', notes(M(1), 1).length === 0, `got ${notes(M(1),1).length}`);

// 2 m8 bass Bbb -> Ab
const m8 = notes(M(8), 2).filter(n => !n.grace).map(n => n.midi);
ok('m8 LH starts Bbb2(45) then Ab2(44)', m8[0] === 45 && m8.includes(44), `${m8.slice(0,7)}`);

// 3 m23 contains G# (56)
ok('m23 has G#4(56)', notes(M(23), 2).some(n => n.midi === 56));

// 4 m37 bass D# (39)
const m37 = notes(M(37), 2).filter(n => !n.grace).map(n => n.midi);
ok('m37 LH has D#2(39)', m37.includes(39), `${m37.slice(0,8)}`);

// 5 m41 bass A(45) -> m42 Bb(46)
const low = (i, s) => Math.min(...notes(M(i), s).filter(n => !n.grace).map(n => n.midi));
ok('m41 LH lowest is A1(33)', low(41, 2) === 33, `${low(41,2)}`);
ok('m42 LH lowest Bb1(34)', low(42, 2) === 34, `${low(42,2)}`);
ok('m43 LH lowest Cb1(35)', low(43, 2) === 35, `${low(43,2)}`);

// 6 m42/43/44 each one accented Gb6 (90) in RH, m45 has F#6(90)+F6(89)
for (const i of [42, 43, 44]) {
  const g = notes(M(i), 1).filter(n => n.midi === 90);
  const ng = notes(M(i), 1).filter(n => n.midi === 90 && !n.grace);
  const gr = notes(M(i), 1).filter(n => n.midi === 78 && n.grace);
  ok(`m${i} RH has two attacked Gb6 + grace Gb5`, g.length === 2 && ng.length === 2 && gr.length === 1, `all=${g.length}, attacked=${ng.length}, grace78=${gr.length}`);
}
const m45 = notes(M(45), 1).filter(n => !n.grace).map(n => n.midi);
ok('m45 RH has F#/Gb6(90) and F6(89)', m45.includes(90) && m45.includes(89), `${m45.slice(0,6)}`);

// 7 m44 LH contains C(48), C#(49), D(50)
const m44 = notes(M(44), 2).filter(n => !n.grace).map(n => n.midi);
ok('m44 LH has C, C#, D', [48, 49, 50].every(p => m44.includes(p)), `${m44.slice(0,12)}`);

// 8 m53 LH bass in OMR is D natural (50) - documented discrepancy
ok('m53 LH lowest is D natural(50) in OMR', low(53, 2) === 50, `${low(53,2)}`);

// 9 m63/64 tritone dyads
const trit = (i) => { const xs = notes(M(i), 1).filter(n => !n.grace).map(n => n.midi); return [xs[0], xs[1]]; };
const p1 = trit(63), p2 = trit(64);
const isTrit = ([a, b]) => Math.abs(a - b) === 6;
ok('m63 first dyad is a tritone', isTrit(p1), `${p1}`);
ok('m64 first dyad is a tritone', isTrit(p2), `${p2}`);
const m63all = notes(M(63), 1).filter(n => !n.grace).map(n => n.midi);
const m64all = notes(M(64), 1).filter(n => !n.grace).map(n => n.midi);
ok('m63 second dyad is a tritone', Math.abs(m63all[2] - m63all[3]) === 6, `${m63all.slice(0,4)}`);
ok('m64 second dyad is a tritone (Bbb-Eb)', Math.abs(m64all[2] - m64all[3]) === 6, `${m64all.slice(0,4)}`);

// 10 m26/27/28 identical to m2/3/4 (note multisets)
const ms = (i, s) => notes(M(i), s).filter(n => !n.grace).map(n => n.midi).sort((a,b)=>a-b).join(',');
ok('m26 RH == m2 RH', ms(26,1) === ms(2,1));
ok('m46 RH == m26 RH', ms(46,1) === ms(26,1));
ok('m54 shares m16 top register', Math.max(...notes(M(54),1).map(n=>n.midi)) === Math.max(...notes(M(16),1).map(n=>n.midi)));

let fail = 0;
for (const [n, c, e] of tests) { if (!c) fail++; console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${e ? '  ' + e : ''}`); }
console.log(`\n${tests.length - fail}/${tests.length} passed`);
process.exit(fail ? 1 : 0);

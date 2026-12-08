import fs from 'node:fs';
import {parseCode, pitchToMidi} from '@k-l-lambda/lilylet';
const doc = parseCode(fs.readFileSync(process.argv[2], 'utf8'));
const DEG = ['1','b2','2','b3','3','4','#4','5','b6','6','b7','7'];
const PCN = {0:'C',1:'Db',2:'D',3:'Eb',4:'E',5:'F',6:'Gb',7:'G',8:'Ab',9:'A',10:'Bb',11:'B'};
function flat(evs, t = 0, ratio = 1, out = []) {
  for (const e of evs) {
    if (e.type === 'tuplet') { const r = e.ratio.numerator / e.ratio.denominator; t = flat(e.events, t, ratio * r, out); continue; }
    let d = 0;
    if (e.duration) { const {division, dots = 0} = e.duration; d = (4 / division) * (2 - 2 ** -dots) * ratio; }
    if (e.type === 'note') out.push({t, d, midis: e.pitches.map(pitchToMidi), grace: !!e.grace});
    t += e.type === 'grace' ? 0 : d;
  }
  return t;
}
const setstr = s => { const pcs = [...new Set(s.map(x=>x.midis.map(m=>((m%12)+12)%12)).flat())].sort((a,b)=>a-b); const bass = Math.min(...s.flatMap(x=>x.midis)); return `bass ${PCN[bass%12]}${Math.floor(bass/12)-1} {${pcs.map(p=>DEG[((p-1)+12)%12]).join(' ')}}`; };
doc.measures.forEach((m, i) => {
  const byStaff = {};
  m.parts.forEach(p => p.voices.forEach(v => {
    const ns = []; flat(v.events.filter(e => !['context','pitchReset','barline'].includes(e.type)), 0, 1, ns);
    const real = ns.filter(x => !x.grace);
    if (!real.length) return;
    (byStaff[v.staff] ||= []).push(...real);
  }));
  const out = [];
  for (const s of [2,1]) {
    const ev = byStaff[s]; if (!ev) continue;
    const total = Math.max(...ev.map(x => x.t + x.d));
    const cut = total / 2;
    const a = ev.filter(x => x.t < cut - 1e-6), b = ev.filter(x => x.t >= cut - 1e-6);
    out.push(`staff${s}: ${a.length?setstr(a):'-'} | ${b.length?setstr(b):'-'}`);
  }
  console.log(`m${i+1}\n  ` + out.join('\n  '));
});

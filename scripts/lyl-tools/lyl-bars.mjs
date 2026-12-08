import fs from 'node:fs';
import {parseCode, pitchToMidi} from '@k-l-lambda/lilylet';
const doc = parseCode(fs.readFileSync(process.argv[2], 'utf8'));
const L = {c:'C',d:'D',e:'E',f:'F',g:'G',a:'A',b:'B'};
const A = {flat:'b',sharp:'#',natural:'n',doubleflat:'bb',doublesharp:'x'};
const nm = p => L[p.phonet] + (A[p.accidental] || '') + (Math.floor(pitchToMidi(p)/12)-1);
// flat list of sounding notes with start time (in quarters), for one voice
function flat(evs, t = 0, ratio = 1, out = []) {
  for (const e of evs) {
    if (e.type === 'tuplet') { const r = e.ratio.numerator / e.ratio.denominator; t = flat(e.events, t, ratio * r, out); continue; }
    let d = 0;
    if (e.duration) {
      const {division, dots = 0} = e.duration;
      d = (4 / division) * (2 - 2 ** -dots) * ratio * (e.ratio ? e.ratio.numerator / e.ratio.denominator : 1);
    }
    if (e.type === 'note') out.push({t, d, pitches: e.pitches.map(pitchToMidi), names: e.pitches.map(nm), grace: !!e.grace});
    else if (e.type === 'rest') out.push({t, d, rest: true});
    t += e.type === 'grace' ? 0 : d;
  }
  return t;
}
for (let i = 0; i < doc.measures.length; i++) {
  const m = doc.measures[i];
  const rows = [];
  m.parts.forEach((p, pi) => p.voices.forEach((v, vi) => {
    const ev = v.events.filter(e => e.type !== 'context' && e.type !== 'pitchReset' && e.type !== 'barline');
    const ns = [];
    flat(ev, 0, 1, ns);
    const real = ns.filter(x => !x.rest && !x.grace);
    if (!real.length) return;
    const lo = real.map(x => Math.min(...x.pitches));
    const hi = real.map(x => Math.max(...x.pitches));
    const seq = real.map((x, k) => (lo[k]===hi[k] ? x.names[0] : `${x.names.join('/')}`)).join(' ');
    rows.push(`  s${v.staff}: bass ${Math.min(...lo)} top ${Math.max(...hi)} | ${seq}`);
  }));
  console.log(`m${i+1}`);
  console.log(rows.join('\n'));
}

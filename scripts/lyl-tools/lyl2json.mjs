import fs from 'node:fs';
import {parseCode, pitchToMidi} from '@k-l-lambda/lilylet';

const file = process.argv[2];
const doc = parseCode(fs.readFileSync(file, 'utf8'));
const ACC = {undefined: '', natural: '', sharp: 'sharp', flat: 'flat', doubleSharp: 'double-sharp', doubleFlat: 'double-flat'};
const NAME = {c: 'C', d: 'D', e: 'E', f: 'F', g: 'G', a: 'A', b: 'B'};

function flat(evs, t, ratio, out) {
  for (const e of evs) {
    if (e.type === 'tuplet') {
      const r = e.ratio.numerator / e.ratio.denominator;
      t = flat(e.events, t, ratio * r, out);
      continue;
    }
    let d = 0;
    if (e.duration) {
      const {division, dots = 0} = e.duration;
      d = (4 / division) * (2 - 2 ** -dots) * ratio;
    }
    if (e.type === 'note') {
      const ps = e.pitches.map(p => {
        const midi = pitchToMidi(p);
        return {midi, letter: NAME[p.phonet], acc: ACC[p.accidental === undefined ? 'natural' : p.accidental], octave: p.octave + 4};
      });
      out.push({t, d, ps, grace: !!e.grace});
    }
    if (e.type !== 'grace') t += d;
  }
  return t;
}

const out = [];
doc.measures.forEach((m, i) => {
  const notes = [];
  m.parts.forEach((p, pi) => p.voices.forEach((v, vi) => {
    const ns = [];
    flat(v.events.filter(e => !['context', 'pitchReset', 'barline'].includes(e.type)), 0, 1, ns);
    for (const n of ns) notes.push({staff: v.staff, part: pi, voice: vi, ...n});
  }));
  out.push({measure: i + 1, notes});
});
fs.writeFileSync(process.argv[3], JSON.stringify(out));
console.log('measures', out.length, 'notes', out.reduce((a, m) => a + m.notes.filter(n => !n.grace).length, 0));

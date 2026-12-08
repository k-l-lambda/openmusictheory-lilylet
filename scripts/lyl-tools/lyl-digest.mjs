import fs from 'node:fs';
import {parseCode, pitchToMidi} from '@k-l-lambda/lilylet';

const doc = parseCode(fs.readFileSync(process.argv[2], 'utf8'));
const ACC = {flat: '♭', sharp: '♯', natural: '♮', doubleflat: '♭♭', doublesharp: '♯♯'};
const L = {c: 'C', d: 'D', e: 'E', f: 'F', g: 'G', a: 'A', b: 'B'};
function pname(p) {
  const midi = pitchToMidi(p);
  const oct = Math.floor(midi / 12) - 1;
  return L[p.phonet] + (ACC[p.accidental] || '') + oct;
}
function dstr(d) {
  if (!d) return '';
  const dots = '.'.repeat(d.dots || 0);
  const map = {1: 'whole', 2: 'half', 4: 'quarter', 8: '8th', 16: '16th', 32: '32nd', 64: '64th', 128: '128th'};
  return (map[d.division] || d.division) + dots;
}
function marks(ms) {
  const out = [];
  for (const m of ms || []) {
    switch (m.markType) {
      case 'dynamic': out.push('\\' + m.type); break;
      case 'slur': out.push(m.start ? '(' : ')'); break;
      case 'beam': if (m.start) out.push('['); break;
      case 'articulation': out.push('^' + (m.type || '')); break;
      case 'ornament': out.push('~' + (m.type || '')); break;
      case 'fingering': break;
      case 'pedal': out.push(m.type === 'sustainOn' ? 'PED>' : m.type === 'sustainOff' ? '<PED' : m.type); break;
      default: out.push(m.type || m.markType);
    }
  }
  return out.length ? ' ' + out.join(' ') : '';
}
function walk(evs) {
  const parts = [];
  for (const e of evs) {
    if (e.type === 'note') {
      const s = (e.grace ? 'g:' : '') + e.pitches.map(pname).join(' ') + ':' + dstr(e.duration) + marks(e.marks);
      parts.push(s);
    } else if (e.type === 'rest') {
      parts.push((e.invisible ? 's' : 'r') + ':' + dstr(e.duration));
    } else if (e.type === 'tuplet') {
      parts.push(`tuplet${e.ratio.numerator}/${e.ratio.denominator}{ ` + walk(e.events) + ' }');
    } else if (e.type === 'context') {
      const c = e;
      if (c.ottava !== undefined) parts.push(`\\ottava${c.ottava}`);
      if (c.clef) parts.push(`\\clef${c.clef}`);
      if (c.stemDirection) parts.push(c.stemDirection === 'up' ? '/up' : '/down');
      if (c.time) parts.push(`\\time${c.time.numerator}/${c.time.denominator}`);
      if (c.key) parts.push('\\key' + (c.key.pitch || '') + (c.key.accidental || '') + (c.key.mode || ''));
      if (c.tempo) parts.push(`\\tempo${c.tempo.bpm}`);
    } else if (e.type === 'barline') {
      parts.push('||');
    }
  }
  return parts.join(' ');
}
for (let i = 0; i < doc.measures.length; i++) {
  const m = doc.measures[i];
  const lines = [];
  m.parts.forEach((p, pi) => p.voices.forEach((v, vi) => {
    lines.push(`  p${pi}v${vi} s${v.staff}: ` + walk(v.events));
  }));
  console.log(`=== m${i + 1} ${m.key ? m.key.pitch + (m.key.accidental || '') + m.key.mode : ''}`);
  console.log(lines.join('\n'));
}

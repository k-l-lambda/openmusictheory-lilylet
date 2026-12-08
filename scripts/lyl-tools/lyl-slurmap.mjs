// Reproduce meiEncoder's slur pairing from the parsed document and map every
// slur mark back to the exact '(' / ')' character in the source text.
//
// Encoder rules replicated (meiEncoder.ts):
//   * state is per (staff, layer) and CARRIES across measures;
//   * an end pairs with the most recently opened slur -- LIFO;
//   * a single event's ends are processed BEFORE its starts;
//   * a whole tuplet aggregates its marks and processes all ends, then all starts;
//   * a close with an empty stack is ignored.
import fs from 'node:fs';
import {parseCode} from '@k-l-lambda/lilylet';

export function slurArcs(src) {
  const raw = src.split('\n');
  const doc = parseCode(src);

  const blocks = [];
  for (let i = 0; i < raw.length; i++) {
    if (raw[i].trim() === '') continue;
    let j = i;
    while (j < raw.length && raw[j].trim() !== '') j++;
    let num = null;
    for (let k = j - 1; k >= i; k--) {
      const m = raw[k].match(/%\s*(\d+)\s*$/);
      if (m) { num = Number(m[1]); break; }
    }
    blocks.push({ start: i, end: j - 1, num });
    i = j - 1;
  }
  const blockOf = new Map(blocks.map(b => [b.num, b]));

  const lineParens = new Map();
  raw.forEach((l, li) => {
    if (!l.includes('\\staff')) return;
    const out = [];
    for (let c = 0; c < l.length; c++) if (l[c] === '(' || l[c] === ')') out.push({ ch: l[c], col: c });
    lineParens.set(li, out);
  });

  const stacks = new Map();
  const arcs = [];
  const unclosed = [];
  const ops = [];

  const collect = (evs, out) => {
    for (const e of evs) {
      for (const mk of e.marks ?? []) if (mk.markType === 'slur') out.push(mk);
      if (e.events) collect(e.events, out);
    }
  };

  doc.measures.forEach((meas, mi) => {
    const num = mi + 1;
    const blk = blockOf.get(num);
    if (!blk) return;
    const staffLines = new Map();
    const seen = new Map();
    for (let li = blk.start; li <= blk.end; li++) {
      const l = raw[li];
      if (!l.includes('\\staff')) continue;
      const st = Number(l.match(/\\staff\s+"?(\d+)"?/)[1]);
      const layer = seen.get(st) ?? 0; seen.set(st, layer + 1);
      if (!staffLines.has(st)) staffLines.set(st, []);
      staffLines.get(st).push({ li, layer });
    }

    const counters = new Map();
    for (const part of meas.parts) for (const voice of part.voices) {
      const staff = voice.staff ?? 1;
      const list = staffLines.get(staff);
      if (!list) continue;
      const idx = counters.get(staff) ?? 0; counters.set(staff, idx + 1);
      const ent = list[idx];
      if (!ent) continue;
      const parens = lineParens.get(ent.li) ?? [];
      const key = `${staff}-${ent.layer + 1}`;
      if (!stacks.has(key)) stacks.set(key, []);
      const stack = stacks.get(key);

      // assign a source paren to every slur mark, in document order
      const flat = [];
      collect(voice.events, flat);
      let p = 0;
      const pos = new Map();
      for (const mk of flat) pos.set(mk, parens[p++]);

      const pop = (mk, open) => {
        const pt = pos.get(mk);
        arcs.push({ s: open.measure, e: num, staff, layer: ent.layer + 1,
                    openLine: open.line, openCol: open.col,
                    closeLine: ent.li, closeCol: pt ? pt.col : null });
      };
      const endOp = mk => {
        const pt = pos.get(mk);
        ops.push({ key, kind: 'c', measure: num, line: ent.li, col: pt ? pt.col : null });
        if (stack.length) pop(mk, stack.pop());
      };
      const startOp = mk => {
        const pt = pos.get(mk);
        if (!pt || pt.ch !== '(') return;      // defensive: paren text is the truth
        ops.push({ key, kind: 'o', measure: num, line: ent.li, col: pt.col });
        stack.push({ measure: num, line: ent.li, col: pt.col });
      };

      const processEvent = e => {
        if (e.type === 'tuplet' || e.type === 'times') {
          const inner = [];
          collect(e.events ?? [], inner);
          for (const mk of inner) if (!mk.start) endOp(mk);
          for (const mk of inner) if (mk.start) startOp(mk);
          return;
        }
        const own = (e.marks ?? []).filter(mk => mk.markType === 'slur');
        for (const mk of own) if (!mk.start) endOp(mk);
        for (const mk of own) if (mk.start) startOp(mk);
      };
      voice.events.forEach(processEvent);
    }
  });
  for (const [key, st] of stacks) for (const o of st) unclosed.push({ key, ...o });
  return { arcs, unclosed, ops, raw };
}

if (process.argv[2]) {
  const { arcs, unclosed, ops } = slurArcs(fs.readFileSync(process.argv[2], 'utf8'));
  console.log(JSON.stringify({ arcs, unclosed, ops }));
}

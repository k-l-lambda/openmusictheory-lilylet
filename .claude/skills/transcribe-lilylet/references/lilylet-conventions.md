# Lilylet conventions collected during the reference transcription

Reference piece: 166 measures, 25 parts, parsed with 0 warnings by Lilylet 0.1.104. The local
reference file path and tool paths are in `SKILL.local.md`.

## File shape

```
[staves "piccolo,flute,oboe,...,contrabass"]
[instrument-piccolo "Piccolo" "Picc."]
...
<blank line between measures>
\key bf \major \time 3/4 \tempo 4=80 R2. \\\
R2. \\\
...
R2. | %5
```

- One **physical line per part per measure**, in `[staves]` order.
- Lines inside a measure are separated by the literal triple backslash `\\\` at end of line;
  the last line ends with the barline plus a `%N` comment.
- A measure block is separated from the next by a blank line. Edit by block, never by global
  search-and-replace of a pitch string.
- **Part order shifts on some page pairs.** In the reference score, pp. 29–65 break the system one
  staff earlier, so line index ≠ instrument label there. Use the printed label in a crop, or the
  merged model's `staff` field for that bar, before editing a line by index.

## Relative pitch

- Every line resets its pitch reference to middle C. The first pitch is read relative to C4;
  each following pitch is placed within a fourth of the previous one.
- `'` shifts one octave up from that nearest placement, `,` one octave down. Thus at the start of
  a line `d'` = D5 and `bf'` = B♭4; `a,` resolves to A2, and `d` after it to D3, `f` to F3.
  Confirm every interpretation with `pitchToMidi` rather than by eye.
- Consequence: **inserting a note at the beginning of a line changes the octave interpretation of
  every later note on the line.** If you must insert, either recompute the remaining octave marks
  or serialize the edited document with `serializeLilyletDoc` instead of hand-editing.
- Chord pitches inside `<...>` are relative as well; treat them as a mini-chain.

## Ties across barlines

The end of one line carries `~`, and the next measure's line starts with the same pitch:

```
%24  ... a''2 bf4~ \\\
%25  ... bf''4 a8([ g] fs[ ef] \\\
```

This is already how the reference `.lyl` encodes m24→m25 and m57→m58. When the merged model lacks
the tie (its note `end` stops exactly at the barline), fix `end`, not the `.lyl`.

## Voices on one staff

Two simultaneous voices on a single staff are separated by `\\` inside the line:

```
\clef "bass" \stemUp a8\rest a,( d[ f] <a d fs>4((() \\ \stemDown d,,2. \\\
```

Use `\stemUp`/`\stemDown` to keep the layers legible; the pedal/sustained voice goes second here
so it reads as the lower layer.

## Clefs and percussion staves

- `\clef "treble"`, `\clef "bass"`, `\clef "percussion"`.
- Single-line percussion staff: `\clef "percussion" \staffLineCount #1`, written once at the first
  measure of that part:
  `\clef "percussion" \staffLineCount #1 R2. \\\`
- `\staffLineCount` requires **Lilylet ≥ 0.1.104**. Version 0.1.99 rejects it; parse-verify with
  a Lilylet checkout of at least 0.1.104 (local path in `SKILL.local.md`).
- `\key` must be followed by a pitch and a mode (`\key bf \major`). A bare `\major` left behind by
  a partial edit is a parse error and will fail the whole file.
- Key signatures reappear on every measure line because they are emitted per part. On percussion
  staves they are musically meaningless; prune them only after confirming the part's row in that
  page pair.

## Common edit recipes

**Extend a tie (merged model):** set the note's `end` to the end of the tied continuation
(`start` stays in the earlier bar). Do not add a second note unless the model compares by
per-bar onset.

**Remove a spurious note (both files):**

- merged: filter the note on `(name, start, pitch)`;
- `.lyl`: replace that part's line with `R2.` when the whole measure is empty, or delete the token
  and rebalance durations when other notes remain.

**Move a figure to the other piano staff (`.lyl` only):** set the old line to `R2.`, then write
`\clef "bass"` (or `"treble"`) plus the figure on the target line. If a sustained note already
occupies that staff, join them with `\\` as above. Check sounding pitches with `pitchToMidi` after
the move — the clef changes display, not pitch.

**Rebuild a chord from the page:** write `<a d fs>` style tokens (relative chain), one note per
printed notehead. Prefer the printed accidentals over the audio's pitch estimate.

## Verification snippet

```sh
node -e "const L=require('<lilylet>/lib/index.js');const fs=require('fs');
const d=L.parseCode(fs.readFileSync(process.argv[1],'utf8'));
console.log('measures',d.measures.length,'warnings',(L.getParseWarnings(d)||[]).length);
const m=d.measures[24]; // measure 25 (0-based)
for(const [j,p] of m.parts.entries()){ const ev=p.voices.flatMap(v=>v.events).filter(e=>e.type==='note');
 if(ev.length) console.log(j,ev.map(e=>e.pitches.map(q=>L.pitchToMidi(q)))); }" <file>.lyl
```

Compare the dumped MIDI pitches and the accumulated durations against the intended correction;
a clean parse alone is not enough.

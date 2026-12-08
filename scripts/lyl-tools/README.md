# lyl-tools

Generic Node.js helpers for inspecting and converting Lilylet (`.lyl`) files.
All scripts import `@k-l-lambda/lilylet` from the project's `node_modules`.
Run from the repo root with `node scripts/lyl-tools/<name>.mjs`.

| Script | Usage | Output |
|--------|-------|--------|
| `lyl2json.mjs` | `node lyl2json.mjs <file.lyl> <out.json>` | JSON array of measures → notes with `{staff, voice, t, d, ps:[{midi,letter,acc,octave}], grace}`. Octave base: lilylet `octave 0` → scientific octave 4 (middle C). |
| `lyl2midi.mjs` | `node lyl2midi.mjs <file.lyl> <out.mid>` | MIDI file via Verovio `renderToMIDI()` at 120 BPM. |
| `lyl-render-svg.mjs` | `node lyl-render-svg.mjs <file.lyl> <out.svg>` | Full-page SVG (Verovio, single page, adjustPageHeight). Prints glyph counts for mRest, rest, note, chord. |
| `lyl-digest.mjs` | `node lyl-digest.mjs <file.lyl>` | Human-readable event dump per measure/part/voice: pitch names, durations, articulations, slur parens, ottava, clef, dynamics. |
| `lyl-bars.mjs` | `node lyl-bars.mjs <file.lyl>` | Per-measure register summary: bass and top MIDI, note sequence per staff. |
| `lyl-harm.mjs` | `node lyl-harm.mjs <file.lyl>` | Per-measure half-bar pitch-class sets with bass note, both staves. |
| `lyl-meirefs.mjs` | `node lyl-meirefs.mjs <file.lyl> ...` | MEI slur health: counts dangling `startid`/`endid` refs and `__placeholder__` ids. |
| `lyl-slurmap.mjs` | `node lyl-slurmap.mjs <file.lyl>` | JSON: `{arcs, unclosed, ops}` mapping every slur paren in the source text to its MEI pair. Replicates meiEncoder's LIFO-per-staff-layer pairing logic. Importable as a library (`import {slurArcs}`) or run directly. |

---
name: transcribe-lilylet
description: |
  Cross-check a printed score against an audio transcription and produce annotated Lilylet.
  Workflow: STARRY OMR on the PDF -> merged score model -> Lilylet export, with a dettato
  audio-to-MIDI transcription split onto the same bars, per-bar onset correspondence figures
  used as an error signal, PDF-arbitrated measure review, and targeted fixes applied to both
  the merged model and the .lyl.
  Trigger phrases: score image to lilylet, OMR score + audio correction, 曲谱图像转写,
  音频与曲谱互相矫正, lilylet annotation, 对谱, 谱面标注, OMR 校对, dettato cross-check
---

# Transcribe a score image to Lilylet, corrected by audio

Use this skill when you have a **printed score** (PDF/images) and, ideally, an **audio recording**
of the same piece, and the goal is Lilylet notation that is verified measure by measure. Neither
source is trusted alone:

- the score image supplies the printed truth (pitches, rhythm, ties, clefs, staff assignment);
- the audio supplies independent evidence that notes were actually played, and exposes places
  where the notation pipeline misread the page;
- **the printed page is the arbiter.** When image and audio disagree, the image wins.

Where the image is too small or ambiguous to decide, record `unresolved`. Do not guess, and never
promote an audio-only suspicion into a score error.

## Quick start

All paths below are placeholders; substitute your piece's directory. Keep every helper in the
piece directory (`<piece>/omr/`) so the provenance travels with the output. Local paths,
services and the reference piece are listed in `SKILL.local.md`.

```sh
# 1. OMR the PDF with STARRY (service must be running), then export the merged model
python3 <piece>/omr/bar-map.py                 # audio bar map (needs the dettato MIDI)
python3 <piece>/omr/split-dettato.py           # audio MIDI cut onto score bars
python3 <piece>/omr/onset-viz.py               # per-bar onset correspondence + index.html
python3 <piece>/omr/annotation-prep.py --bars 6,25,58,72,133   # evidence crops + note dumps
python3 <piece>/omr/merge-reviews.py           # fold fork reviews into annotations.json
node    <piece>/omr/merged-to-smf.mjs <piece>/omr/starry-merged.json <piece>/starry.mid
```

Then verify the Lilylet:

```sh
node -e "const L=require('<lilylet>/lib/index.js');const d=L.parseCode(require('fs').readFileSync('<file>.lyl','utf8'));console.log(d.measures.length, (L.getParseWarnings(d)||[]).length)"
```

`<lilylet>` is the Lilylet checkout to use. Local paths, service endpoints, the reference
piece's directory and version pins live in `SKILL.local.md` next to this file.

## The pipeline

| Stage | Input | Output | Tool |
|---|---|---|---|
| OMR | score PDF | STARRY score JSON (`pages[].systems[].staves[].semantics`) | STARRY service + annotation skills |
| Merge | score JSON | `omr/starry-merged.json` (166 bars, `tracks[]` of `{start,end,pitch,name,staff,measure}`) | layout merge scripts |
| Export | merged model | `source/lilylet/<piece>.lyl` | Lilylet exporter |
| Audio | mp3/wav | dettato multi-instrument MIDI | dettato model |
| Bar map | dettato MIDI + score tempo marks | `omr/bar-map.json` | `omr/bar-map.py` |
| Bar split | dettato MIDI + bar map | `omr/dettato-bars.json`, `-dettato-bars.mid` | `omr/split-dettato.py` |
| Correspondence | merged + bar-split audio | `omr/onset-viz/bar-NNN.png`, `summary.json`, `index.html` | `omr/onset-viz.py` |
| Evidence | both + PDF | `omr/annotation/crops/`, `notes/` | `omr/annotation-prep.py` |
| Adjudication | evidence | `omr/annotation/annotations.json`, `report.md` | manual + forks |
| Fix | annotations | edited merged JSON and `.lyl` | manual / scripts |

### Establish the bar map first

Never compare before the audio's bar boundaries are pinned. `omr/bar-map.py` runs a chain
dynamic program over candidate boundaries:

- unary cost from onset strength (bass notes weighted), plus a quadratic pull toward the nominal
  position inferred from the score's tempo marks;
- pairwise cost from duration deviation against the expected bar (weight 6.0) and a hard
  shortness penalty (`MIN_BAR = 0.30` s).

Each bar in `omr/bar-map.json` records `start`, `end`, `scoreStart`, `scoreEnd`, `scoreBpm`,
`audioBpm`, `ratio`, `onset`, `chromaSim`, `flags` (`too-short`, `tail-fermata`,
`tempo-mismatch`, `no-attack`), and `confidence` (`high`/`medium`/`low`). Read those fields before
believing any correspondence result.

### Split the audio onto score bars

`omr/split-dettato.py` assigns each audio note to the bar containing its onset, cuts notes at bar
lines (recording `split: true`), normalises each bar to the score grid (1440 ticks for 3/4 at
PPQ 480), and writes one tempo event per bar so playback matches the recording. The reference
matcher keeps channel 9 percussion visible but excludes it from pitched matching. Check printed
percussion staves separately. A `split: true` fragment at tick 0 may be a continuation, not an
attack: inspect the preceding bar before adding a note.

## Correspondence is an error signal, not a verdict

`omr/onset-viz.py` draws one figure per bar in the style of deep-starry's
`tests/midi/align_match_viz.py`: score lane (`#2f5f9f`) above, audio lane (`#a5432f`) below, a
shared pitch range, links whose colour/width/alpha encode onset offset. Marker semantics:

| Marker | Meaning |
|---|---|
| filled blue dot | score onset claimed by an audio note |
| hollow blue dot | score onset nothing claimed |
| green triangle | audio note within half the tolerance |
| hollow red triangle | matched, but past half the tolerance (dashed link) |
| filled red triangle | no same-pitch score onset within 2x tolerance |
| grey cross | percussion (channel 9) note |

Both lanes use the **real** 0–1440 tick axis rather than per-lane normalisation, so link tilt is
the true timing error. Read the totals (`summary.json`) as *recall of audio notes on score onsets*,
not as a transcription score: the score has far more onsets than the recording's instrumentation.

**Calibration matters.** In the reference piece, matched offsets had median 9 ticks, p90 = 100,
97% within 180. A bar-boundary error of one beat would appear as a cluster at ~480 ticks, one bar
as ~1440. When you see such a cluster, suspect the bar map before the notation. `ratio` outside
0.75–1.3 (`tempo-mismatch`) or a tail `fermata` can produce 200–230 tick offsets. Classify those
as `tempo-artifact` only after checking the print. Good recall can hide a missing octave doubling,
a wrong instrument on the right pitch, or an entire high-register line absent from both inputs.

## Adjudicate against the page

1. Build evidence with `omr/annotation-prep.py --bars ...`: it crops the measure from the odd page
   (upper staves) and the even page (lower staves) of the same system, plus a `-focus` sheet of the
   note-bearing staves, and writes `notes/bar-NNN.txt` listing score notes vs dettato notes with
   ticks, pitches, velocities and channel-9 flags.
2. Read the crop. Zoom (2–4x, split the system into horizontal strips) when needed, and crop a
   single staff with its printed label when octave/clef questions arise.
3. Assign one verdict per bar, using exactly these values:

| Verdict | Meaning |
|---|---|
| `score-error` + `kind: regulation` | tick / voice / duration / staff assignment is wrong (ties, spurious notes, wrong staff) |
| `score-error` + `kind: semantic` | a printed symbol was filtered out and needs `sidWhiteList` recovery |
| `audio-difference` | score matches the page; dettato added/dropped/shifted notes |
| `tempo-artifact` | correspondence fails because the bar map compresses a tempo change |
| `timing-only` | only onset offsets; content matches |
| `unresolved` | the image cannot decide; say what you saw and what you could not |

4. Use starry's own skills for the two error kinds:
   `regulation-annotation` and `semantic-annotation` (see `SKILL.local.md` for their location).
   They define the correction workflow; this skill only decides *which* bars need them.

### Find omissions before trusting the focus crops

A crop selected from OMR notes cannot show a staff OMR missed. Start with the **uncropped
system**, including labels, keys, clefs and the next downbeat. Check printed measure numbers
against `measures[].pages`; the odd/even split above is specific to the reference edition.

- Build an **attendance matrix** (bar × physical staff). Record `omitted`, `rest`, `attack`,
  `continuation` or `unclear` from the page, then compare with merged events and parsed Lilylet.
  Count attacks **and** noteheads: a dyad reduced to its lower note keeps the same onset count.
  Treat a note spanning the barline as sounding even if the merged bar has no new onset.
- Map labels to staff rows afresh at each system. Hidden staves, single-line percussion and page
  breaks inside a section shift the rows. Keep printed row, merged track, `staff`, Lilylet part
  and voice distinct; cross-check `name` and `staff` on individual events, not just the track index.
- A run of mismatches on adjacent rows suggests a shifted block. A duplicate figure, an overfull
  voice or a lone note on an otherwise resting staff suggests bleed. Compare both neighbours at
  the same ticks. Move a misplaced figure or remove the duplicate **only** where the print agrees;
  real octave doublings are common. Restore a full rest where printed, not a spacer to hide overflow.

### Read vector scores by staff position

For vector PDFs, use `page.get_text('words')` for labels and `page.get_drawings()` for symbols
when the music is drawn as paths. Calibrate against a zoomed crop of known notes before a sweep:

1. Find parallel, equally spaced staff lines over the **local system width**, including short
   final systems. Match barline endpoints to staff boundaries; stems can have the same length.
   Check the number of measures, allowing for double barlines and barlines spanning a group.
2. Identify filled and hollow noteheads by path shape and size relative to line spacing. Expand
   beyond the staff to include ledger lines, especially above piccolo. Check stems and beams for
   staff ownership and displaced seconds; a fixed-height band can steal a neighbouring staff's notes.
3. With y increasing downwards, `round((middleY - headY) / (lineSpacing / 2))` gives diatonic
   steps from the middle line (treble B4, alto C4, bass D3). Re-anchor at clef changes. Apply the
   printed key, then local accidentals by pitch **and octave**, including naturals and accidentals
   staggered to the left of chords. Inspect ambiguous glyphs rather than assuming fixed path IDs.
4. Compare absolute pitches with the parsed part, not just its contour. A wrong clef reading is
   not a constant semitone shift. Changing `\clef` alone changes display, not sounding pitches.
   Re-spell the affected notes, checking for stretches already correct. Validate neighbouring
   staves as controls; do not copy their pitches into missing lines without printed evidence.

### Parallel review

When many bars are suspect, split them into sets of ~5 and give one fork per set. Each fork reads
the crops and writes `omr/annotation/reviews/set-<x>.json`:

```json
{"reviewer": "fork-a", "bars": [{"bar": 58, "verdict": "score-error", "kind": "regulation",
  "confidence": "medium", "detail": "...", "evidence": "crops/review-58-tie.png"}]}
```

Forks must not edit the score, the Lilylet, or each other's files. `omr/merge-reviews.py` applies
every review into `annotations.json`; re-read any `score-error` yourself before acting on it.

## Apply fixes to both representations

Compare the current `.lyl`, the merged model and the page **independently**. A merged note may be
missing, truncated or on the wrong track even when the notation is right, and vice versa. Preserve
manual edits in the working score; do not regenerate it wholesale from a stale intermediate file.

- **Merged model:** edit notes in `omr/starry-merged.json` (`start`, `end`, `pitch`, `name`,
  `staff`, `measure`). Extend a tie by moving `end` past the barline; add a missing chord by
  appending notes at the same `start`; delete spurious notes by filtering on part/start/pitch.
  Then regenerate the MIDI: `node omr/merged-to-smf.mjs omr/starry-merged.json <piece>-starry.mid`.
- **Lilylet:** locate the measure by its closing `| %N`, not by blank lines or a fixed line
  count. Use parsed parts and voices. If patching text, ignore trailing `%` comments when
  matching separators and preserve comments, tempo marks, clefs and barlines.
- **Never** leave the two out of sync without recording why in `annotations.json` (`applied`
  per bar, with what was done to each representation).

### Ties, slurs and omitted accidentals

- Audit every `~`, runs of `((` or `))`, and repeated chords across barlines. Multiple arcs may
  be one tie per chord tone. Check **both ends** in the print, including the next system. A
  repeated pitch alone is not proof of a tie; a phrase slur may coexist with ties.
- For each tied tone find the event at the exact end tick in the same part, staff and voice.
  Compare resolved letter, octave, alteration and MIDI, not raw tokens or a tie-aware playback
  dump. A rest, gap or changed chord member warrants review. For a full tied chord use one `~`;
  if only some tones continue, separate the sustained voice from the changing notes.
- Spell accidentals explicitly on **every** continuation, even if the page omits them by
  convention. The reference piano m5→6 carries D2 and A3/D4/F♯4: the chord is `<a d fs>4~`
  into `<a d fs>2.`, not `<a d f>`. In the merged model extend the original notes through m6;
  do not create fresh attacks. For a chain, keep `~` on each intermediate Lilylet event.
- If the notation already matches, edit only the model: the reference oboe B♭5 (`bf`) from
  m24 into m25 needed its merged `end` extended from 34560 to 35040, keeping `start = 34080`.

### Recover rhythm before filling gaps

Count printed rests, stems, flags, beams, dots and tuplet brackets **per voice**. Tiny spacer
chains, isolated tuplets, odd ratios or a note lasting dozens of bars are review flags, not
proof of the intended rhythm. Rebuild the beat grid from the print; do not scale all notes to
fill a bar. At PPQ 480 an eighth-note `\tuplet 3/2` takes 160 ticks per note. The reference
m84 starts with an eighth and an eighth rest, then two triplets (attacks at 0, 480, 640, 800,
960, 1120, 1280). In m159 three triplets fill the bar; a simultaneous quarter-note arrival
belongs to a separate voice, not the first triplet. Check the landing note in the next bar.

## Verification

1. Parse with a Lilylet version that supports the syntax you used. `\staffLineCount` requires
   **≥ 0.1.104**; a checkout pinned to an older version (such as 0.1.99) rejects it. Require the
   expected measure count and **zero** parse warnings.
2. `measureOnsets(doc)` returns **1-based** `m.index`; `doc.measures[m.index - 1]` is the
   corresponding parsed measure. Map flattened voice indices back to parts **in each measure**.
   Compare `(staff, voice, onset, duration, pitches)` against the page, including all chord tones.
   Check voice totals separately, counting rests and spacers, applying dots and nested tuplet
   factors, and allowing for pickups. Check both underfill and overflow.
3. Encode MEI and inspect staff counts, group labels, clefs, layers and tuplet contents. Check
   ties against parsed events too: some encoder versions repeat terminal `tie="t"` attributes
   after a tie has ended. Compare untouched parts before and after, by physical staff if regrouped.
4. Regenerate the MIDI and re-run `onset-viz.py` for the edited bars with the same map and
   tolerance. Report before/after counts, not just gains. A correct tie can reduce attack recall;
   high ledger notes can be inaudible to dettato. Explain discrepancies rather than editing to fit.
5. Update `annotation/report.md` with what changed in which representation, and keep the crop and
   note evidence alongside. If rechecking a subset, use a separate output directory so a partial
   `summary.json` does not replace the whole-score report.

## Lilylet conventions that bite here

- `[staves]` lists physical staves, **not necessarily parts**. `\\\` separates parts; `\\`
  separates simultaneous voices within a part, including voices on different staves. For a grand
  staff, group the staff IDs and give the group one instrument label. Use local `\staff "1"` and
  `\staff "2"` on every voice, even in resting measures. Repeat `\staff "2"` for a second lower
  voice. The reference's 25 staves form 22 parts after grouping piano, harp and accordion.

  ```text
  [staves "{piano1-piano2},flute"]
  [instrument-piano1-piano2 "Piano" "Pno."]
  [instrument-flute "Flute" "Flt."]

  \staff "1" \time 3/4 \clef "treble" c'2. \\
  \staff "2" \clef "bass" R2. \\\ % Piano
  R2. | %1
  ```

  When annotating sounding parts, put one `% Instrument` after the part separator if **any**
  voice contains notes, including inside tuplets. Keep the final `| %N` intact.
- **Relative pitch restarts at middle C on a new line.** Pitched rests (`bf'4\rest`) also
  move the reference. Chord members resolve successively, but the next event is relative to
  the chord's **first** pitch. After editing rests, splitting lines or moving a voice, verify
  every following pitch with `pitchToMidi`, not just the first one.
- Percussion staves use `\clef "percussion"` and `\staffLineCount #1` when printed as a single
  line. Follow the project's unpitched token convention (e.g. `c` for snare/cymbal), not a GM
  drum number. If the page shows only a full rest, remove the phantom attack from both outputs
  (e.g. reference m133 snare: `R2.`). `\key` requires a pitch and mode, e.g. `\key bf \major`.

See `references/evidence-tools.md` for the script interfaces. `references/lilylet-conventions.md`
records the earlier flat export; use the grouping and tie rules above for corrected scores.

## Do not

- Do not treat a renderable `.lyl` or a successful MIDI export as proof of fidelity.
- Do not let dettato overrule the printed page, and do not invent a correction from audio alone.
- Do not silently change a bar map to make correspondence look better; record the change and the
  revised flags in `bar-map.json`.
- Do not edit `annotations.json`, the merged model and the `.lyl` in one pass without verifying
  which of the three was actually wrong.
- Do not claim a fix from onset counts alone. Require a clean parse and a pitch/tick dump matching
  the page. Record any missing audio, remaining disagreement or skipped verification explicitly.

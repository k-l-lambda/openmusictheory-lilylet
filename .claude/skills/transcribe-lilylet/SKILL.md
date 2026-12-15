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
PPQ 480), and writes one tempo event per bar so playback matches the recording. Channel 9 notes
are kept but are percussion: the score has no drum staff, so they never participate in matching.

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
0.75–1.3 (`tempo-mismatch`) or a tail `fermata` routinely produces 200–230 tick offsets with no
score error — classify those `tempo-artifact` and move on.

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

The merged model and the exported `.lyl` can disagree. Check which one is wrong before editing —
in the reference piece, several apparent score errors (a missing m6 chord, m25/m58 ties, an m72
second chord, and a 24-semitone trumpet register error across m140–m147) existed only in the
merged model, while the `.lyl` was already correct.

- **Merged model:** edit notes in `omr/starry-merged.json` (`start`, `end`, `pitch`, `name`,
  `staff`, `measure`). Extend a tie by moving `end` past the barline; add a missing chord by
  appending notes at the same `start`; delete spurious notes by filtering on part/start/pitch.
  Then regenerate the MIDI: `node omr/merged-to-smf.mjs omr/starry-merged.json <piece>-starry.mid`.
- **Lilylet:** edit the measure block (blocks are separated by a blank line and end with `| %N`).
  Keep one line per part, `\\\` between parts.
- **Never** leave the two out of sync without recording why in `annotations.json` (`applied`
  per bar, with what was done to each representation).

### Worked examples

**Tie lost at a barline (m25).** PDF shows the A#5 tied from the end of m24 into m25's downbeat.
Merged model had `start 34080, end 34560` (stopping at the barline). Fix: `end = 35040`. Lilylet
already had `... bf4~` at the end of m24 and the same pitch at the start of m25, so only the
merged model changed. Same pattern at m58 for flute 77/89, oboe 77, clarinet 65.

**Spurious percussion note (m133).** Merged model assigned a whole-bar C5 to Snare Drum; the PDF
shows a whole-bar rest. Fix: delete that note from the merged model **and** replace
`\tuplet 4/3 { c'1 }` with `R2.` on the snare line in the `.lyl` — the one case where both
representations were wrong.

**Missing chord (m6).** Merged model had only F4 + D2; PDF (and dettato) show a D-major chord
A3/D4/F4 with the bass. Fix: replace m6's piano notes with `(0, 38)`, `(0, 57)`, `(0, 62)`,
`(0, 65)` spanning the bar, all F natural — the supposed missing sharp was not in the print.

## Verification

1. Parse with a Lilylet version that supports the syntax you used. `\staffLineCount` requires
   **≥ 0.1.104**; a checkout pinned to an older version (such as 0.1.99) rejects it. Require the
   expected measure count and **zero** parse warnings.
2. Dump the edited bars' pitches and ticks from the parsed document and compare to the intended
   correction (`pitchToMidi` per event; compute tick offsets from durations).
3. Regenerate the MIDI and re-run `onset-viz.py` for the edited bars; the correspondence should
   improve, and any remaining offset should be explainable as timing or audio difference.
4. Update `annotation/report.md` with what changed in which representation, and keep the crop and
   note evidence alongside.

## Lilylet conventions that bite here

- Part order follows the `[staves "..."]` list. One physical line per part per measure; `\\\`
  separates parts, `\\` separates voices on one staff.
- **Relative pitch restarts at middle C on every line.** Inserting or removing a note at the start
  of a line shifts every later pitch on that line — recompute octave marks, don't paste.
- Ties across barlines use `~` at the line end plus the same pitch at the start of the next line.
- Percussion staves use `\clef "percussion"` and `\staffLineCount #1` (single line). `\key` must
  still be followed by a mode token; a bare `\major` is a parse error.
- Page-pair staff order shifts in some sections (pp. 29–65 in the reference score), so a fixed
  line index does not identify an instrument there. Derive the row from the score JSON's `staff`
  field, or crop with the printed label visible.

See `references/evidence-tools.md` for each script's interface and
`references/lilylet-conventions.md` for the notation details collected during the reference
transcription.

## Do not

- Do not treat a renderable `.lyl` or a successful MIDI export as proof of fidelity.
- Do not let dettato overrule the printed page, and do not invent a correction from audio alone.
- Do not silently change a bar map to make correspondence look better; record the change and the
  revised flags in `bar-map.json`.
- Do not edit `annotations.json`, the merged model and the `.lyl` in one pass without verifying
  which of the three was actually wrong.
- Do not claim a bar is fixed until the parse, the pitch dump, and the regenerated correspondence
  agree.

# Evidence tools for the image + audio cross-check

Every helper lives in the piece directory (`<piece>/omr/`). Paths are arguments; no helper
assumes the piece name. Python needs `numpy` and `matplotlib`; Node helpers use only the standard
library. The local reference piece directory is recorded in `SKILL.local.md`.

## Inventory

| Script | Run | Reads | Writes |
|---|---|---|---|
| `bar-map.py` | `python3 omr/bar-map.py` | dettato MIDI (`.mid`), tempo map, merged model | `omr/bar-map.json` |
| `split-dettato.py` | `python3 omr/split-dettato.py` | dettato MIDI, `bar-map.json` | `omr/dettato-bars.json`, `*-dettato-bars.mid` |
| `onset-viz.py` | `python3 omr/onset-viz.py [--bars 6,25] [--tol 120]` | `starry-merged.json`, `dettato-bars.json`, `bar-map.json` | `omr/onset-viz/bar-NNN.png`, `summary.json`, `index.html` |
| `annotation-prep.py` | `python3 omr/annotation-prep.py --bars 6,25,58` | merged model, dettato bars, `bar-map.json`, STARRY page JSON + page images | `omr/annotation/crops/bar-NNN.png`, `-focus.png`, `notes/bar-NNN.txt` |
| `merge-reviews.py` | `python3 omr/merge-reviews.py` | `omr/annotation/reviews/set-*.json` | updates `omr/annotation/annotations.json` |
| `merged-to-smf.mjs` | `node omr/merged-to-smf.mjs merged.json out.mid` | merged model | 22-part SMF + conductor track |
| `align.py` | `python3 omr/align.py` | merged model + dettato audio | chroma/DTW and global match metrics |

`annotation-prep.py --full` defaults to the raw STARRY score cache (local path and STARRY
endpoint in `SKILL.local.md`); page images are fetched on demand into `omr/annotation/pages/`.

## bar-map.json

```json
{"source": "...", "ppq": 480, "barTicks": 1440,
 "bars": [{"bar": 6, "start": 9.5, "end": 11.04, "scoreStart": 8.98, "scoreEnd": 10.817,
           "scoreBpm": 98, "audioBpm": 116.9, "ratio": 1.193, "onset": 0.0,
           "flags": ["no-attack"], "confidence": "medium", "chromaSim": 0.171}]}
```

- `start`/`end` are audio seconds; `scoreStart`/`scoreEnd` the score's seconds for the same bar.
- `ratio` = audio bar duration / score bar duration. Outside 0.75–1.3 the correspondence will fail
  for tempo reasons, not notation reasons.
- Flags are produced, not editorial: `tail-fermata` (last bars, ratio < 0.85), `no-attack`
  (onset strength below threshold), `too-short`, `tempo-mismatch`.

## dettato-bars.json

```json
{"source": "...", "ppq": 480, "barTicks": 1440,
 "bars": [{"bar": 1, "start": 0.0, "end": 1.61, "count": 12,
           "notes": [{"pitch": 70, "track": 2, "channel": 1, "program": 0, "velocity": 111,
                      "onset": 0.055, "duration": 0.257, "tick": 49, "ticks": 230,
                      "split": false}]}]}
```

`tick` is bar-relative after normalisation to `barTicks`; `split: true` marks a note cut at a bar
line. `channel == 9` means percussion.

## merged model

```json
{"ppq": 480, "measures": [{"index": 1, "tick": 0, "duration": 1440, ...}],
 "tracks": [[{"start": 108000, "end": 108480, "pitch": 84, "name": "Piccolo",
              "staff": 0, "measure": 76}, ...], ...],
 "tempoMarks": [...]}
```

`start`/`end` are absolute ticks in a uniform 1440-tick bar (`start // 1440 + 1` is the bar).
`staff` is the global staff index in the score's instrument order; it is not necessarily the
Lilylet line index on every page pair.

## onset-viz summary

```json
{"tolerance": 120.0, "threshold": 0.5,
 "total": {"score": 5825, "audio": 3740, "matched": 2226, "high": 367, "miss": 1147},
 "bars": [{"bar": 84, "score": 71, "audio": 54, "aligned": 10, "offset": 21,
           "unmatched": 23, "percussion": 0, "scoreUnused": 40,
           "confidence": "high", "flags": [], "ratio": 0.98, "chromaSim": 0.98,
           "onsetRate": 0.574}]}
```

Bars are sorted worst-first by `(offset + unmatched) / audio`. `index.html` is the browsable grid.

## Reading the figures

- Links nearly vertical = timing agrees; slope = how many ticks the audio is early/late.
- A whole bar shifted by ≈480 ticks suggests a one-beat bar-map error; ≈1440 suggests one bar.
- Many red triangles with the same pitch classes but an octave apart = register/part-mapping
  problem, not missing notes.
- Hollow blue (score notes no audio claims) is expected for instruments absent from the recording;
  it is not evidence of a score error.

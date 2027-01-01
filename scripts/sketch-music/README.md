# Music sketch tools (sender only)

`/sketch-music "path/to/score.lyl" [max-tokens]` writes an anonymous `sketch.txt` under the ignored `experiments/` directory. The optional positive integer is a **total** budget, default `4 × written measures`. Give only the sketch to `/decode-music` in a fresh session. Neither the validator nor its vocabulary is a decoding aid.

## One-time setup from the repository root

Use Node 22 and Python with `venv` (tested on Python 3.8). Install the repository's Node dependencies if missing, then prepare the tokenizer and whitelist:

```sh
npm ci --ignore-scripts
D=scripts/sketch-music
python3 -m venv "$D/venv.local"
PY="$D/venv.local/bin/python"
"$PY" -m pip install -r "$D/requirements.txt"
"$PY" "$D/prepare.py" --download
```

Instead of `--download`, pass `--model /absolute/path/to/tiktoken.model` to use a local copy of [Qwen/Qwen4-35B-A3B](https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/main/tiktoken.model). Only `--download` fetches model data. The script verifies the model digest before parsing it. It never executes Hugging Face model code. `data.local/` and `venv.local/` are ignored. Normal validation is offline, with no dependency on past experiments. The optional `LILYLET` environment variable selects an absolute path to a trusted built Lilylet module instead of the npm package.

`prepare.py` encodes the raw UTF-8 of each `*.md` under `v2/` and `ai-guide/` separately, including markup and line endings. It keeps token IDs occurring at least 8 times across both directories and adds all single printable ASCII characters (space through `~`). The reference corpus has 340 files, 7,105 frequent IDs and one additional ASCII token (`@`), for 7,106 distinct IDs. `data.local/tokens.tsv` is sorted by frequency descending then original ID ascending. The JSON column preserves whitespace; a `null` label denotes incomplete UTF-8, with exact bytes in the last column.

The model and vocabulary SHA-256 values in `validate.py` pin the experiment. If the Markdown corpus has changed, use `prepare.py --model ... --corpus /path/to/reference-checkout` with the Markdown tree from commit `93622ac`. Do not replace the hashes to force a pass.

## Check a saved sketch

```sh
D=scripts/sketch-music
PY="$D/venv.local/bin/python"
node "$D/measure-count.mjs" "path/to/score.lyl"
"$PY" "$D/validate.py" sketch.txt --score "path/to/score.lyl"
"$PY" "$D/validate.py" sketch.txt --score "path/to/score.lyl" --max-tokens 360
"$PY" "$D/validate.py" sketch.txt --max-tokens 360
"$PY" "$D/test_validate.py"
```

With `--score`, a Lilylet parse error, warning or empty score stops validation. An explicit budget overrides the computed limit but does not skip parsing a supplied score. With only `--max-tokens`, the word check needs no Node installation.

The validator uses the full Qwen4 pre-tokenization regex and merge ranks on the entire file as ordinary text, without a chat template or extra special tokens. It checks the resulting IDs, **not** whitespace-delimited words or the result of re-tokenizing with a reduced vocabulary. Whitespace counts, including any final newline. ASCII digits always count separately. Printable ASCII characters are each legal alone; a multi-character merge can still be illegal.

Exit codes: `0` compliant, `1` over budget or out of vocabulary, `2` bad arguments, unreadable/empty input or setup failure. JSON includes the exact byte hash, counts, overrun and the first 20 invalid occurrences with 1-based token position and 0-based byte offset. Passing does not establish musical fidelity. Validate the final saved bytes again after editing.

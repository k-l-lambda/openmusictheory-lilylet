"""Check a complete UTF-8 sketch against the frozen OMT vocabulary and token budget."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import subprocess
import sys

HERE = Path(__file__).resolve().parent
CACHE = HERE / 'data.local'
MODEL_SHA = '0962a705e31bbe4a227efd28017240ad97378a5aeb16ea0fa0b818048dda7315'
VOCAB_SHA = '6538c4ec47e8a53f1f6680859b3b404bd3785c11d61b88353fdbaeb81a8e31a1'
# Qwen/Qwen4-35B-A3B tokenizer_config.json: pretokenize_regex.
PATTERN = (r"(?i:'s|'t|'re|'ve|'m|'ll|'d)"
           r"|[^\r\n\p{L}\p{N}]?[\p{L}\p{M}]+|\p{N}"
           r"| ?[^\s\p{L}\p{M}\p{N}]+[\r\n]*|\s*[\r\n]+|\s+(?!\S)|\s+")


def verify(data, digest, name):
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError(f'{name} does not match the pinned SHA-256: {digest}')


def tokenizer(data):
    verify(data, MODEL_SHA, 'Qwen4 tiktoken.model')
    import tiktoken
    ranks = {base64.b64decode(raw, validate=True): int(rank)
             for raw, rank in (line.split() for line in data.splitlines())}
    return tiktoken.Encoding(name='qwen4', pat_str=PATTERN, mergeable_ranks=ranks,
                             special_tokens={}, explicit_n_vocab=248044)


def load_vocab(data):
    verify(data, VOCAB_SHA, 'OMT vocabulary')
    # Split only on LF; Unicode line separators can be part of a TSV label.
    return {int(row.split(b'\t')[1]) for row in data.split(b'\n')[1:] if row}


def measure_count(score):
    result = subprocess.run(['node', HERE/'measure-count.mjs', score], capture_output=True, text=True)
    if result.returncode:
        raise ValueError(result.stderr.strip() or 'Lilylet could not parse the score')
    return int(result.stdout)


def check(raw, enc, allowed, limit):
    text = raw.decode('utf-8')
    if not text.strip():
        raise ValueError('Empty sketch')
    ids = enc.encode_ordinary(text)
    if enc.decode_bytes(ids) != raw:
        raise ValueError('Tokenizer did not round-trip the original bytes')
    invalid = []
    offset = digits = 0
    for pos, token_id in enumerate(ids, 1):
        token = enc.decode_single_token_bytes(token_id)
        if token_id not in allowed:
            invalid.append(dict(position=pos, byte_offset=offset, id=token_id,
                                text=token.decode('utf-8', 'backslashreplace'), hex=token.hex()))
        if any(48 <= b <= 57 for b in token):
            if len(token) != 1:
                raise ValueError(f'Expected a single digit at token {pos}')
            digits += 1
        offset += len(token)
    return dict(ok=not invalid and len(ids) <= limit, tokens=len(ids), max_tokens=limit,
                over_by=max(0, len(ids)-limit), bytes=len(raw), digits=digits,
                distinct=len(set(ids)), invalid_count=len(invalid), invalid=invalid[:20],
                sha256=hashlib.sha256(raw).hexdigest())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('sketch', type=Path, help='saved sketch, including all instructions and whitespace')
    parser.add_argument('--score', type=Path, help='source Lilylet file (default budget: 4 per written measure)')
    parser.add_argument('--max-tokens', type=int, help='positive total budget, overriding the default')
    args = parser.parse_args()
    if args.max_tokens is None and args.score is None:
        parser.error('pass --score or --max-tokens')
    if args.max_tokens is not None and args.max_tokens <= 0:
        parser.error('--max-tokens must be positive')
    try:
        raw = args.sketch.read_bytes()
        bars = measure_count(args.score) if args.score else None
        limit = args.max_tokens if args.max_tokens is not None else 4*bars
        if not (CACHE/'tiktoken.model').is_file() or not (CACHE/'tokens.tsv').is_file():
            raise ValueError('Missing local tokenizer or vocabulary; see scripts/sketch-music/README.md')
        enc = tokenizer((CACHE/'tiktoken.model').read_bytes())
        allowed = load_vocab((CACHE/'tokens.tsv').read_bytes())
        report = check(raw, enc, allowed, limit)
        if bars is not None:
            report['measures'] = bars
    except (OSError, ValueError, ImportError) as error:
        parser.error(str(error))
    print(json.dumps(report, indent=2))
    return 0 if report['ok'] else 1


if __name__ == '__main__':
    sys.exit(main())

"""Prepare sender-only data. Use --model for offline setup, or explicitly opt into --download."""
import argparse
from collections import Counter
import json
from pathlib import Path
from urllib.request import urlopen

from validate import CACHE, HERE, VOCAB_SHA, tokenizer, verify

URL = 'https://huggingface.co/Qwen/Qwen4-35B-A3B/resolve/main/tiktoken.model'


def build_vocab(enc, root):
    counts = Counter()
    for folder in ('v2', 'ai-guide'):
        for path in sorted((root/folder).rglob('*.md')):
            raw = path.read_bytes()
            ids = enc.encode_ordinary(raw.decode('utf-8'))
            if enc.decode_bytes(ids) != raw:
                raise ValueError(f'Round-trip mismatch: {path}')
            counts.update(ids)
    allowed = {i for i, count in counts.items() if count >= 8}
    allowed.update(enc.encode_single_token(bytes([b])) for b in range(32, 127))
    rows = ['frequency\ttoken_id\ttoken_json\tbytes_hex']
    for i in sorted(allowed, key=lambda i: (-counts[i], i)):
        raw = enc.decode_single_token_bytes(i)
        try:
            text = raw.decode('utf-8')
        except UnicodeDecodeError:
            text = None  # Some BPE tokens contain only part of a character.
        rows.append(f'{counts[i]}\t{i}\t{json.dumps(text, ensure_ascii=False)}\t{raw.hex()}')
    return ('\n'.join(rows)+'\n').encode('utf-8')


def cache(name, data):
    path = CACHE/name
    if path.exists():
        if path.read_bytes() != data:
            raise ValueError(f'Refusing to overwrite different content in {path}')
        return
    with path.open('xb') as f:
        f.write(data)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument('--model', type=Path, help='existing Qwen4-35B-A3B tiktoken.model')
    source.add_argument('--download', action='store_true', help='fetch only the public tokenizer data')
    parser.add_argument('--corpus', type=Path, default=HERE.parents[1],
                        help='root containing the reference v2/ and ai-guide/ directories')
    args = parser.parse_args()
    try:
        if args.download:
            with urlopen(URL, timeout=60) as response:
                data = response.read()
        else:
            data = args.model.read_bytes()
        enc = tokenizer(data)  # Checks the model digest before parsing any ranks.
        vocab = build_vocab(enc, args.corpus)
        verify(vocab, VOCAB_SHA, 'Generated vocabulary; check the Markdown corpus')
        CACHE.mkdir(exist_ok=True)
        cache('tiktoken.model', data)
        cache('tokens.tsv', vocab)
    except (OSError, ValueError, ImportError) as error:
        parser.error(str(error))
    count = len(vocab.splitlines()) - 1
    print(f'Verified Qwen4 and {count} allowed tokens in {CACHE}')


if __name__ == '__main__':
    main()

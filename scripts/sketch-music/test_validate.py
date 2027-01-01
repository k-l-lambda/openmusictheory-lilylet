"""Offline regression tests. Run after prepare.py and npm ci."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from validate import CACHE, HERE, check, load_vocab, tokenizer


class SketchTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.enc = tokenizer((CACHE/'tiktoken.model').read_bytes())
        cls.allowed = load_vocab((CACHE/'tokens.tsv').read_bytes())

    def test_whitelist(self):
        self.assertEqual(len(self.allowed), 7106)
        for b in range(32, 127):
            ids = self.enc.encode_ordinary(chr(b))
            self.assertEqual(len(ids), 1)
            self.assertIn(ids[0], self.allowed)
        with self.assertRaises(ValueError):
            load_vocab(b'wrong table')
        with self.assertRaises(ValueError):
            tokenizer(b'wrong model')

    def test_full_tokenization_not_character_fallback(self):
        # Each letter is legal on its own. The merged token is not.
        report = check(b'1Tokenizer', self.enc, self.allowed, 100)
        self.assertFalse(report['ok'])
        self.assertEqual(report['invalid'][0]['position'], 2)
        self.assertEqual(report['invalid'][0]['byte_offset'], 1)
        self.assertEqual(report['invalid'][0]['text'], 'Tokenizer')

    def test_budget_and_newline(self):
        raw = b'0123456789'*46 + b'1234'
        report = check(raw, self.enc, self.allowed, 464)
        self.assertTrue(report['ok'])
        self.assertEqual(report['digits'], 464)
        more = check(raw+b'\n', self.enc, self.allowed, 464)
        self.assertFalse(more['ok'])
        self.assertEqual(more['over_by'], 1)
        for bad in (b'', b' \n', b'\xff'):
            with self.assertRaises(ValueError):
                check(bad, self.enc, self.allowed, 464)

    def test_cli(self):
        with tempfile.TemporaryDirectory() as work:
            sketch = Path(work)/'a sketch.txt'
            score = Path(work)/'two bars.lyl'
            sketch.write_bytes(b'12345678')
            score.write_text('c1 | d1 |', encoding='utf-8')

            def run(expected, *args):
                p = subprocess.run([sys.executable, HERE/'validate.py', sketch, *args],
                                   cwd=work, capture_output=True, text=True)
                self.assertEqual(p.returncode, expected, p.stdout+p.stderr)
                return json.loads(p.stdout) if p.stdout else None

            default = run(0, '--score', score)
            self.assertEqual((default['measures'], default['max_tokens']), (2, 8))
            self.assertEqual(run(1, '--score', score, '--max-tokens', '7')['over_by'], 1)
            self.assertEqual(run(0, '--max-tokens', '9')['max_tokens'], 9)
            run(2, '--max-tokens', '0')
            run(2)
            score.write_text('% empty', encoding='utf-8')
            run(2, '--score', score, '--max-tokens', '9')
            score.write_text('c4 <g', encoding='utf-8')
            run(2, '--score', score)


if __name__ == '__main__':
    unittest.main()

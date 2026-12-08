import fs from 'node:fs';
import {parseCode, meiEncoder} from '@k-l-lambda/lilylet';
import createVerovioModule from 'verovio/wasm';
import {VerovioToolkit} from 'verovio/esm';

const [lylPath, outPath] = process.argv.slice(2);
const doc = parseCode(fs.readFileSync(lylPath, 'utf8'));
const mei = meiEncoder.encode(doc);
const mod = await createVerovioModule();
const tk = new VerovioToolkit(mod);
tk.setOptions({midiTempo: 120, pageWidth: 2100});
const ok = tk.loadData(mei);
const b64 = tk.renderToMIDI();
const buf = Buffer.from(b64, 'base64');
fs.writeFileSync(outPath, buf);
console.log('loaded', ok, 'mei', mei.length, 'midi bytes', buf.length, '->', outPath);

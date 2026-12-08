import fs from 'node:fs';
import {parseCode, meiEncoder} from '@k-l-lambda/lilylet';
for (const f of process.argv.slice(2)) {
  const mei = meiEncoder.encode(parseCode(fs.readFileSync(f, 'utf8')));
  const ids = new Set([...mei.matchAll(/xml:id="([^"]+)"/g)].map(m => m[1]));
  const refs = [...mei.matchAll(/(?:endid|startid)="([^"]*)"/g)].map(m => m[1]);
  const dangling = refs.filter(r => r && !r.startsWith("__") && !ids.has(r.replace(/^#/, "")));
  const placeholder = refs.filter(r => r.startsWith('__'));
  const slurs = (mei.match(/<slur\b/g) || []).length;
  console.log(`${f.split('/').slice(-2).join('/')}: slurElements=${slurs} refs=${refs.length} dangling=${dangling.length} placeholders=${placeholder.length}`);
  for (const d of new Set(dangling)) console.log('   dangling', d);
  for (const d of new Set(placeholder)) console.log('   placeholder', d);
}

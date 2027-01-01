// Count written measures, not barline characters or playback repetitions.
import {readFileSync} from 'node:fs';

try {
  const path = process.argv[2];
  if (process.argv.length !== 3 || !path) throw new Error('Usage: node measure-count.mjs <score.lyl>');
  const {parseCode, getParseWarnings} = await import(process.env.LILYLET || '@k-l-lambda/lilylet');
  const doc = parseCode(readFileSync(path, 'utf8'));
  const warnings = getParseWarnings();
  if (warnings.length) throw new Error(`Resolve Lilylet warnings first: ${JSON.stringify(warnings)}`);
  if (!doc.measures.length) throw new Error('The score contains no measures');
  console.log(doc.measures.length);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

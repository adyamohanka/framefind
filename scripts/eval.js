// npm run eval                      dev split: use this while tuning
// npm run eval -- --split heldout   the split the app reports
import { resolve } from 'node:path';
import { loadData } from '../src/data/load.js';
import { evaluate } from '../src/core/evaluate.js';
const at = process.argv.indexOf('--split'), split = at > 0 ? process.argv[at + 1] : 'dev';
if (!['dev', 'heldout'].includes(split)) { console.error('Split must be dev or heldout.'); process.exit(1); }
console.log(await evaluate(loadData(resolve(process.env.FRAMEFIND_DATA ?? 'data')), split));

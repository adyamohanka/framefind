// Builds dist/: a static, demo-catalogue-only site that is safe to host publicly.
// It copies three named folders and never looks at data/.
import { cpSync, mkdirSync, rmSync } from 'node:fs';
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');
cpSync('web', 'dist', { recursive: true });
cpSync('src/core', 'dist/src/core', { recursive: true });
rmSync('dist/src/core/evaluate.js');
cpSync('demo', 'dist/demo', { recursive: true });
console.log('Built dist/ with the fictional demo catalogue only.');

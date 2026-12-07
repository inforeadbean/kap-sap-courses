// Copies the student-portal words (English + Hindi) from the website into the app, so both say exactly the same.
// Edit web/src/lib/i18n/dict.ts, then run: node mobile/scripts/sync-dict.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const from = resolve(here, '../../web/src/lib/i18n/dict.ts');
const to = resolve(here, '../src/lib/i18n/dict.ts');

const head = `// GENERATED from web/src/lib/i18n/dict.ts by mobile/scripts/sync-dict.mjs. Do not edit here:
// change the web file and run \`node mobile/scripts/sync-dict.mjs\`.
/* eslint-disable */
`;
writeFileSync(to, head + readFileSync(from, 'utf8'));
console.log(`dict copied to ${to}`);

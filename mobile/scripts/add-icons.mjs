// Adds Ionicons 7 icons to src/components/icon-data.ts (inline SVG strings, no icon font).
// The SVGs come from react-icons/io5 in the website's node_modules (same Ionicons set, MIT).
// Usage: node mobile/scripts/add-icons.mjs key-outline eye-off-outline
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(resolve(here, '../../web/node_modules/react-icons/io5/index.js'), 'utf8');
const target = resolve(here, '../src/components/icon-data.ts');
let data = readFileSync(target, 'utf8');

const pascal = (name) => 'Io' + name.split('-').map((p) => p[0].toUpperCase() + p.slice(1)).join('');
// SVG keeps viewBox in camelCase; the other React props (strokeWidth...) become kebab-case attributes.
const kebab = (attr) => (attr === 'viewBox' ? attr : attr.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()));
const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;');

function toSvg(node, root = false) {
  const attrs = { ...(root ? { fill: 'currentColor', stroke: 'currentColor', 'stroke-width': '0' } : {}) };
  for (const [k, v] of Object.entries(node.attr ?? {})) attrs[kebab(k)] = v;
  const a = Object.entries(attrs).map(([k, v]) => ` ${k}="${esc(v)}"`).join('');
  const kids = (node.child ?? []).map((c) => toSvg(c)).join('');
  return kids ? `<${node.tag}${a}>${kids}</${node.tag}>` : `<${node.tag}${a}/>`;
}

const added = [];
for (const name of process.argv.slice(2)) {
  if (data.includes(`  "${name}": `)) continue;
  const fn = pascal(name);
  const m = source.match(new RegExp(`function ${fn} \\(props\\) \\{\\s*return GenIcon\\((\\{.*?\\})\\)\\(props\\);`, 's'));
  if (!m) {
    console.error(`not found: ${name} (${fn})`);
    process.exitCode = 1;
    continue;
  }
  const svg = toSvg(JSON.parse(m[1]), true);
  data = data.replace(/\n\} as const;/, `\n  ${JSON.stringify(name)}: ${JSON.stringify(svg)},\n} as const;`);
  added.push(name);
}
writeFileSync(target, data);
console.log(added.length ? `added: ${added.join(', ')}` : 'nothing to add');

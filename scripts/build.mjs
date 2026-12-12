// Gera dist/<extensão>-v<versão>.zip, pronto para anexar a um Release do GitHub.
import { readFileSync, readdirSync, statSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync } from 'fflate';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const extDir = join(root, 'extensions');
const dist = join(root, 'dist');

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

function walk(dir, base, out) {
  for (const name of readdirSync(dir)) {
    if (name.startsWith('.')) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, base, out);
    else out[relative(base, full).split(sep).join('/')] = readFileSync(full);
  }
  return out;
}

for (const name of readdirSync(extDir)) {
  const dir = join(extDir, name);
  const { version } = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
  const files = walk(dir, dir, {});
  const zipName = `baixar-videos-${name}-v${version}.zip`;
  writeFileSync(join(dist, zipName), zipSync(files, { level: 9 }));
  console.log('✓ dist/' + zipName + ' (' + Object.keys(files).length + ' arquivos)');
}

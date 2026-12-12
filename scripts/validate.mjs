// Confere se cada manifest.json é válido e se todos os arquivos que ele cita existem.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const extDir = join(root, 'extensions');
let errors = 0;

const fail = msg => {
  console.error('  ✗ ' + msg);
  errors++;
};

for (const name of readdirSync(extDir)) {
  const dir = join(extDir, name);
  console.log('▸ ' + name);
  let m;
  try {
    m = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
  } catch (e) {
    fail('manifest.json inválido: ' + e.message);
    continue;
  }

  if (m.manifest_version !== 3) fail('manifest_version precisa ser 3');
  if (!/^\d+\.\d+\.\d+$/.test(m.version || '')) fail('version precisa ser no formato X.Y.Z');
  for (const key of ['name', 'description']) if (!m[key]) fail('campo obrigatório ausente: ' + key);

  const files = new Set();
  if (m.background?.service_worker) files.add(m.background.service_worker);
  for (const cs of m.content_scripts || []) [...(cs.js || []), ...(cs.css || [])].forEach(f => files.add(f));
  if (m.action?.default_popup) files.add(m.action.default_popup);
  Object.values(m.icons || {}).forEach(f => files.add(f));
  Object.values(m.action?.default_icon || {}).forEach(f => files.add(f));

  for (const f of files) {
    if (!existsSync(join(dir, f))) fail('arquivo citado no manifest não existe: ' + f);
  }

  // O service worker carrega lib.js via importScripts.
  const sw = m.background?.service_worker && readFileSync(join(dir, m.background.service_worker), 'utf8');
  for (const [, f] of (sw || '').matchAll(/importScripts\('([^']+)'\)/g)) {
    if (!existsSync(join(dir, f))) fail('importScripts aponta para arquivo inexistente: ' + f);
  }

  if (!errors) console.log('  ✓ manifest ok (' + files.size + ' arquivos verificados, v' + m.version + ')');
}

process.exit(errors ? 1 : 0);

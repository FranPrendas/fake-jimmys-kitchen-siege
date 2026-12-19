import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

async function main() {
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });

  console.log('\n[1/4] Compilando Edicion 3D (/3d/)...');
  await build({
    configFile: false,
    root: ROOT,
    base: './',
    build: { outDir: path.join(DIST, '3d'), emptyOutDir: true, assetsDir: 'assets', sourcemap: false, chunkSizeWarningLimit: 1200 }
  });

  console.log('\n[2/4] Compilando Edicion Pixel Art Isometrica (/pixelart/)...');
  await build({
    configFile: false,
    root: path.join(ROOT, 'editions', 'pixelart'),
    base: './',
    build: { outDir: path.join(DIST, 'pixelart'), emptyOutDir: true, assetsDir: 'assets', sourcemap: false, chunkSizeWarningLimit: 1200 }
  });

  console.log('\n[3/4] Compilando Edicion Pixel Art Primera Persona (/fps/)...');
  await build({
    configFile: false,
    root: path.join(ROOT, 'editions', 'fps'),
    base: './',
    build: { outDir: path.join(DIST, 'fps'), emptyOutDir: true, assetsDir: 'assets', sourcemap: false, chunkSizeWarningLimit: 1200 }
  });

  console.log('\n[4/4] Copiando Launcher Selector de Ediciones (/index.html)...');
  fs.copyFileSync(path.join(ROOT, 'hub', 'index.html'), path.join(DIST, 'index.html'));

  console.log('\nListo: dist/ contiene Launcher + /3d/ + /pixelart/ + /fps/\n');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

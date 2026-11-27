import { access, copyFile, cp, readdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// JARVIS_OUT sets the output directory. JARVIS_OVERLAY names a directory whose files replace
// the built ones, such as config.js, config.xml, icon.png, and assets/*.jpg.
const root = new URL('../', import.meta.url);
const directory = (path) => pathToFileURL(resolve(path) + '/');
const destination = process.env.JARVIS_OUT ? directory(process.env.JARVIS_OUT) : new URL('dist/', root);
const overlay = process.env.JARVIS_OVERLAY ? directory(process.env.JARVIS_OVERLAY) : null;

async function exists(url) {
  try { await access(url); return true; } catch { return false; }
}

// Only replace an output directory that is empty or holds an earlier build.
if (await exists(destination)) {
  const entries = await readdir(destination);
  if (entries.length && !entries.includes('index.html')) {
    throw new Error(destination.pathname + ' is not an earlier build. Choose another JARVIS_OUT.');
  }
}
if (overlay && !(await exists(overlay))) throw new Error('JARVIS_OVERLAY not found: ' + overlay.pathname);

await rm(destination, { recursive: true, force: true });
await cp(new URL('app/', root), destination, { recursive: true });
try {
  await copyFile(new URL('config.local.js', root), new URL('config.js', destination));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
if (overlay) await cp(overlay, destination, { recursive: true, force: true });
console.log('Built the web and Tizen sources in ' + destination.pathname);

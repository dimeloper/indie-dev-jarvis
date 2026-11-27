import { copyFile, cp, rm } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const destination = new URL('dist/', root);
await rm(destination, { recursive: true, force: true });
await cp(new URL('app/', root), destination, { recursive: true });
try {
  await copyFile(new URL('config.local.js', root), new URL('config.js', destination));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
console.log('Built the web and Tizen sources in dist/');

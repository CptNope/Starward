// Three.js GLB tests read only the requested local manifest section.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function localModels(set) {
  const manifest = JSON.parse(await readFile('models/manifest.json'));
  const base = 'https://models.invalid/';
  const fetchBlob = globalThis.fetch;
  globalThis.self = globalThis;
  globalThis.createImageBitmap = async () => ({ width: 1, height: 1 });
  globalThis.Image = class {
    height = 1;
    set src(url) { queueMicrotask(() => this.onload()); }
  };
  globalThis.ProgressEvent = class {};
  globalThis.fetch = async input => {
    const url = input.url || input;
    if (url.startsWith('blob:')) return fetchBlob(input);
    assert.ok(url.startsWith(base));
    const file = url.slice(base.length);
    if (file === 'manifest.json') return Response.json({ [set]: manifest[set] });
    return new Response(await readFile('models/' + file));
  };
  return {manifest,base};
}

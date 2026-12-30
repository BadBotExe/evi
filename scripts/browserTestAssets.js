import { resolve, relative } from 'node:path';
import { readFile } from 'node:fs/promises';

export const localBrowserNetworkArgs = [
    '--no-proxy-server',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'
];

export function localizeBrowserTestAssets(content) {
    return content
        .replace(/^.*fonts\.(?:googleapis|gstatic)\.com.*\r?\n/gm, '')
        .replaceAll('https://cdn.jsdelivr.net/npm/vue@3/dist/vue.esm-browser.prod.js',
            '/node_modules/vue/dist/vue.esm-browser.prod.js');
}


const assetReads = new Map();

// Generated resources are available only in the publication tree.
export function readBrowserTestAsset(file, encoding) {
    const path = relative(process.cwd(), file).replaceAll('\\', '/');
    if (path.startsWith('generated/') || path.endsWith('/__atlas.png')) file = resolve('dist', path);
    const key = `${encoding ?? 'buffer'}:${file}`;
    if (!assetReads.has(key)) {
        assetReads.set(key, readFile(file, encoding).catch(error => {
            assetReads.delete(key);
            throw error;
        }));
    }
    return assetReads.get(key);
}

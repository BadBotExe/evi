import { runBrowserHarness } from '../scripts/browserTestRuntime.js';
import { localizeBrowserTestAssets, readBrowserTestAsset, siteRoot } from '../scripts/browserTestAssets.js';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { extname, relative, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const types = new Map([
    ['.html', 'text/html'], ['.js', 'text/javascript'], ['.css', 'text/css'],
    ['.json', 'application/json'], ['.svg', 'image/svg+xml']
]);

async function browserScenario() {
    const check = (condition, label) => { if (!condition) throw new Error(label); };
    async function until(probe, stage) {
        for (let attempt = 0; attempt < 160; attempt++) {
            if (probe()) return;
            await new Promise(resolve => setTimeout(resolve, 50));
        }
        throw new Error('Timed out waiting for ' + stage);
    }
    const frame = document.createElement('iframe');
    frame.width = 1200;
    frame.height = 720;
    frame.src = '/items?i=stbe,refe,fr,ruan';
    document.body.append(frame);
    const find = selector => frame.contentDocument?.querySelector(selector);
    const cards = () => [...frame.contentDocument.querySelectorAll('.catalog-results .catalog-card')];
    const visible = selector => find(selector)?.getClientRects().length;
    const iconSelector = '.catalog-card .catalog-item-icon';

    function iconSizes(selector, size, mode) {
        const icons = [...frame.contentDocument.querySelectorAll(selector)];
        check(icons.length && icons.every(icon => {
            const rect = icon.getBoundingClientRect();
            return rect.width === size && rect.height === size;
        }), 'wrong ' + mode + ' icon size, expected ' + size);
    }

    await until(() => cards().length === 4 && visible('.catalog-desktop-details'), 'shared desktop view');
    iconSizes(iconSelector, 30, 'shared desktop');
    iconSizes('.catalog-desktop-detail-top .catalog-item-icon', 30, 'details header');
    find('.catalog-desktop-selection a').click();
    await until(() => cards().length > 4 && find('.catalog-card picture.catalog-item-icon img')?.currentSrc.includes('/__atlas.png'),
        'full catalog with sheet artwork');
    iconSizes(iconSelector, 30, 'full desktop');
    const page = frame.contentWindow;
    const icons = [...frame.contentDocument.querySelectorAll('.catalog-card picture.catalog-item-icon img')];
    check(icons.every(image => image.previousElementSibling.srcset.includes('/__atlas.png') &&
        (!image.currentSrc || image.currentSrc.includes('/__atlas.png'))),
        'catalog icon loaded its fallback URL');
    check(page.getComputedStyle(icons[0]).clipPath.startsWith('inset('), 'missing image crop');
    const originals = new Set(icons.map(image => new URL(image.src).pathname));
    const requests = page.performance.getEntriesByType('resource').map(resource => new URL(resource.name).pathname);
    check(requests.some(path => path.endsWith('/__atlas.png')), 'no sheet was requested');
    check(!requests.some(path => originals.has(path)), 'downloaded a standalone icon alongside its sheet');

    frame.width = 390;
    await until(() => frame.contentWindow.innerWidth === 390 && visible(iconSelector) &&
        !find('.catalog-desktop-layout'), 'mobile catalog');
    iconSizes(iconSelector, 30, 'mobile');
}

const harness = '<!doctype html><meta charset="utf-8"><body data-result="pending"><script type="module">' +
    'try { await (' + browserScenario + ')(); document.body.dataset.result = "passed"; }' +
    'catch (error) { document.body.dataset.result = error.message; }</script>';

async function runBrowser(t) {
    const server = createServer(async (request, response) => {
        try {
            const { pathname } = new URL(request.url, 'http://localhost');
            if (pathname === '/catalog-icon-size-browser-test') {
                response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                response.end(harness);
                return;
            }
            const base = pathname === '/items' || pathname.startsWith('/node_modules/') ? root : siteRoot;
            const file = resolve(base, '.' + (pathname === '/items' ? '/items/index.html' : decodeURIComponent(pathname)));
            if (relative(base, file).startsWith('..')) throw new Error('Outside repository');
            const type = types.get(extname(file));
            const content = type ? await readBrowserTestAsset(file, 'utf8') : await readBrowserTestAsset(file);

            response.writeHead(200, { 'Content-Type': type ? type + '; charset=utf-8' : 'application/octet-stream' });
            response.end(extname(file) === '.html' ? localizeBrowserTestAssets(content) : content);
        } catch {
            response.writeHead(404);
            response.end();
        }
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => {
        server.closeAllConnections();
        return new Promise(resolve => server.close(resolve));
    });
    const url = 'http://127.0.0.1:' + server.address().port + '/catalog-icon-size-browser-test';
    await runBrowserHarness(t, url, 1700, 900);
}

test('catalog uses consistent sprite sizes in lists and item details', { timeout: 40000 }, runBrowser);

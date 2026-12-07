import { runBrowserHarness } from '../scripts/browserTestRuntime.js';
import { localizeBrowserTestAssets, readBrowserTestAsset } from '../scripts/browserTestAssets.js';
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
    frame.src = '/items?i=ruap';
    document.body.append(frame);
    const view = frame.contentWindow;
    const find = selector => frame.contentDocument?.querySelector(selector);
    const selectors = '.catalog-desktop-details .catalog-source-requirements a';
    await until(() => find(selectors), 'desktop rune ingredients');
    const links = [...frame.contentDocument.querySelectorAll(selectors)];
    check(links.length === 2, 'missing a rune fusion alternative');
    for (const [index, link] of links.entries()) {
        const style = view.getComputedStyle(link);
        const recipe = link.parentElement.textContent;
        check(link.classList.contains('ui-reference-link') && style.color === 'rgb(155, 197, 255)',
            'ingredient does not use the shared blue reference link');
        check(style.textDecorationLine === 'underline' && style.textDecorationStyle === 'dotted' &&
            view.getComputedStyle(link, '::after').content === 'none', 'incorrect reference decoration');
        check(link.textContent === 'SIRC' && new URL(link.href).searchParams.get('i') === 'rusi',
            'SIRC item reference changed');
        check(recipe.includes(index === 0 ? '×3' : '×9') &&
            recipe.includes(index === 0 ? '33.3%' : '100%'), 'fusion quantity or chance changed');
    }
    links[0].click();
    check(find('#catalog-tab-rune_sirc[aria-selected="true"]') &&
        view.location.pathname === '/items', 'reference did not activate an item tab');

    frame.width = 390;
    frame.src = '/items?i=ruap';
    await until(() => find('.catalog-card button') && !find('.catalog-desktop-layout'), 'mobile item list');
    find('.catalog-card button').click();
    const mobileReference = '.catalog-item-overlay .catalog-source-requirements a';
    await until(() => find(mobileReference), 'mobile reference');
    const mobileLink = find(mobileReference);
    const overlay = find('.catalog-item-overlay');
    check(mobileLink.classList.contains('ui-reference-link') &&
        view.getComputedStyle(mobileLink).textDecorationStyle === 'dotted', 'mobile reference styling differs from desktop');
    mobileLink.click();
    await until(() => !mobileLink.isConnected, 'mobile reference navigation');
    check(find('.catalog-item-overlay') === overlay && !find('.catalog-item-back').hidden, 'reference replaced overlay');
    find('.catalog-item-back').click();
    await until(() => find(mobileReference) === mobileLink, 'mobile return to reference');
    check(find('.catalog-item-overlay') === overlay && find('.catalog-item-back').hidden, 'Back did not restore first item');

}

const harness = '<!doctype html><meta charset="utf-8"><body data-result="pending"><script type="module">' +
    'try { await (' + browserScenario + ')(); document.body.dataset.result = "passed"; }' +
    'catch (error) { document.body.dataset.result = error.message; }</script>';

async function runBrowser(t) {
    const server = createServer(async (request, response) => {
        try {
            const { pathname } = new URL(request.url, 'http://localhost');
            if (pathname === '/catalog-reference-link-browser-test') {
                response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                response.end(harness);
                return;
            }
            const file = resolve(root, '.' + (pathname === '/items' ? '/items/index.html' : decodeURIComponent(pathname)));
            if (relative(root, file).startsWith('..')) throw new Error('Outside repository');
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
    const url = 'http://127.0.0.1:' + server.address().port + '/catalog-reference-link-browser-test';
    await runBrowserHarness(t, url, 1700, 900);
}

test('catalog uses shared dotted blue reference links on desktop and mobile', { timeout: 40000 }, runBrowser);

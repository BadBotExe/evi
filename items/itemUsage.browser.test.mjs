import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, relative, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const root = fileURLToPath(new URL('../', import.meta.url));
const types = new Map([
    ['.html', 'text/html'], ['.js', 'text/javascript'], ['.css', 'text/css'],
    ['.json', 'application/json'], ['.svg', 'image/svg+xml']
]);

function browserExecutable() {
    const windows = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA]
        .filter(Boolean).flatMap(dir => [
            join(dir, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
            join(dir, 'Google', 'Chrome', 'Application', 'chrome.exe')
        ]);
    return [process.env.EVI_BROWSER, ...windows, '/usr/bin/chromium', '/usr/bin/chromium-browser',
        '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
        .filter(Boolean).find(file => existsSync(file));
}

async function browserScenario() {
    const check = (condition, label) => { if (!condition) throw new Error(label); };
    async function until(probe, stage) {
        for (let attempt = 0; attempt < 160; attempt++) {
            if (probe()) return;
            await new Promise(resolve => setTimeout(resolve, 50));
        }
        throw new Error('Timed out waiting for ' + stage);
    }
    const mobile = new URLSearchParams(location.search).has('mobile');
    const frame = document.createElement('iframe');
    frame.width = mobile ? 600 : 1200;
    frame.height = 680;
    frame.src = mobile ? '/items?i=thb' : '/items?i=thb,thor,es';
    document.body.append(frame);
    const find = selector => frame.contentDocument?.querySelector(selector);
    const usage = 'details[data-section="usedIn"]';
    if (mobile) {
        await until(() => find('.catalog-card button'), 'mobile catalog');
        check(!find('.catalog-desktop-layout'), 'desktop layout mounted on mobile');
        find('.catalog-card button').click();
        const mobileUsage = '.catalog-item-overlay ' + usage;
        await until(() => find(mobileUsage + ' .smith-recipe-list .smith-ingredient'), 'mobile usage recipe');
        check(find(mobileUsage).open && find(mobileUsage).previousElementSibling.dataset.section === 'recipe',
            'mobile usage does not follow Crafting as an open disclosure');
        find(mobileUsage + ' summary').click();
        check(!find(mobileUsage).open, 'mobile usage disclosure did not collapse');
        return;
    }
    const recipeRow = usage + ' .smith-recipe-list .smith-ingredient';
    await until(() => find(recipeRow), 'desktop usage rows');
    const locale = await frame.contentWindow.eval('import("/i18n/locale.js?v=bd29705bf6")');
    locale.setLocale('en');
    check(find(usage).open && find(usage + ' summary').textContent === 'Used in', 'default disclosure and English label');
    check(find(usage).previousElementSibling.dataset.section === 'recipe', 'usage follows Crafting');
    const row = find(recipeRow);
    const label = row.querySelector('.smith-ingredient-name');
    check(row.querySelector('.smith-ingredient-icon svg, .smith-ingredient-icon img') && label?.querySelector('a') &&
        row.querySelector('.smith-ingredient-quantity-value'), 'usage shows the recipe sprite, link, and quantity');
    find(usage).open = false;
    locale.setLocale('ru');
    check(!find(usage).open && find(usage + ' summary').textContent === 'Где используется', 'Russian and retained collapse state');
    check(find(usage + ' h3').textContent === 'Крафт', 'Russian Crafting label');
    find(usage).open = true;
    const link = find(recipeRow + ' a');
    const targetName = link.textContent;
    link.click();
    await until(() => find('.catalog-desktop-tabs [aria-selected="true"]')?.textContent === targetName,
        'existing item navigation');

    find('#catalog-tab-thorium_ore').click();
    await until(() => find(usage + ' section:nth-of-type(2) a'), 'structured Other uses');
    const rows = [...frame.contentDocument.querySelectorAll(recipeRow)];
    check(rows.length === 1 && rows[0].querySelector('.smith-ingredient-quantity-value').textContent === '42', 'direct Thorium recipe');
    find('#catalog-tab-curio_essence').click();
    await until(() => find('.catalog-desktop-body [data-item="curio_essence"]'), 'Curio Essence detail');
    check(!find(usage), 'empty usage disclosure');

}

const harness = '<!doctype html><meta charset="utf-8"><body data-result="pending"><script type="module">' +
    'try { await (' + browserScenario + ')(); document.body.dataset.result = "passed"; }' +
    'catch (error) { document.body.dataset.result = error.message; }</script>';

async function runBrowser(t, search = '') {
    const browser = browserExecutable();
    assert.ok(browser, 'Set EVI_BROWSER to a Chromium executable or install Edge or Chrome');
    const server = createServer(async (request, response) => {
        try {
            const { pathname } = new URL(request.url, 'http://localhost');
            if (pathname === '/catalog-item-usage-browser-test') {
                response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                response.end(harness);
                return;
            }
            const file = resolve(root, '.' + (pathname === '/items' ? '/items/index.html' : decodeURIComponent(pathname)));
            if (relative(root, file).startsWith('..')) throw new Error('Outside repository');
            const type = types.get(extname(file));
            let content = type ? await readFile(file, 'utf8') : await readFile(file);
            if (pathname === '/items') content = content.replace(/^.*fonts\.googleapis\.com.*\r?\n/gm, '');
            response.writeHead(200, { 'Content-Type': type ? type + '; charset=utf-8' : 'application/octet-stream' });
            response.end(content);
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
    const url = 'http://127.0.0.1:' + server.address().port + '/catalog-item-usage-browser-test' + search;
    const { stdout } = await promisify(execFile)(browser, [
        '--headless', '--disable-gpu', '--no-sandbox', '--disable-background-networking',
        '--disable-extensions', '--no-first-run', '--window-size=1700,900', '--dump-dom', '--virtual-time-budget=22000', url
    ], { encoding: 'utf8', timeout: 35000, windowsHide: true });
    const outcome = stdout.match(/<body data-result="([^"]*)"/)?.[1];
    assert.equal(outcome, 'passed', outcome ?? 'Missing browser test result');
}

test('desktop item usage renders, localizes, and preserves navigation', { timeout: 40000 }, runBrowser);
test('mobile item details include the shared item usage section', { timeout: 40000 }, t => runBrowser(t, '?mobile'));

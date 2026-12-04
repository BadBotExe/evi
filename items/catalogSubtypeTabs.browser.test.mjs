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
            const result = probe();
            if (result) return result;
            await new Promise(resolve => setTimeout(resolve, 50));
        }
        throw new Error('Timed out waiting for ' + stage);
    }

    const mobile = new URLSearchParams(location.search).has('mobile');
    const frame = document.createElement('iframe');
    frame.width = mobile ? 390 : 1120;
    frame.height = 720;
    frame.src = '/items';
    document.body.append(frame);
    const view = frame.contentWindow;
    const find = selector => frame.contentDocument.querySelector(selector);
    const all = selector => [...frame.contentDocument.querySelectorAll(selector)];
    const tab = id => '#catalog-desktop-filter-' + id;
    const chip = id => '.catalog-desktop-chips [data-filter="' + id + '"]';
    const divider = '.catalog-desktop-categories > .ui-vertical-separator';
    const selected = id => find(tab(id))?.getAttribute('aria-selected') === 'true';
    function click(selector) {
        const element = find(selector);
        check(element && !element.disabled, 'Unavailable control: ' + selector);
        element.click();
    }

    await until(() => find('.catalog-results .catalog-card'), 'catalog');
    if (mobile) {
        check(find('.catalog-mobile-filter-trigger') && !find('.catalog-controls select'), 'mobile filter trigger missing');
        click('.catalog-mobile-filter-trigger');
        click('.catalog-mobile-filter-chips [data-filter="gear"]');
        check(find('#catalog-mobile-filter-gear'), 'mobile contextual tab missing');
        check(!find('.catalog-desktop-categories') && !find(divider), 'desktop tabs appeared on mobile');
        return;
    }

    const localeUrl = view.performance.getEntriesByType('resource')
        .find(entry => new URL(entry.name).pathname === '/i18n/locale.js').name;
    const locale = await view.eval('import(' + "'" + localeUrl + "'" + ')');
    locale.setLocale('en');
    check(find(divider).hidden, 'divider visible without a contextual tab');
    click(chip('gear'));
    click(chip('rune'));
    click(chip('material'));
    check(selected('type'), 'selecting a parent changed tabs');
    check(!find(tab('material')), 'category without subtypes got a tab');
    check(all(divider).length === 1 && !find(divider).hidden, 'expected one divider');
    check(find(divider).previousElementSibling === find(tab('mechanic')), 'divider misplaced');
    const bounds = find(divider).getBoundingClientRect();
    check(bounds.width === 3 && bounds.height === 28, 'incorrect divider dimensions');
    const beforeDivider = find(divider).previousElementSibling.getBoundingClientRect();
    const afterDivider = find(divider).nextElementSibling.getBoundingClientRect();
    check(bounds.left - beforeDivider.right === 12 && afterDivider.left - bounds.right === 12,
        'incorrect divider spacing');

    click(tab('gear'));
    click(chip('axe'));
    click(chip('belt'));
    check(find(tab('gear')).textContent === 'Gear (2)', 'English subtype count missing');
    click(tab('rune'));
    click(chip('rune_word'));
    click(tab('gear'));
    check(find(chip('axe')).getAttribute('aria-pressed') === 'true', 'gear subtype selection lost');
    locale.setLocale('ru');
    check(find(tab('gear')).textContent === 'Экипировка (2)', 'Russian tab label missing');
    check(find(chip('axe')).textContent.includes('Топор'), 'Russian subtype label missing');

    const beforeReload = frame.contentDocument;
    const href = view.location.href;
    view.location.reload();
    await until(() => frame.contentDocument !== beforeReload && selected('gear'), 'restored subtype tab');
    check(view.location.href === href, 'restored filters changed URL');
    check(find(chip('belt')).getAttribute('aria-pressed') === 'true', 'reload lost gear selection');
    click(tab('rune'));
    check(find(chip('rune_word')).getAttribute('aria-pressed') === 'true', 'reload lost rune selection');
    click(tab('type'));
    click(chip('gear'));
    check(!find(tab('gear')) && find(tab('rune')), 'removing gear changed other contextual tabs');
    click(chip('gear'));
    click(tab('gear'));
    check(find(chip('axe')).getAttribute('aria-pressed') === 'false', 'removing a parent kept its subtype selection');

    const search = find('.catalog-controls .item-search');
    click(chip('axe'));
    search.value = 'zzzznoitemzzzz';
    search.dispatchEvent(new view.Event('input', { bubbles: true }));
    check(!find(chip('axe')).disabled && find(chip('belt')).disabled, 'zero-count selection rules changed');
    click('.catalog-desktop-reset');
    check(selected('type') && find(divider).hidden && !find(tab('gear')) && !find(tab('rune')), 'reset left subtype filters');
    check(search.value === '' && all('.catalog-results .catalog-card').length > 0, 'reset did not restore results');
}

const harness = '<!doctype html><meta charset="utf-8"><body data-result="pending"><script type="module">' +
    'try { await (' + browserScenario + ')(); document.body.dataset.result = "passed"; }' +
    'catch (error) { document.body.dataset.result = error.message; }</script>';

async function runBrowser(t, mobile) {
    const browser = browserExecutable();
    assert.ok(browser, 'Set EVI_BROWSER to a Chromium executable or install Edge or Chrome');
    const server = createServer(async (request, response) => {
        try {
            const { pathname } = new URL(request.url, 'http://localhost');
            if (pathname === '/catalog-subtype-browser-test') {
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
    const url = 'http://127.0.0.1:' + server.address().port + '/catalog-subtype-browser-test' + (mobile ? '?mobile' : '');
    const { stdout } = await promisify(execFile)(browser, [
        '--headless', '--disable-gpu', '--no-sandbox', '--disable-background-networking',
        '--disable-extensions', '--no-first-run', '--dump-dom', '--virtual-time-budget=22000', url
    ], { encoding: 'utf8', timeout: 35000, windowsHide: true });
    const outcome = stdout.match(/<body data-result="([^"]*)"/)?.[1];
    assert.equal(outcome, 'passed', outcome ?? 'Missing browser test result');
}

test('desktop contextual subtype tabs preserve selections and history', { timeout: 40000 }, t => runBrowser(t, false));
test('mobile catalog exposes contextual tabs in the filter sheet', { timeout: 40000 }, t => runBrowser(t, true));

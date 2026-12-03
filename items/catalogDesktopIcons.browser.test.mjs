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
    iconSizes(iconSelector, 36, 'shared desktop');
    iconSizes('.catalog-desktop-detail-top .catalog-item-icon', 40, 'details header');
    find('.catalog-desktop-selection a').click();
    await until(() => cards().length > 4 && find('.catalog-card svg.catalog-item-icon') &&
        find('.catalog-card img.catalog-item-icon'), 'full catalog with both icon types');
    iconSizes(iconSelector, 36, 'full desktop');
    check(find('.catalog-card svg.catalog-item-icon').getAttribute('preserveAspectRatio') === 'xMidYMid meet',
        'atlas sprite aspect ratio changed');
    check(frame.contentWindow.getComputedStyle(find('.catalog-card img.catalog-item-icon')).objectFit === 'contain',
        'standalone sprite aspect ratio changed');

    frame.width = 390;
    await until(() => frame.contentWindow.innerWidth === 390 && visible(iconSelector) &&
        !find('.catalog-desktop-layout'), 'mobile catalog');
    iconSizes(iconSelector, 24, 'mobile');
}

const harness = '<!doctype html><meta charset="utf-8"><body data-result="pending"><script type="module">' +
    'try { await (' + browserScenario + ')(); document.body.dataset.result = "passed"; }' +
    'catch (error) { document.body.dataset.result = error.message; }</script>';

async function runBrowser(t) {
    const browser = browserExecutable();
    assert.ok(browser, 'Set EVI_BROWSER to a Chromium executable or install Edge or Chrome');
    const server = createServer(async (request, response) => {
        try {
            const { pathname } = new URL(request.url, 'http://localhost');
            if (pathname === '/catalog-icon-size-browser-test') {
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
    const url = 'http://127.0.0.1:' + server.address().port + '/catalog-icon-size-browser-test';
    const { stdout } = await promisify(execFile)(browser, [
        '--headless', '--disable-gpu', '--no-sandbox', '--disable-background-networking',
        '--disable-extensions', '--no-first-run', '--window-size=1700,900', '--dump-dom', '--virtual-time-budget=22000', url
    ], { encoding: 'utf8', timeout: 35000, windowsHide: true });
    const outcome = stdout.match(/<body data-result="([^"]*)"/)?.[1];
    assert.equal(outcome, 'passed', outcome ?? 'Missing browser test result');
}

test('catalog enlarges desktop list sprites while retaining detail and mobile sizes', { timeout: 40000 }, runBrowser);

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

const root = fileURLToPath(new URL('../..', import.meta.url));
const textTypes = new Map([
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

    localStorage.setItem('evitania_site_locale', 'en');
    const frame = document.createElement('iframe');
    frame.width = 1200;
    frame.height = 600;
    frame.src = '/bonuses?v=i&iy=pr&is=pr&iq=unlikely+item+search';
    document.body.append(frame);
    const view = frame.contentWindow;
    const nav = '.item-sidebar-nav';
    const find = selector => frame.contentDocument?.querySelector(selector);
    const findAll = selector => [...(frame.contentDocument?.querySelectorAll(selector) ?? [])];
    const row = id => nav + ' [data-nav-id="' + id + '"]';
    const selection = id => find(row(id) + ' .item-nav-btn');
    const disclosure = id => find(row(id) + ' [aria-expanded]');
    const expanded = id => disclosure(id)?.getAttribute('aria-expanded') === 'true';
    const active = () => find(nav + ' [aria-current="true"]');
    const activeId = () => active()?.closest('[data-nav-id]').dataset.navId;
    const searchParam = key => new URLSearchParams(view.location.search).get(key);
    const chip = label => findAll('.item-browser .item-chip').find(button => button.textContent.trim() === label);
    const progress = 'type:progression';
    const rogue = progress + '/category:progression_rogue';
    const mining = progress + '/category:progression_mining';
    const fishing = progress + '/category:progression_fishing';
    const engineer = 'disclosure:engineer';
    const bonfire = 'disclosure:bonfire';
    const production = 'type:engineering_production';
    const upgrades = 'type:engineer_upgrades';
    const ash = 'type:bonfire_ash';
    async function select(id, type, section = null) {
        selection(id).click();
        await until(() => activeId() === id && searchParam('iy') === type && searchParam('is') === section, id);
    }

    await until(() => activeId() === rogue && find('.item-browser .item-empty-state'), 'direct Rogue link with zero results');
    check(expanded(progress) && active().getClientRects().length, 'active child and headings are visible on direct entry');
    check(findAll(nav + ' [aria-current="true"]').length === 1, 'exactly one current destination');
    check(findAll(nav + ' .item-sidebar-heading').map(node => node.textContent).join('|') ===
        'Character|Classes|Professions|Equipment and Collectibles|Game Mechanics|Shop', 'ordered non-interactive group headings');
    const normal = view.getComputedStyle(selection(progress)).color;
    const rowStep = selection(progress).getBoundingClientRect().top -
        selection('type:base_stats').getBoundingClientRect().top;
    check(Math.abs(rowStep - 36) < 1, 'consecutive navigation rows are 36 pixels apart');
    check(view.getComputedStyle(active()).color !== normal, 'selected child has distinct text color');
    check(view.getComputedStyle(selection(mining)).color === normal, 'expanded, unselected entries have normal text color');
    const buttonStyle = view.getComputedStyle(active());
    const highlight = view.getComputedStyle(active().parentElement, '::before');
    check(highlight.backgroundColor !== 'rgba(0, 0, 0, 0)' &&
        parseFloat(highlight.left) === parseFloat(buttonStyle.paddingLeft) - 5 &&
        parseFloat(highlight.right) === parseFloat(buttonStyle.paddingRight) - 5 &&
        highlight.top === '0px' && highlight.bottom === '0px' && parseFloat(highlight.borderTopLeftRadius) > 0,
        'the rounded highlight extends 5px beyond the label area at full row height');
    const scroll = find('.bonus-sidebar-scroll');
    check(view.getComputedStyle(scroll).overflowY === 'auto' && scroll.scrollHeight > scroll.clientHeight, 'sidebar scrolls independently');
    check(view.getComputedStyle(scroll).scrollbarWidth === 'none', 'sidebar scrollbar is hidden');
    const initialUrl = view.location.search;
    const initialHistoryLength = view.history.length;
    disclosure(progress).click();
    await until(() => !expanded(progress), 'collapse Progress with an active child');
    check(activeId() === rogue && view.location.search === initialUrl &&
        view.history.length === initialHistoryLength, 'collapsing Progress preserves the active filter');
    disclosure(progress).click();
    await until(() => expanded(progress) && active().getClientRects().length, 'reopen Progress with the same child');
    disclosure(engineer).click();
    await until(() => expanded(engineer), 'independent expansion');
    check(activeId() === rogue && view.history.length === initialHistoryLength, 'disclosure did not navigate');
    disclosure(engineer).click();
    await until(() => !expanded(engineer), 'independent collapse');

    const language = find('[data-site-language]');
    language.value = 'ru';
    language.dispatchEvent(new view.Event('change', { bubbles: true }));
    await until(() => selection(rogue).textContent.includes('Разбойник') &&
        findAll(nav + ' .item-sidebar-heading').some(node => node.textContent === 'Игровые механики'), 'live Russian labels');
    check(activeId() === rogue && searchParam('is') === 'pr', 'language leaves stable selection and URL');
    language.value = 'en';
    language.dispatchEvent(new view.Event('change', { bubbles: true }));
    const search = find('.item-browser .item-search');
    search.value = '';
    search.dispatchEvent(new view.Event('input', { bubbles: true }));
    await until(() => chip('Rogue')?.classList.contains('active'), 'search clear restores selected filter results');
    chip('Mining').click();
    await until(() => activeId() === mining && searchParam('is') === 'pi', 'content chip selects sidebar child');
    await select(progress, 'pr');
    check(view.getComputedStyle(find(row(progress)), '::before').content !== 'none',
        'the selected Progress highlight spans both controls');
    check(findAll('.item-browser .item-section').length === 7, 'Progress displays all seven sections');
    await select(fishing, 'pr', 'pfi');
    check(chip('Fishing').classList.contains('active') && findAll('.item-browser .item-section').length === 1, 'sidebar selects the existing content filter');
    view.history.back();
    await until(() => activeId() === progress, 'Back to all Progress sections');
    view.history.back();
    await until(() => activeId() === mining && expanded(progress), 'Back to the Mining child');
    view.history.forward();
    await until(() => activeId() === progress, 'Forward to all Progress sections');
    view.history.forward();
    await until(() => activeId() === fishing && expanded(progress), 'Forward to the Fishing child');

    disclosure(engineer).click();
    await until(() => expanded(engineer), 'Engineer expansion');
    await select(production, 'ep');
    check(expanded(progress), 'Progress retains its open state when selecting another view');
    await select(upgrades, 'e');
    disclosure(bonfire).click();
    await until(() => expanded(bonfire), 'Bonfire expansion');
    check(activeId() === upgrades && expanded(engineer), 'multiple branches can be open');
    await select(ash, 'ba');
    disclosure(bonfire).click();
    check(activeId() === ash && expanded(bonfire), 'active Bonfire branch remains expanded');
    frame.width = 400;
    await until(() => !find(nav)?.getClientRects().length && find('.mobile-bonus-wrap')?.getClientRects().length,
        'existing mobile item selector');
}

const harness = '<!doctype html><meta charset="utf-8"><body data-result="pending"><script type="module">' +
    'try { await (' + browserScenario + ')(); document.body.dataset.result = "passed"; }' +
    'catch (error) { document.body.dataset.result = error.message; }</script>';

test('Mechanics desktop sidebar syncs selection, disclosure, locale and browser history', { timeout: 50000 }, async t => {
    const browser = browserExecutable();
    assert.ok(browser, 'Set EVI_BROWSER to a Chromium executable or install Edge or Chrome');
    const server = createServer(async (request, response) => {
        try {
            const { pathname } = new URL(request.url, 'http://localhost');
            if (pathname === '/item-navigation-test') {
                response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                response.end(harness);
                return;
            }
            const file = resolve(root, '.' + (pathname === '/bonuses' ? '/bonuses/index.html' : decodeURIComponent(pathname)));
            if (relative(root, file).startsWith('..')) throw new Error('Outside repository');
            const type = textTypes.get(extname(file));
            let content = type ? await readFile(file, 'utf8') : await readFile(file);
            if (pathname === '/bonuses') content = content.replace(/^.*fonts\.googleapis\.com.*\r?\n/gm, '');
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
        return new Promise(resolveClose => server.close(resolveClose));
    });
    const url = 'http://127.0.0.1:' + server.address().port + '/item-navigation-test';
    const { stdout } = await promisify(execFile)(browser, [
        '--headless', '--disable-gpu', '--no-sandbox', '--disable-background-networking',
        '--disable-extensions', '--no-first-run', '--window-size=1500,800',
        '--dump-dom', '--virtual-time-budget=22000', url
    ], { encoding: 'utf8', timeout: 45000, windowsHide: true });
    const outcome = stdout.match(/<body data-result="([^"]*)"/)?.[1];
    assert.equal(outcome, 'passed', outcome ?? 'Missing browser test result');
});

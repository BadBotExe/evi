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
    const ids = [
        'stbe', 'ruan', 'ru2', 'elmo', 'refe', 'i1l', 'geco', 'fr', 'sap', 'a1n',
        'gn', 'yefe', 'rees', 'saa', 'sab', 'sac', 'anca', 'anbe', 'lu', 'plbi'
    ];
    const frame = document.createElement('iframe');
    frame.width = 1200;
    frame.height = 650;
    frame.src = '/items?i=' + ids.join(',');
    document.body.append(frame);
    const view = frame.contentWindow;
    const find = selector => frame.contentDocument?.querySelector(selector);
    const all = selector => [...frame.contentDocument.querySelectorAll(selector)];
    const click = selector => {
        const element = find(selector);
        check(element && !element.hidden, 'Missing button or link: ' + selector);
        element.click();
    };
    const rect = element => element.getBoundingClientRect();
    const card = id => find('[data-catalog-item="' + id + '"]');
    const cardStyle = id => view.getComputedStyle(card(id).closest('.catalog-card'));
    const track = '.catalog-desktop-tabs';
    const panel = '.catalog-desktop-details';
    const selected = '.catalog-desktop-selection';
    const dividerSelector = '.catalog-desktop-divider';
    const results = '.catalog-results .catalog-card';
    const field = '.catalog-search-field';
    const dividerStyle = pseudo => view.getComputedStyle(find(dividerSelector), pseudo);
    const style = element => view.getComputedStyle(element);
    const count = () => find('.catalog-count span').textContent;

    await until(() => all(track + ' [role="tab"]').length === 20, 'shared items');
    check(!find('.item-catalog h1') && !find('.catalog-desktop-heading'), 'redundant desktop heading remains');
    const header = find(selected);
    const link = find(selected + ' a');
    check(rect(find(results)).top - rect(link).bottom === 25, 'expected 12px on each side of the selection divider');
    check(view.getComputedStyle(header, '::after').height === '1px', 'selection divider is missing');
    const headerTop = rect(header).top;
    const list = find('.catalog-desktop-list .catalog-desktop-scroll');
    list.scrollTop = 320;
    check(list.scrollTop > 0 && rect(header).top === headerTop, 'selection header scrolled with the cards');
    list.scrollTop = 0;

    const activeBorder = cardStyle('steam_belt').borderTopColor;
    const activeName = style(card('steam_belt')).color;
    check(rect(find('#catalog-tab-plentiful_bihorn')).left > rect(find(track)).right, 'fixture needs an offscreen tab');
    function inactive(id) {
        check(cardStyle(id).borderTopColor === 'rgb(130, 112, 76)' &&
            cardStyle(id).backgroundColor === 'rgb(44, 38, 62)', 'inactive open card style: ' + id);
        check(style(card(id)).color !== activeName, 'inactive card name remained gold: ' + id);
    }
    inactive('plentiful_bihorn');
    click('[data-catalog-item="rune_ang"]');
    check(cardStyle('rune_ang').borderTopColor === activeBorder && style(card('rune_ang')).color === activeName,
        'active card style changed');
    inactive('steam_belt');
    click('#catalog-tab-steam_belt + button');
    check(cardStyle('steam_belt').borderTopColor !== activeBorder &&
        cardStyle('steam_belt').borderTopColor !== 'rgb(130, 112, 76)', 'closed selected item stays highlighted');
    click('[data-catalog-item="steam_belt"]');
    inactive('rune_ang');

    const divider = find(dividerSelector);
    const layout = find('.catalog-desktop-layout');
    const filters = find('.catalog-controls');
    const resultsPanel = find('.catalog-desktop-results');
    const details = find(panel);
    const detailsScroll = find('.catalog-desktop-body');
    const catalog = find('.item-catalog');
    const maxBottom = view.innerHeight - parseFloat(style(catalog).marginBottom) - parseFloat(style(catalog).paddingBottom);
    check(rect(details).top === rect(layout).top, 'selection-only details are not top-aligned');
    const sections = all(panel + ' details[data-section]');
    const openSections = sections.filter(section => section.open);
    check(openSections.length > 0, 'fixture needs an expanded detail section');
    const expandedHeight = rect(details).height;
    for (const section of openSections) section.open = false;
    check(rect(details).height < expandedHeight && detailsScroll.scrollHeight === detailsScroll.clientHeight,
        'collapsed details did not shrink to fit without scrolling');
    check(rect(details).bottom < rect(resultsPanel).bottom, 'short details stretch to the height of shared results');
    for (const section of openSections) section.open = true;
    check(rect(details).height === expandedHeight && rect(details).bottom <= maxBottom + 1,
        'expanded details did not resize within the viewport limit');
    check(filters.hidden && !find('.catalog-count').getClientRects().length, 'selection-only view shows catalog controls or count');
    check(rect(resultsPanel).top === rect(layout).top, 'selection-only results leave a gap above the surface');
    check(rect(details).left - rect(resultsPanel).right === 12, 'selection-only view needs a 12px column gap');
    check(rect(divider).left === rect(resultsPanel).right && rect(divider).right === rect(details).left,
        'resize handle is outside the column gap');
    check(rect(divider).height === 40 && dividerStyle('::before').content === 'none' &&
        dividerStyle('::after').height === '40px', 'expected a short resize grip without a full-height line');
    const normalGrip = dividerStyle('::after').backgroundColor;
    const originalWidth = rect(find(panel)).width;
    const capture = divider.setPointerCapture;
    divider.setPointerCapture = () => {};
    divider.dispatchEvent(new view.PointerEvent('pointerdown', { button: 0, pointerId: 1, clientX: 100 }));
    divider.dispatchEvent(new view.PointerEvent('pointermove', { pointerId: 1, clientX: 130 }));
    check(divider.classList.contains('is-resizing') && dividerStyle('::after').backgroundColor !== normalGrip,
        'divider does not highlight during resize');
    check(rect(find(panel)).width === originalWidth - 30, 'divider did not resize the workspace');
    divider.dispatchEvent(new view.PointerEvent('lostpointercapture', { pointerId: 1 }));
    divider.setPointerCapture = capture;
    check(!divider.classList.contains('is-resizing'), 'resize highlight did not clear');

    const localeUrl = view.performance.getEntriesByType('resource')
        .find(entry => new URL(entry.name).pathname === '/i18n/locale.js').name;
    const locale = await view.eval('import(' + "'" + localeUrl + "'" + ')');
    locale.setLocale('ru');
    check(find(selected + ' h2').textContent === 'Выбранные предметы (20)' && !find('.item-catalog h1'),
        'Russian selection heading or layout is wrong');
    click(selected + ' a');
    await until(() => !find('.catalog-controls').hidden && all(results).length > 20, 'full catalog');
    check(style(layout).backgroundColor === 'rgba(0, 0, 0, 0)', 'workspace hides the game background');
    check(rect(resultsPanel).top - rect(filters).bottom === 12, 'expected a 12px gap below the filters');
    check(rect(details).left - rect(resultsPanel).right === 12, 'expected a 12px column gap');
    check(rect(divider).top + rect(divider).bottom === rect(layout).top + rect(layout).bottom,
        'resize handle is not vertically centered');
    for (const surface of [filters, resultsPanel, details]) {
        check(style(surface).backgroundColor === style(details).backgroundColor &&
            style(surface).borderTopLeftRadius === '12px', 'surface fill or radius differs from the details panel');
    }
    check(rect(details).top === rect(filters).top, 'full catalog columns are not top-aligned');
    check(Math.abs(rect(resultsPanel).bottom - maxBottom) <= 1, 'long results do not use the available height');
    const fullResultsHeight = rect(resultsPanel).height;
    const detailsOffset = detailsScroll.scrollTop;
    list.scrollTop = 320;
    check(list.scrollTop > 0 && detailsScroll.scrollTop === detailsOffset, 'results and details do not scroll independently');
    list.scrollTop = 0;
    inactive('rune_ang');
    check(cardStyle('steam_belt').borderTopColor === activeBorder, 'full catalog lost the active style');
    check(count() === 'Найдено: ' + all(results).length, 'Russian result count');
    const counter = find('.catalog-count span');
    const counterBlock = style(counter.parentElement);
    check(counterBlock.marginLeft === '5px' && counterBlock.marginTop === '6px', 'incorrect counter offsets');
    check(parseFloat(style(counter).fontSize) < parseFloat(style(card('steam_belt')).fontSize),
        'result counter is not secondary text');
    check(style(counter).color !== style(find(field)).color, 'result counter is not muted');

    const localIcon = find(field + ' svg');
    click('#shell-desktop-global-search');
    await until(() => find('.global-search-overlay .global-search-field svg'), 'global search icon');
    const globalIcon = find('.global-search-overlay .global-search-field svg');
    check(localIcon.outerHTML === globalIcon.outerHTML, 'search icon markup differs');
    for (const property of ['width', 'height', 'color', 'stroke']) {
        check(style(localIcon)[property] === style(globalIcon)[property], 'search icon style differs: ' + property);
    }
    for (const property of ['gap', 'padding', 'alignItems']) {
        check(style(localIcon.parentElement)[property] === style(globalIcon.parentElement)[property], 'search field style differs: ' + property);
    }
    click('.global-search-close');
    locale.setLocale('en');
    check(count() === 'Found: ' + all(results).length && !find('.item-catalog h1'), 'English counter or page heading');
    const input = find(field + ' input');
    input.value = 'Steam Belt';
    input.dispatchEvent(new view.Event('input', { bubbles: true }));
    check(count() === 'Found: 1' && all(results).length === 1, 'counter did not follow search');
    check(rect(resultsPanel).height < fullResultsHeight && list.scrollHeight === list.clientHeight,
        'filtered results did not shrink to fit without scrolling');
    const oneResultHeight = rect(resultsPanel).height;
    input.value = 'no matching catalog item 123456789';
    input.dispatchEvent(new view.Event('input', { bubbles: true }));
    check(count() === 'Found: 0' && find('.catalog-results .empty-state'), 'empty result state is missing');
    check(rect(resultsPanel).height !== oneResultHeight && rect(resultsPanel).height < fullResultsHeight &&
        list.scrollHeight === list.clientHeight, 'empty results did not fit the empty state');
    input.value = 'Steam Belt';
    input.dispatchEvent(new view.Event('input', { bubbles: true }));
    check(rect(resultsPanel).height === oneResultHeight, 'results height did not recover when the query changed');
    click('.catalog-desktop-tabbar > .ui-button-close');
    check(divider.hidden && find(panel).hidden && input.value === 'Steam Belt', 'closing panel affected divider or search');
    check(rect(resultsPanel).width === rect(layout).width && rect(filters).width === rect(layout).width,
        'filters and results did not expand to full width');
    click('.catalog-reopen-items');
    check(!divider.hidden && !find(panel).hidden, 'reopen lost the divider');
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
            if (pathname === '/catalog-visual-corrections-browser-test') {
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
    const url = 'http://127.0.0.1:' + server.address().port + '/catalog-visual-corrections-browser-test';
    const { stdout } = await promisify(execFile)(browser, [
        '--headless', '--disable-gpu', '--no-sandbox', '--disable-background-networking',
        '--disable-extensions', '--no-first-run', '--window-size=1700,900', '--dump-dom', '--virtual-time-budget=22000', url
    ], { encoding: 'utf8', timeout: 35000, windowsHide: true });
    const outcome = stdout.match(/<body data-result="([^"]*)"/)?.[1];
    assert.equal(outcome, 'passed', outcome ?? 'Missing browser test result');
}

test('desktop visual corrections in both catalog modes and languages', { timeout: 40000 }, runBrowser);

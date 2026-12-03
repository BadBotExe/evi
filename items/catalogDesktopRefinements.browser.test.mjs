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
    frame.width = 1600;
    frame.height = 760;
    frame.src = '/items?i=' + ids.join(',');
    document.body.append(frame);
    const view = frame.contentWindow;
    const find = selector => frame.contentDocument?.querySelector(selector);
    const all = selector => [...frame.contentDocument.querySelectorAll(selector)];
    const click = selector => find(selector).click();
    const rect = element => element.getBoundingClientRect();
    const track = '.catalog-desktop-tabs';
    const panel = '.catalog-desktop-details';
    const arrow = side => '.catalog-desktop-tabbar > button:' + (side === 'left' ? 'first-child' : 'nth-child(3)');
    const trigger = '.catalog-desktop-tabbar .ui-dropdown-trigger';
    const menu = '.catalog-desktop-tabbar .ui-inline-dropdown';
    const active = '[role="tab"][aria-selected="true"]';

    await until(() => all(track + ' [role="tab"]').length === 20, 'twenty opened tabs');
    check(Math.round(rect(find(panel)).width) === 520, 'default panel width at 1600');
    check(view.getComputedStyle(find('.catalog-results')).gridTemplateColumns.split(' ').length === 3, 'three columns with open panel');
    check(find(arrow('left')).disabled && !find(arrow('right')).disabled, 'initial scroll boundaries');
    const strip = find(track);
    check(new Set(all(track + ' .ui-tab').map(tab => rect(tab).top)).size === 1, 'tabs wrapped');
    const before = rect(find('.catalog-desktop-detail-top')).height;
    click(trigger);
    check(find(trigger).textContent === '20' && all(menu + ' button').length === 20, 'overflow list count at twenty');
    check(find(menu + ' button[aria-current="true"]').textContent === find(track + ' ' + active).textContent, 'active dropdown item');
    check(!find(menu).hidden && rect(find('.catalog-desktop-detail-top')).height === before, 'dropdown is not overlaid');
    click(menu + ' button:last-child');
    check(find(menu).hidden && find(track + ' ' + active).id === 'catalog-tab-plentiful_bihorn', 'dropdown item activation');
    check(find(arrow('right')).disabled && !find(arrow('left')).disabled, 'active last tab not revealed');
    await new Promise(resolve => setTimeout(resolve, 100));
    // The headless virtual clock does not reliably advance compositor scrolling.
    const nativeScroll = strip.scrollBy.bind(strip);
    strip.scrollBy = ({ left }) => nativeScroll({ left, behavior: 'instant' });
    const rightEdge = strip.scrollLeft;
    click(arrow('left'));
    check(strip.scrollLeft < rightEdge, 'left arrow did not move the track');
    strip.dispatchEvent(new view.Event('scroll'));
    check(!find(arrow('right')).disabled, 'right arrow did not enable after scrolling left');
    click(arrow('right'));
    check(strip.scrollLeft === rightEdge, 'right arrow did not reach the track boundary');
    strip.dispatchEvent(new view.Event('scroll'));
    check(find(arrow('right')).disabled, 'right arrow did not disable at the boundary');
    strip.scrollBy = nativeScroll;

    const localeUrl = view.performance.getEntriesByType('resource')
        .find(entry => new URL(entry.name).pathname === '/i18n/locale.js').name;
    const locale = await view.eval('import(' + "'" + localeUrl + "'" + ')');
    locale.setLocale('en');
    click('#catalog-tab-runeword_2');
    check(find(panel + ' .ui-location-label')?.textContent === 'Act 2 town', 'English town label');
    check(all(panel + ' .catalog-source-requirements a').length >= 3, 'rune word requirements');
    click('#catalog-tab-fruit');
    check(all(panel + ' .ui-location-label').some(label => label.textContent === 'Act 1 Zone 7'), 'English zone label');
    const row = all(panel + ' .catalog-source-heading').find(heading => heading.querySelector('a'));
    check(Boolean(row), 'zone source link missing');
    const label = row.querySelector('.ui-location-label');
    const link = row.querySelector('a');
    check(Math.abs(rect(label).top - rect(link).top) <= 5, 'zone and source link not on the same row');
    check(view.getComputedStyle(label).backgroundColor !== 'rgba(0, 0, 0, 0)' &&
        view.getComputedStyle(label).color !== view.getComputedStyle(link).color, 'zone label lacks distinct treatment');
    const difficulty = row.parentElement.querySelector('.catalog-source-difficulty');
    check(difficulty && rect(difficulty).top >= rect(row).bottom, 'difficulty is not below the source');

    locale.setLocale('ru');
    click('#catalog-tab-runeword_2');
    check(find(panel + ' .ui-location-label')?.textContent === 'Город акта 2', 'Russian town label');
    click('#catalog-tab-fruit');
    check(all(panel + ' .ui-location-label').some(label => label.textContent === 'Акт 1, зона 7'), 'Russian zone label');
    click('#catalog-tab-infinite_longsword_1');
    const recipe = panel + ' details[data-section="recipe"]';
    const count = all(recipe + ' .smith-ingredient').length;
    click(recipe + ' .smith-ingredient.is-craftable');
    check(all(recipe + ' .smith-ingredient').length > count, 'nested recipe unavailable');
    click(recipe + ' summary');
    check(!find(recipe).open, 'recipe disclosure did not close');
    const longTab = find('#catalog-tab-infinite_longsword_1');
    check(longTab.title === longTab.textContent && longTab.scrollWidth > longTab.clientWidth, 'Russian long name or tooltip');
    check(view.getComputedStyle(longTab).textOverflow === 'ellipsis' && rect(longTab.parentElement).width <= 180, 'long name is not truncated');
    check(rect(longTab.nextElementSibling).width >= 30 && rect(longTab.nextElementSibling).right <= rect(strip).right + 1,
        'tab close button is clipped');

    for (const button of all(track + ' .ui-tab').slice(10).map(tab => tab.firstElementChild.id)) click('#' + button + ' + button');
    check(all(track + ' [role="tab"]').length === 10 && find(trigger).textContent === '10', 'overflow list count at ten');
    click(trigger);
    check(all(menu + ' button').length === 10, 'overflow list has stale items');
    find(menu).dispatchEvent(new view.KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Escape' }));
    check(find(menu).hidden && frame.contentDocument.activeElement === find(trigger), 'Escape did not dismiss and restore focus');

    for (const width of [1120, 901]) {
        frame.width = width;
        await until(() => view.innerWidth === width, 'viewport resize');
        check(Math.round(rect(find(panel)).width) === 520, 'default panel width at ' + width);
        check(find('.catalog-desktop-layout').scrollWidth === find('.catalog-desktop-layout').clientWidth, 'workspace overflows at ' + width);
    }
    const divider = find('.catalog-desktop-divider');
    divider.dispatchEvent(new view.KeyboardEvent('keydown', { key: 'ArrowRight' }));
    check(Math.round(rect(find(panel)).width) === 496, 'keyboard resizing from default width');

    click('.catalog-desktop-selection a');
    await until(() => !find('.catalog-controls').hidden, 'full catalog');
    const chip = find('.catalog-desktop-chips button');
    const counter = chip.querySelector('.ui-control-count');
    check(parseFloat(view.getComputedStyle(counter).fontSize) < parseFloat(view.getComputedStyle(chip).fontSize),
        'filter count does not use smaller type');
    check(view.getComputedStyle(counter).color !== view.getComputedStyle(chip).color, 'filter count is not muted');
    const reset = find('.catalog-desktop-reset');
    check(Math.abs(rect(reset.parentElement).right - rect(reset).right - 5) < 1, 'reset does not have a 5px right inset');
    const curioChip = '.catalog-desktop-chips [data-filter="curio"]';
    check(find(curioChip)?.firstChild.textContent === 'Диковинки', 'Russian Curios type label');
    click('#catalog-desktop-filter-mechanic');
    check(find(curioChip)?.firstChild.textContent === 'Диковинки', 'Russian Curios mechanic label');
    const curio = '[data-catalog-item="curio_elden_monolith"]';
    check(find(curio + ' .catalog-item-type').textContent === 'Диковинки - Обычные диковинки', 'Russian Curios rarity label');
    click(curio);
    check(find(panel + ' details[data-section="characteristics"] a.ui-contextual-link').textContent === 'Все диковинки',
        'Russian Curios group link');
    const curioSource = panel + ' details[data-section="acquisition"]';
    check(find(curioSource + ' .ui-location-label')?.textContent === 'Город акта 3' &&
        find(curioSource).textContent.includes('Раскопки за спирали судьбы'), 'Russian Curios acquisition');
    locale.setLocale('en');
    check(find(curioChip)?.firstChild.textContent === 'Curios', 'English Curios mechanic label');
    check(find(curioSource + ' .ui-location-label')?.textContent === 'Act 3 town' &&
        find(curioSource).textContent.includes('Excavate Curios using Fate Spirals'), 'English Curios acquisition');

    const home = document.createElement('iframe');
    home.width = frame.width;
    home.height = frame.height;
    home.src = '/';
    document.body.append(home);
    const homeContent = () => home.contentDocument?.querySelector('.about-shell');
    await until(homeContent, 'homepage content');
    for (const width of [901, 1120, 1600, 1760]) {
        frame.width = home.width = width;
        await until(() => view.innerWidth === width && home.contentWindow.innerWidth === width, 'page widths at ' + width);
        const catalog = rect(find('.catalog-desktop-layout'));
        const homepage = rect(homeContent());
        check(Math.abs(catalog.left - homepage.left) < 1 && Math.abs(catalog.right - homepage.right) < 1,
            'catalog and homepage edges differ at ' + width + ': ' +
            [catalog.left, catalog.right, homepage.left, homepage.right].join(', '));
    }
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
            if (pathname === '/catalog-refinements-browser-test') {
                response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                response.end(harness);
                return;
            }
            const pages = { '/': '/index.html', '/items': '/items/index.html' };
            const file = resolve(root, '.' + (pages[pathname] ?? decodeURIComponent(pathname)));
            if (relative(root, file).startsWith('..')) throw new Error('Outside repository');
            const type = types.get(extname(file));
            let content = type ? await readFile(file, 'utf8') : await readFile(file);
            if (pages[pathname]) content = content.replace(/^.*fonts\.googleapis\.com.*\r?\n/gm, '');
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
    const url = 'http://127.0.0.1:' + server.address().port + '/catalog-refinements-browser-test';
    const { stdout } = await promisify(execFile)(browser, [
        '--headless', '--disable-gpu', '--no-sandbox', '--disable-background-networking',
        '--disable-extensions', '--no-first-run', '--window-size=1700,900', '--dump-dom', '--virtual-time-budget=22000', url
    ], { encoding: 'utf8', timeout: 35000, windowsHide: true });
    const outcome = stdout.match(/<body data-result="([^"]*)"/)?.[1];
    assert.equal(outcome, 'passed', outcome ?? 'Missing browser test result');
}

test('desktop catalog layout, overflow navigation, and acquisition styling', { timeout: 40000 }, runBrowser);

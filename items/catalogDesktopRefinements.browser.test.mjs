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
        'stbe', 'ruan', 'ru2', 'elmo', 'refe', 'i1l', 'geco', 'fr', 'sap', 'bl',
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
    check(find(trigger).textContent === '20' && all(menu + ' button[aria-current]').length === 20, 'overflow list count at twenty');
    check(find(menu + ' button[aria-current="true"]').textContent === find(track + ' ' + active).textContent, 'active dropdown item');
    check(!find(menu).hidden && rect(find('.catalog-desktop-detail-top')).height === before, 'dropdown is not overlaid');
    click(menu + ' .ui-inline-dropdown-options > button[aria-current]:last-child');
    check(find(menu).hidden && find(track + ' ' + active).id === 'catalog-tab-plentiful_bihorn', 'dropdown item activation');
    check(find(arrow('right')).disabled && !find(arrow('left')).disabled, 'active last tab not revealed');
    check(rect(strip).right - rect(strip.lastElementChild).right >= 1.5, 'the last tab border is clipped');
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
    check(rect(strip).right - rect(strip.lastElementChild).right >= 1.5, 'scrolling to the end clipped the last tab border');
    strip.scrollBy = nativeScroll;

    const wheel = new view.WheelEvent('wheel', { deltaY: -120, bubbles: true, cancelable: true });
    strip.dispatchEvent(wheel);
    check(strip.scrollLeft < rightEdge && wheel.defaultPrevented, 'vertical wheel did not scroll the tab strip');
    const beforeDrag = strip.scrollLeft;
    const button = find(track + ' [role="tab"]:not([aria-selected="true"])');
    const selected = find(track + ' ' + active).id;
    let capturedPointer;
    const nativeCapture = strip.setPointerCapture;
    strip.setPointerCapture = id => { capturedPointer = id; };
    const pointer = (type, x, buttons) => button.dispatchEvent(new view.PointerEvent(type, {
        pointerId: 1, pointerType: 'mouse', button: 0, buttons, clientX: x, bubbles: true
    }));
    pointer('pointerdown', 100, 1);
    pointer('pointermove', 102, 1);
    check(strip.scrollLeft === beforeDrag && !capturedPointer, 'small mouse motion started a drag');
    pointer('pointermove', 160, 1);
    check(strip.scrollLeft === beforeDrag - 60 && capturedPointer === 1, 'drag did not scroll the tab strip');
    pointer('pointerup', 160, 0);
    const mouseClick = () => button.dispatchEvent(new view.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
    mouseClick();
    check(find(track + ' ' + active).id === selected, 'drag clicked a different item');
    pointer('pointerdown', 100, 1);
    pointer('pointerup', 100, 0);
    mouseClick();
    check(find(track + ' ' + active).id === button.id, 'ordinary tab click stopped working');
    strip.setPointerCapture = nativeCapture;

    const localeUrl = view.performance.getEntriesByType('resource')
        .find(entry => new URL(entry.name).pathname === '/i18n/locale.js').name;
    const locale = await view.eval('import(' + "'" + localeUrl + "'" + ')');
    const recipe = panel + ' details[data-section="recipe"]';
    const badge = '.smith-subrecipe-badge';
    const branch = '.smith-recipe-branch';
    function checkCrafting(label, material, idea) {
        click('#catalog-tab-blueprint');
        const simpleRows = all(recipe + ' .smith-ingredient');
        const ingredientLink = find(recipe + ' .catalog-requirement-link');
        check(simpleRows.length === 1 && !find(recipe + ' ' + badge), 'simple recipe should have one flat row');
        check(ingredientLink?.textContent === idea && new URL(ingredientLink.href).searchParams.get('i') === 'id',
            'simple recipe lost its localized ingredient link');
        check(find(recipe + ' .smith-ingredient-quantity-value').textContent === '30', 'simple recipe quantity changed');
        check(find(recipe + ' .smith-ingredient-image'), 'simple recipe sprite is missing');

        click('#catalog-tab-infinite_longsword_1');
        const row = find(recipe + ' .smith-ingredient');
        const nextRow = all(recipe + ' .smith-ingredient')[1];
        const rowStyle = view.getComputedStyle(row);
        check(rowStyle.borderRadius === '0px' && rowStyle.backgroundColor === 'rgba(0, 0, 0, 0)', 'ingredient card styling remains');
        check(view.getComputedStyle(nextRow.parentElement).borderTopWidth === '1px', 'missing sibling separator');
        check(find(recipe + ' ' + badge).getAttribute('aria-expanded') === 'false', 'recipe should start collapsed');
        click(recipe + ' ' + badge);
        check(find(recipe + ' ' + badge).getAttribute('aria-expanded') === 'true', 'badge did not expand recipe');
        const nestedBadge = find(recipe + ' ' + branch + ' ' + badge);
        check(nestedBadge.querySelector('.smith-subrecipe-badge-count').textContent === '1' &&
            nestedBadge.querySelector('.smith-subrecipe-badge-label').textContent === label, 'nested badge text changed');
        check(view.getComputedStyle(nestedBadge).color ===
            view.getComputedStyle(nestedBadge.querySelector('.smith-subrecipe-badge-chevron')).color, 'badge indicator color differs');
        nestedBadge.click();
        const leaf = find(recipe + ' ' + branch + ' ' + branch + ' .smith-ingredient');
        check(leaf.querySelector('.smith-ingredient-name').textContent === material, 'deep ingredient lost its localized name');
        const positions = all(recipe + ' .smith-ingredient-quantity-value').map(quantity => rect(quantity).right);
        check(positions.every(right => Math.abs(right - positions[0]) < 1), 'ingredient quantities do not align');
        const outerBranch = find(recipe + ' ' + branch);
        const firstEntry = outerBranch.firstElementChild;
        const lastRow = outerBranch.lastElementChild.firstElementChild;
        const continuation = view.getComputedStyle(firstEntry, '::before');
        check(continuation.borderLeftWidth === '1px' && parseFloat(continuation.height) === rect(firstEntry).height,
            'vertical connector does not continue to the next sibling');
        for (const row of [firstEntry.firstElementChild, lastRow, leaf]) {
            const arm = view.getComputedStyle(row, '::after');
            check(arm.borderTopWidth === '1px' && arm.width === '15px' &&
                Math.abs(parseFloat(arm.top) - row.clientHeight / 2) <= 1, 'row connector is missing or off center');
        }
        for (const row of [lastRow, leaf]) {
            const end = view.getComputedStyle(row, '::before');
            check(end.borderLeftWidth === '1px' && Math.abs(parseFloat(end.height) - row.clientHeight / 2) <= 1,
                'vertical connector extends below the last sibling');
        }
        const icon = row => row.querySelector('.smith-ingredient-icon');
        check(rect(icon(leaf)).left > rect(icon(lastRow)).left, 'nested indentation missing');
        const recipeBody = rect(leaf.closest('.catalog-popover-body'));
        check(rect(leaf).left === recipeBody.left && rect(leaf).right === recipeBody.right,
            'nested recipe hover area does not span the section');
        click(recipe + ' ' + branch + ' ' + badge);
        click(recipe + ' ' + badge);
        check(!find(recipe + ' ' + branch), 'nested branch survived collapse');
    }

    locale.setLocale('en');
    checkCrafting('sub', 'Ironwood Log', 'Idea');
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
    checkCrafting('влож.', 'Бревно Железного Дерева', 'Идея');
    click('#catalog-tab-infinite_longsword_1');
    const count = all(recipe + ' .smith-ingredient').length;
    const ingredientName = find(recipe + ' .smith-ingredient-name');
    for (const selector of ['.smith-ingredient-name', '.smith-ingredient-quantity', '.smith-subrecipe-badge']) {
        check(view.getComputedStyle(find(recipe + ' ' + selector)).fontWeight === '400', selector + ' is bold');
    }
    check(view.getComputedStyle(ingredientName).lineHeight === view.getComputedStyle(ingredientName.parentElement).lineHeight,
        'recipe ingredient name overrides the inherited line height');
    click(recipe + ' .smith-ingredient.is-craftable');
    check(all(recipe + ' .smith-ingredient').length === count, 'clicking the row expanded the recipe');
    const ingredientLink = ingredientName.querySelector('a.ui-reference-link');
    check(ingredientLink && new URL(ingredientLink.href).searchParams.get('i') === 'thb', 'ingredient link has the wrong target');
    ingredientLink.click();
    check(find(track + ' ' + active)?.id === 'catalog-tab-thorium_bar', 'ingredient link did not open the item');
    click('#catalog-tab-thorium_bar + button');
    check(find(track + ' ' + active)?.id === 'catalog-tab-infinite_longsword_1', 'closing the ingredient did not return to its recipe');
    check(all(recipe + ' .smith-ingredient').length === count, 'clicking the link expanded the recipe');
    click(recipe + ' .smith-subrecipe-badge');
    check(all(recipe + ' .smith-ingredient').length > count, 'nested recipe unavailable');
    click(recipe + ' .smith-subrecipe-badge');
    check(all(recipe + ' .smith-ingredient').length === count, 'nested recipe button did not collapse the rows');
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
    check(all(menu + ' button[aria-current]').length === 10, 'overflow list has stale items');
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

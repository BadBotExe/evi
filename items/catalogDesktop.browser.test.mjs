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
            const value = probe();
            if (value) return value;
            await new Promise(resolve => setTimeout(resolve, 50));
        }
        throw new Error('Timed out waiting for ' + stage);
    }
    const mobile = new URLSearchParams(location.search).has('mobile');
    const frame = document.createElement('iframe');
    frame.width = mobile ? 320 : 1120;
    frame.height = mobile ? 440 : 720;
    frame.src = '/items?items=stbe,ruan,ru1,elmo,refe,a1n,i1l,geco';
    document.body.append(frame);
    const view = frame.contentWindow;
    const doc = await until(() => frame.contentDocument?.querySelector('.catalog-results li')?.ownerDocument, 'catalog');
    const find = selector => doc.querySelector(selector);
    const all = selector => [...doc.querySelectorAll(selector)];
    function click(selector) {
        const element = find(selector);
        check(element && !element.disabled, 'Click target unavailable: ' + selector);
        element.click();
    }
    const shown = selector => Boolean(find(selector)?.getClientRects().length);
    const cards = () => all('.catalog-results .catalog-card');
    const input = find('.catalog-controls .item-search');
    const search = value => {
        input.value = value;
        input.dispatchEvent(new view.Event('input', { bubbles: true }));
    };
    const localeUrl = view.performance.getEntriesByType('resource')
        .find(entry => new URL(entry.name).pathname === '/i18n/locale.js').name;
    const locale = await view.eval('import(' + "'" + localeUrl + "'" + ')');
    locale.setLocale('en');

    if (mobile) {
        check(!find('.catalog-desktop-layout'), 'desktop layout mounted on mobile');
        const selection = '.catalog-desktop-selection';
        const overlay = '.catalog-item-overlay';
        const detail = section => overlay + ' [data-section="' + section + '"]';
        check(!shown('.catalog-controls') && !shown('.catalog-mobile-filter-trigger'), 'shared list shows filters');
        check(find(selection + ' h2').textContent === 'Selected items (8)' &&
            /^Show full catalog \(\d+\)$/.test(find(selection + ' h2 + a').textContent), 'missing shared selection labels');
        check(cards().length === 8 && !find(overlay), 'mobile shared list or initial overlay changed');
        const headerTop = find(selection).getBoundingClientRect().top;
        view.scrollTo(0, 100);
        const catalogScroll = view.scrollY;
        check(catalogScroll > 0 && find(selection).getBoundingClientRect().top === headerTop, 'selection header scrolled away');
        click('.catalog-card button');
        await until(() => shown(overlay + '.ui-overlay-fullscreen'), 'mobile item overlay');
        check(!find('.catalog-popover-tabs') && find(detail('acquisition') + ' .catalog-sources li'),
            'mobile detail does not use desktop sections');
        locale.setLocale('ru');
        check(find(detail('acquisition') + ' summary')?.textContent === 'Как получить', 'mobile Russian acquisition label: ' + find(detail('acquisition') + ' summary')?.textContent);
        check(find(detail('characteristics') + ' summary').textContent === 'Характеристики', 'mobile Russian stats label');
        check(find(selection + ' h2').textContent === 'Выбранные предметы (8)', 'Russian mobile selection heading');
        click(overlay + ' .mobile-drawer-close');
        await until(() => !find(overlay) && view.history.state?.catalogItemOverlay?.index === 0, 'mobile overlay close');
        check(view.scrollY === catalogScroll && cards().length === 8, 'close did not restore the selection list');

        locale.setLocale('en');
        click('[data-catalog-item="curio_elden_monolith"]');
        const tierRow = detail('characteristics') + ' .item-popover-row-tiers';
        await until(() => find(tierRow), 'mobile curio stat tiers');
        click(tierRow);
        const tier = overlay + ' .tier-sheet.open';
        await until(() => find(tier), 'mobile tier details');
        check(!find(tier).closest('[inert]'), 'mobile tier details are inert');
        click(tier + ' .mobile-drawer-close');
        await until(() => !find(tier), 'mobile tier details close');
        check(find(tierRow), 'closing tier details dismissed the item overlay');
        click(overlay + ' > .mobile-drawer-header .mobile-drawer-close');
        await until(() => !find(overlay) && view.history.state?.catalogItemOverlay?.index === 0, 'close curio');

        const recipeCatalogScroll = view.scrollY;
        click('[data-catalog-item="infinite_longsword_1"]');
        const recipe = detail('recipe');
        const body = find(overlay + ' .mobile-drawer-body');
        const framePanel = find(overlay);
        const header = find(overlay + ' .mobile-drawer-header');
        const headerTopBeforeScroll = header.getBoundingClientRect().top;
        const initialRows = all(recipe + ' .smith-ingredient').length;
        click(recipe + ' .smith-subrecipe-badge');
        const expandedRows = all(recipe + ' .smith-ingredient').length;
        check(expandedRows > initialRows, 'mobile nested recipe did not expand');
        const collapsed = find(detail('acquisition')) ?? find(detail('characteristics'));
        check(collapsed, 'missing collapsible detail section');
        collapsed.querySelector('summary').click();
        body.scrollTop = body.scrollHeight;
        const detailScroll = body.scrollTop;
        check(body.scrollWidth === body.clientWidth, 'mobile details overflow the viewport');
        check(detailScroll > 0 && header.getBoundingClientRect().top === headerTopBeforeScroll,
            'mobile detail header scrolled with the content');
        const recipeLink = find(recipe + ' .catalog-requirement-link');
        recipeLink.click();
        check(find(overlay) === framePanel && !recipeLink.isConnected, 'recipe reference opened a nested overlay');
        check(find(overlay + ' .catalog-item-back').getAttribute('aria-label') === 'Back', 'missing Back label');
        view.history.back();
        await until(() => recipeLink.isConnected, 'browser Back to recipe');
        check(find(overlay) === framePanel && body.scrollTop === detailScroll && !collapsed.open &&
            all(recipe + ' .smith-ingredient').length === expandedRows, 'Back lost mobile detail state');
        view.history.forward();
        await until(() => !recipeLink.isConnected, 'browser Forward to referenced item');
        click(overlay + ' .mobile-drawer-close');
        await until(() => !find(overlay) && view.history.state?.catalogItemOverlay?.index === 0, 'close from referenced item');
        check(view.scrollY === recipeCatalogScroll && cards().length === 8 &&
            doc.documentElement.scrollWidth === doc.documentElement.clientWidth, 'close from a reference lost selection layout: ' +
            [view.scrollY, recipeCatalogScroll, cards().length, doc.documentElement.scrollWidth].join(', '));
        click(selection + ' a');
        await until(() => cards().length > 8, 'mobile return to full catalog');
        view.history.back();
        await until(() => cards().length === 8 && shown(selection), 'browser Back to mobile selection');
        view.history.forward();
        await until(() => cards().length > 8 && shown('.catalog-controls'), 'browser Forward to full catalog');
        search('Steam Belt');
        check(cards().length === 1, 'mobile search result count: ' + cards().length);
        click('.catalog-card button');
        check(new URLSearchParams(view.location.search).get('i') === 'stbe', 'opening an item changed the single-item URL format');
        view.history.back();
        await until(() => !find(overlay) && !new URLSearchParams(view.location.search).has('i'), 'browser Back to filtered catalog');
        check(input.value === 'Steam Belt' && cards().length === 1, 'browser Back lost mobile search');
        const trigger = '.catalog-mobile-filter-trigger';
        const chip = id => '.catalog-mobile-filter-chips [data-filter="' + id + '"]';
        check(shown(trigger), 'mobile filter trigger missing after return');
        search('Opulent Spyglass');
        check(cards().length === 1, 'mobile spyglass search result missing');
        const label = cards()[0].querySelector('.catalog-item-label').textContent;
        click(trigger);
        click('#catalog-mobile-filter-mechanic');
        click(chip('fishing'));
        check(cards().length === 1 && cards()[0].querySelector('.catalog-item-label').textContent === label,
            'mechanic changed mobile item card text');
        click(chip('fishing'));
        click('.catalog-mobile-filter-sheet .catalog-mobile-filter-reset');
        click(chip('rune'));
        click('.catalog-mobile-filter-footer button');
        search('Steam Belt');
        check(cards().length === 0, 'mobile item type did not filter the search result');
        frame.src = '/items?i=refe';
        await until(() => frame.contentDocument !== doc &&
            frame.contentDocument?.querySelectorAll('.catalog-results .catalog-card').length === 1, 'mobile single-item link');
        check(!frame.contentDocument.querySelector('.catalog-item-overlay'), 'mobile single-item link auto-opened the sheet');
        return;
    }

    const selected = '.catalog-desktop-selection';
    const panel = '.catalog-desktop-details';
    const sections = '.catalog-desktop-body';
    const card = id => '[data-catalog-item="' + id + '"]';
    const tab = id => '#catalog-tab-' + id;
    const tabs = () => all('.catalog-desktop-tabs [role="tab"]');
    const chip = id => '[data-filter="' + id + '"]';
    const category = index => '.catalog-desktop-categories button:nth-child(' + index + ')';
    const section = id => sections + ' details[data-section="' + id + '"]';

    check(cards().length === 8 && tabs().length === 8, 'legacy direct URL did not open the referenced items');
    check(find(selected + ' h2').textContent === 'Selected items (8)', 'wrong shared heading or count');
    check(!shown('.catalog-controls') && shown(panel), 'wrong shared presentation');
    check(tabs()[0].id === 'catalog-tab-steam_belt', 'direct link order changed');
    check(find(tab('steam_belt')).getAttribute('aria-selected') === 'true', 'first linked item inactive');
    check(find('.catalog-desktop-tabs').scrollWidth > find('.catalog-desktop-tabs').clientWidth, 'tabs do not overflow horizontally');
    await until(() => find(section('characteristics') + ' .item-popover-row'), 'equipment stats');
    check(all(section('acquisition') + ' li').length === 2, 'event reward or event shop missing');
    check(find(section('characteristics') + ' a.ui-contextual-link'), 'group link missing shared style');
    click(section('characteristics') + ' summary');
    check(!find(section('characteristics')).open && find(section('acquisition')).open, 'sections failed independent collapse');

    click(tab('rune_ang'));
    check(all('.catalog-source-requirements').length === 2, 'rune fusion alternatives missing');
    click(tab('runeword_1'));
    check(all('.catalog-source-requirements a').length >= 3, 'runeword component links missing');
    click('.catalog-source-requirements a');
    check(tabs().length === 9, 'item reference did not open a new tab');
    click(tab('curio_elden_monolith'));
    await until(() => find(section('characteristics') + ' .item-popover-row'), 'curio stats');
    check(find(section('characteristics') + ' .item-popover-row-tiers'), 'curio tiers missing');
    click(tab('reforge_feather'));
    check(find(sections + ' .catalog-desktop-description')?.textContent.includes('legendary trinket'), 'general item description missing');
    check(!find(section('characteristics')), 'empty stats section shown');
    click(tab('generous_cornucopia'));
    await until(() => all('.item-popover-bonus-section').length > 1, 'random characteristics groups');
    click(tab('act1_nightmare_card'));
    const detailScroll = find(sections);
    const detailHeader = find('.catalog-desktop-detail-top');
    const detailTop = detailHeader.getBoundingClientRect().top;
    check(find(section('acquisition') + ' .catalog-sources'), 'card sources missing');
    detailScroll.scrollTop = detailScroll.scrollHeight;
    check(detailScroll.scrollTop > 0 && detailHeader.getBoundingClientRect().top === detailTop, 'long acquisition did not scroll independently');
    click(tab('infinite_longsword_1'));
    const recipe = section('recipe');
    const originalRows = all(recipe + ' .smith-ingredient').length;
    click(recipe + ' .smith-subrecipe-badge');
    check(all(recipe + ' .smith-ingredient').length > originalRows, 'nested recipe did not expand');
    click(tab('steam_belt'));
    check(!find(section('characteristics')).open, 'section state lost on tab switch');
    click(tab('infinite_longsword_1'));
    check(all(recipe + ' .smith-ingredient').length > originalRows, 'nested recipe state lost on tab switch');
    click(recipe + ' summary');
    check(!find(recipe).open, 'recipe did not collapse before leaving');
    const strip = find('.catalog-desktop-tabs');
    strip.scrollLeft = 0;
    click('.app-nav-link[data-shell-route="about"]');
    await until(() => view.location.pathname === '/' && !shown('.catalog-desktop-layout'), 'navigation away from the catalog');
    click('.app-nav-link[data-shell-route="catalog"]');
    await until(() => shown(panel) && find(recipe), 'catalog restored from the menu');
    check(find(tab('infinite_longsword_1')).getAttribute('aria-selected') === 'true' &&
        !find(recipe).open && strip.scrollLeft === 0, 'catalog lost the active tab, collapsed section or strip position');
    click(recipe + ' summary');
    check(all(recipe + ' .smith-ingredient').length > originalRows, 'catalog lost nested recipe state during navigation');

    locale.setLocale('ru');
    check(find(selected + ' h2').textContent === 'Выбранные предметы (8)', 'Russian direct link heading');
    check(/^Показать весь каталог \(\d+\)$/.test(find(selected + ' a').textContent), 'Russian full catalog link');
    check(find(recipe + ' summary').textContent === 'Крафт', 'Russian recipe heading');
    locale.setLocale('en');
    const count = Number(find(selected + ' a').textContent.match(/\d+/)[0]);
    click(selected + ' a');
    await until(() => shown('.catalog-controls') && cards().length === count, 'full catalog');
    check(tabs().length === 9 && view.location.search === '', 'return lost tabs or retained shared URL');
    view.history.back();
    await until(() => shown(selected) && cards().length === 8, 'history back to selection');
    view.history.forward();
    await until(() => shown('.catalog-controls') && cards().length === count, 'history forward to catalog');

    const left = find('.catalog-desktop-list');
    const listScroll = find('.catalog-desktop-list .catalog-desktop-scroll');
    const fullWidth = find('.catalog-desktop-layout').clientWidth;
    const initialWidth = left.clientWidth;
    const divider = find('.catalog-desktop-divider');
    divider.dispatchEvent(new view.KeyboardEvent('keydown', { key: 'ArrowRight' }));
    check(left.clientWidth > initialWidth, 'separator keyboard resize failed');

    const resized = left.clientWidth;
    const nativeCapture = divider.setPointerCapture;
    divider.setPointerCapture = () => {};
    divider.dispatchEvent(new view.PointerEvent('pointerdown', { button: 0, pointerId: 1, clientX: 100 }));
    divider.dispatchEvent(new view.PointerEvent('pointermove', { pointerId: 1, clientX: 160 }));
    divider.dispatchEvent(new view.PointerEvent('lostpointercapture', { pointerId: 1 }));
    divider.setPointerCapture = nativeCapture;
    check(left.clientWidth === resized + 60, 'separator drag did not resize the layout');
    listScroll.scrollTop = 320;
    const listTop = listScroll.scrollTop;
    click('.catalog-desktop-detail-top .catalog-desktop-bar > .ui-button-close');
    check(!shown(panel), 'details visible after closing panel');
    check(left.clientWidth === fullWidth, 'catalog width: ' + left.clientWidth + ' of ' + fullWidth);
    check(listScroll.scrollTop === listTop, 'catalog scroll: ' + listScroll.scrollTop + ' vs ' + listTop);
    click('.catalog-reopen-items');
    check(shown(panel) && left.clientWidth === resized + 60 && tabs().length === 9, 'reopen lost width or tabs');
    click(card('steam_belt'));
    check(tabs().length === 9 && find(tab('steam_belt')).getAttribute('aria-selected') === 'true', 'existing tab duplicated');
    click(tab('steam_belt') + ' + button');
    check(tabs().length === 8 && tabs().some(tab => tab.getAttribute('aria-selected') === 'true'), 'closing active tab did not pick another item');
    while (tabs().length && shown(panel)) {
        const active = find('.catalog-desktop-tabs [aria-selected="true"]');
        click('#' + active.id + ' + button');
    }
    check(!shown(panel), 'closing last tab did not hide details');

    click(chip('gear'));
    click(chip('rune'));
    check(find(category(1)).textContent === 'Types (2)', 'type multi-select count missing');
    click(category(2));
    click(chip('event'));
    click(chip('rune'));
    check(find(category(2)).textContent === 'Mechanics (2)', 'mechanic multi-select count missing');
    click(category(1));
    check(find(chip('gear')).getAttribute('aria-pressed') === 'true' &&
        find(chip('rune')).getAttribute('aria-pressed') === 'true', 'switching category lost selections');
    search('Steam Belt');
    check(cards().length === 1 && find(card('steam_belt')), 'search and multi-select filters did not intersect: ' +
        cards().slice(0, 8).map(card => card.textContent).join(', ') + ' / ' + input.value);
    check(find(chip('rune')).textContent.endsWith(' 0') && !find(chip('rune')).disabled, 'selected zero-count filter cannot be removed');
    check(find(chip('curio')).disabled, 'unselected zero-count filter enabled');
    click(card('steam_belt'));
    click('.catalog-desktop-detail-top .catalog-desktop-bar > .ui-button-close');
    check(input.value === 'Steam Belt' && cards().length === 1 &&
        find(category(2)).textContent === 'Mechanics (2)', 'panel action reset catalog state');
    click('.catalog-reopen-items');
    const filterUrl = new URL(view.location.href);
    check(filterUrl.searchParams.has('t') && filterUrl.searchParams.has('m'), 'compatible filter parameters missing');
    click(section('characteristics') + ' a.ui-contextual-link');
    await until(() => view.location.pathname === '/bonuses', 'bonus group navigation');
    view.history.back();
    await until(() => !find('.item-catalog').classList.contains('shell-hidden') &&
        find(category(2)).textContent === 'Mechanics (2)' && shown(panel), 'history restores multiple filters');
    check(find(category(1)).textContent === 'Types (2)' && input.value === 'Steam Belt' &&
        cards().length === 1, 'history lost type selections or search');
    click('.app-nav-link[data-shell-route="about"]');
    await until(() => view.location.pathname === '/' && !shown('.catalog-desktop-layout'), 'filters navigation away');
    click('.app-nav-link[data-shell-route="catalog"]');
    await until(() => shown(panel) && find(category(2)).textContent === 'Mechanics (2)', 'menu restores multiple filters');
    check(find(category(1)).textContent === 'Types (2)' && input.value === 'Steam Belt' &&
        cards().length === 1, 'menu navigation lost type selections or search');
    click(chip('rune'));
    check(find(chip('rune')).disabled, 'removed zero-count filter did not disable');
    click('.catalog-desktop-reset');
    check(input.value === '' && cards().length === count && find(category(1)).textContent === 'Types', 'reset did not clear search and filters');
    search('Opulent Spyglass');
    const spyglassLabel = card('curio_opulent_spyglass') + ' .catalog-item-label';
    const label = find(spyglassLabel).textContent;
    click(category(2));
    click(chip('fishing'));
    check(cards().length === 1 && find(spyglassLabel)?.textContent === label, 'mechanic changed desktop item card text');
    click(card('curio_opulent_spyglass'));
    click('.catalog-desktop-tabbar .ui-dropdown-trigger');
    const closeAll = find('.catalog-close-all-tabs');
    const keepCurrent = find('.catalog-keep-current-tab');
    check(shown('.catalog-keep-current-tab') && keepCurrent.textContent === 'Keep current tab' &&
        keepCurrent.previousElementSibling.matches('hr') && closeAll.previousElementSibling === keepCurrent,
        'tab actions should be grouped below one separator');
    check(shown('.catalog-close-all-tabs') && closeAll.textContent === 'Close all tabs' &&
        !closeAll.querySelector('svg') &&
        view.getComputedStyle(closeAll, '::before').content === 'none', 'close-all action should use only its text label');
    closeAll.click();
    check(!shown(panel) && tabs().length === 0 && !shown('.catalog-reopen-items') && left.clientWidth === fullWidth,
        'close-all left tabs or a visible details panel');
    check(input.value === 'Opulent Spyglass' && cards().length === 1 && find(chip('fishing')).getAttribute('aria-pressed') === 'true',
        'close-all reset catalog filters or search');

    frame.src = '/items?i=refe';
    await until(() => frame.contentDocument !== doc &&
        frame.contentDocument?.querySelector('.catalog-desktop-selection h2')?.textContent === 'Selected items (1)', 'single-item direct link');
    check(frame.contentDocument.querySelectorAll('.catalog-desktop-tabs [role="tab"]').length === 1, 'single-item URL opened extra tabs');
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
            if (pathname === '/catalog-browser-test') {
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
    const url = 'http://127.0.0.1:' + server.address().port + '/catalog-browser-test' + (mobile ? '?mobile' : '');
    const { stdout } = await promisify(execFile)(browser, [
        '--headless', '--disable-gpu', '--no-sandbox', '--disable-background-networking',
        '--disable-extensions', '--no-first-run', '--dump-dom', '--virtual-time-budget=22000', url
    ], { encoding: 'utf8', timeout: 35000, windowsHide: true });
    const outcome = stdout.match(/<body data-result="([^"]*)"/)?.[1];
    assert.equal(outcome, 'passed', outcome ?? 'Missing browser test result');
}

test('desktop catalog filters, dock, complex details, and links', { timeout: 40000 }, t => runBrowser(t, false));
test('mobile catalog uses the fullscreen details and preserves filters and direct links',
    { timeout: 40000 }, t => runBrowser(t, true));


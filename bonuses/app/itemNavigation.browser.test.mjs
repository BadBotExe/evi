import { runBrowserHarness } from '../../scripts/browserTestRuntime.js';
import { localizeBrowserTestAssets, readBrowserTestAsset } from '../../scripts/browserTestAssets.js';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { extname, join, relative, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const textTypes = new Map([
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
    function checkResourceIconLayout(row) {
        const icon = row.querySelector('th svg, th img')?.getBoundingClientRect();
        const label = row.querySelector('th .ui-panel-with-icon > span')?.getBoundingClientRect();
        check(icon && label && icon.width === 24 && icon.height === 24, 'resource icon has the shared row-icon size');
        check(label.left > icon.right
            && Math.abs((icon.top + icon.bottom) / 2 - (label.top + label.bottom) / 2) <= 1,
            'resource icon and label are on the same line and vertically centered');
    }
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
    const limits = Object.fromEntries(findAll('.item-section-panel [data-resource]').map(row =>
        [row.dataset.resource, row.querySelector('td').textContent.trim()]));
    check(limits.idea === '10,000,000' && limits.blueprint === '500,000'
        && limits.runic_blueprint === '200,000' && limits.sun_scroll === '50,000',
        'Production shows all four limits directly: ' + Object.entries(limits).join(', '));
    for (const row of findAll('.item-section-panel [data-resource]')) {
        const numeric = row.querySelector('td');
        check(['right', 'end'].includes(view.getComputedStyle(numeric).textAlign), 'production limit is right aligned');
        check(row.querySelector('th svg image, th img') != null, 'production resource displays its game sprite');
        if (row.getClientRects().length) checkResourceIconLayout(row);
    }
    for (const [label, resource] of [['Idea', 'idea'], ['Blueprint', 'blueprint'],
        ['Runic Blueprint', 'runic_blueprint'], ['Sun Scroll', 'sun_scroll']]) {
        chip(label).click();
        await until(() => chip(label).classList.contains('active'), label + ' filter selection');
        const filteredLimits = findAll('.item-browser .item-section-panel [data-resource]');
        check(filteredLimits.length === 1 && filteredLimits[0].dataset.resource === resource,
            label + ' filter shows only its production limit');
    }
    chip('All').click();
    await until(() => findAll('.item-browser .item-section-panel [data-resource]').length === 4,
        'All restores all production limits');
    check(expanded(progress), 'Progress retains its open state when selecting another view');
    await select(upgrades, 'e');
    const miningUpgrade = findAll('.item-grid .item-card').find(card =>
        card.querySelector('.item-popover-name')?.textContent.trim() === 'Mining Industries');
    check(miningUpgrade, 'Mining Industries card is rendered');
    const expectedLevels = new Map([
        ['Mining Industries', 190], ['Johnny Treeman', 190], ['Smelting Patterns', 197],
        ['Combat Experience', 197], ['Bonfire Prototyping', 189], ['Pet Training', 189], ['Gold Research', 180]
    ]);
    const upgradePrice = '.price-breakdown-popover-content';
    for (const [name, level] of expectedLevels) {
        const card = findAll('.item-grid .item-card').find(item =>
            item.querySelector('.item-popover-name')?.textContent.trim() === name);
        const header = card?.querySelector('.item-popover-header');
        check(header && !header.textContent.includes('Max Level') && !header.textContent.includes('Storage Capacity'),
            name + ' uses the standard item card header');
        card.querySelector('.item-enhancement-badge').click();
        await until(() => find(upgradePrice + ' .item-popover-type'), name + ' price header');
        check(find(upgradePrice + ' .item-popover-type').textContent.trim() === 'Max Level: ' + level,
            name + ' price header shows its maximum level');
        find(upgradePrice + ' .popover-close').click();
        await until(() => !find(upgradePrice), name + ' price popover closes');
    }
    disclosure(bonfire).click();
    await until(() => expanded(bonfire), 'Bonfire expansion');
    check(activeId() === upgrades && expanded(engineer), 'multiple branches can be open');
    await select(ash, 'ba');
    disclosure(bonfire).click();
    check(activeId() === ash && expanded(bonfire), 'active Bonfire branch remains expanded');
    await select('type:camp_production', 'cp');
    const townHall = findAll('.item-grid .item-card').find(card =>
        card.querySelector('.item-popover-name')?.textContent.trim() === 'Town Hall - Grey Bream');
    check(townHall, 'Camp shows the Town Hall fish upgrade');
    townHall.querySelector('.item-enhancement-badge').click();
    const price = '.price-breakdown-popover-content';
    await until(() => find(price + ' .price-breakdown-cost-amount')?.textContent.trim() === '1 kg',
        'the first Town Hall fish upgrade costs 1 kg');
    const formula = findAll(price + ' .price-breakdown-tab').find(tab => tab.textContent.trim() === 'Formula');
    formula.click();
    await until(() => find(price + ' .price-breakdown-cost-formula-amount')?.textContent.trim().endsWith('kg'),
        'fish upgrade formula has a kilogram unit');
    find(price + ' .popover-close').click();

    await select('type:base_stats', 'i');
    check(findAll('.item-browser .item-grid').length === 1 &&
        findAll('.item-browser .item-card').length === 13 &&
        findAll('.item-browser .item-section-header').length === 0,
        'Base Stats displays all thirteen cards in a single grid without category headings');
    chip('Character').click();
    await until(() => activeId() === 'type:base_stats/category:base_stats_character', 'Base Stats Character filter');
    check(findAll('.item-browser .item-card .item-popover-name').map(node => node.textContent.trim()).join('|') === 'Character|Combat Stats',
        'Character filter displays both character cards');
    chip('Camp').click();
    await until(() => activeId() === 'type:base_stats/category:base_stats_camp', 'Base Stats Camp filter');
    check(findAll('.item-browser .item-card').length === 1 &&
        find('.item-browser .item-popover-name').textContent.trim() === 'Camp',
        'Base Stats grid respects the category filter');
    chip('All').click();
    await until(() => findAll('.item-browser .item-card').length === 13, 'Base Stats All filter');

    frame.width = 400;
    await until(() => !find(nav)?.getClientRects().length && find('.mobile-bonus-wrap')?.getClientRects().length,
        'existing mobile item selector');
    await until(() => findAll('.mobile-item-browser .item-card').length === 13, 'Base Stats cards on mobile');
    check(findAll('.mobile-item-browser .item-grid').length === 1 &&
        findAll('.mobile-item-browser .item-section-header').length === 0,
        'Mobile Base Stats uses a single grid without category headings');
    frame.src = '/bonuses?v=i&iy=ep';
    await until(() => findAll('.mobile-item-browser .item-section-panel [data-resource]')
        .filter(row => row.getClientRects().length).length === 4, 'production limits visible on mobile');
    const mobileRows = findAll('.mobile-item-browser .item-section-panel [data-resource]');
    check(mobileRows.every(row => row.querySelector('th svg image, th img') &&
        ['right', 'end'].includes(view.getComputedStyle(row.querySelector('td')).textAlign)),
        'mobile production limits have item artwork and right-aligned values');
    for (const resource of mobileRows) checkResourceIconLayout(resource);
    frame.src = '/bonuses?v=i&iy=e';
    await until(() => findAll('.mobile-item-browser .item-popover-header')
        .some(header => header.getClientRects().length && header.textContent.includes('Mining Industries')),
        'engineering upgrade cards are visible on mobile');
    check(findAll('.mobile-item-browser .item-popover-header').every(header =>
        !header.textContent.includes('Max Level') && !header.textContent.includes('Storage Capacity')),
        'mobile upgrades use the standard item card header');
}

const harness = '<!doctype html><meta charset="utf-8"><body data-result="pending"><script type="module">' +
    'try { await (' + browserScenario + ')(); document.body.dataset.result = "passed"; }' +
    'catch (error) { document.body.dataset.result = error.message; }</script>';

test('Mechanics desktop sidebar syncs selection, disclosure, locale and browser history', { timeout: 50000 }, async t => {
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
        return new Promise(resolveClose => server.close(resolveClose));
    });
    const url = 'http://127.0.0.1:' + server.address().port + '/item-navigation-test';
    await runBrowserHarness(t, url, 1500, 800);
});

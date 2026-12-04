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
    frame.src = '/items?i=grbr,fr,ruan,geco,i1l,elmo,hk,yefe,pc,sp2,fs,i1g,orch,mi,lu,ucp';
    document.body.append(frame);
    const view = frame.contentWindow;
    const find = selector => frame.contentDocument?.querySelector(selector);
    const shown = selector => Boolean(find(selector)?.getClientRects().length);
    const style = element => view.getComputedStyle(element);
    const panel = '.catalog-desktop-details';
    const acquisition = panel + ' details[data-section="acquisition"]';
    const sourceLink = acquisition + ' .catalog-source-heading a';

    function checkTextSizes(root, label) {
        const doc = root.ownerDocument;
        const minimum = parseFloat(style(doc.documentElement).fontSize) * 0.95;
        const text = doc.createTreeWalker(root, view.NodeFilter.SHOW_TEXT);
        const undersized = new Set();
        for (let node = text.nextNode(); node; node = text.nextNode()) {
            const parent = node.parentElement;
            if (!node.textContent.trim() || !parent.getClientRects().length || parent.closest('svg')) continue;
            const size = parseFloat(style(parent).fontSize);
            if (size + 0.01 < minimum) undersized.add(node.textContent.trim().slice(0, 30) + ': ' + size);
        }
        check(!undersized.size, label + ' has text below 0.95rem: ' + [...undersized].join(', '));
    }

    function checkSource(key) {
        const link = find(sourceLink);
        const css = style(link);
        const target = new URL(link.href);
        check(link.classList.contains('ui-contextual-link') && css.color === 'rgb(155, 197, 255)',
            'source link lacks the shared blue style: ' + key);
        check(css.fontWeight === '400' && css.textDecorationLine === 'none', 'source link weight or underline: ' + key);
        check(view.getComputedStyle(link, '::after').content.includes('\u2192'), 'source link lacks the shared arrow: ' + key);
        link.focus();
        check(style(link).textDecorationLine === 'none', 'source link was underlined on keyboard focus');
        link.blur();
        check(target.pathname === '/cards' && target.searchParams.get('c') === key &&
            target.searchParams.get('t') === 'd' && link.hasAttribute('data-shell-link'), 'source destination changed: ' + key);
        check(find(panel + ' .ui-location-label') && find(panel + ' .catalog-source-difficulty'),
            'source badge or difficulty missing: ' + key);
        checkTextSizes(find('.item-catalog'), 'acquisition ' + key);
    }

    await until(() => shown(sourceLink), 'pond acquisition');
    checkSource('ps');
    const sourceStyle = style(find(sourceLink));
    const dropColor = sourceStyle.color;
    find('#catalog-tab-orange_chroma').click();
    const riftLinks = [...frame.contentDocument.querySelectorAll(panel + ' .catalog-acquisition a[href="/bonuses?v=i&iy=hg"]')];
    check(riftLinks.length === 2, 'missing Orange Chroma rift links');
    for (const link of riftLinks) {
        check(link.classList.contains('ui-contextual-link') && style(link).color === dropColor &&
            style(link).textDecorationLine === 'none' && style(link).fontWeight === '400' &&
            view.getComputedStyle(link, '::after').content.includes('\u2192'), 'rift link differs from source navigation style');
    }
    find('#catalog-tab-pet_mimic').click();
    const monthly = [...frame.contentDocument.querySelectorAll(panel + ' .catalog-source-group')]
        .find(group => group.firstElementChild.textContent === 'Monthly Rewards');
    check(monthly && [...monthly.querySelectorAll('.catalog-source-row')].map(row => row.textContent).join(', ') ===
        'Jun 2026, Dec 2026', 'monthly rewards should have their own heading and date-only entries');
    find('#catalog-tab-fruit').click();
    checkSource('gn');
    check(!find(acquisition + ' .catalog-source-group'), 'standalone combat source was grouped');

    find('#catalog-tab-yellow_feather').click();
    const combat = find(acquisition + ' .catalog-source-group');
    check(combat?.firstElementChild.textContent === 'Combat', 'repeated drops lack their semantic group header');
    check(combat.querySelectorAll('.catalog-source-heading a[data-shell-link]').length === 4 &&
        combat.querySelectorAll('.ui-location-label').length === 4 &&
        combat.querySelectorAll('.catalog-source-difficulty').length === 4, 'grouped combat lost acquisition details');

    find('#catalog-tab-hunting_key').click();
    const hunterList = acquisition + ' .catalog-sources';
    const group = hunterList + ' > .catalog-source-group';
    const hunterQuests = group + ':last-child';
    const groupTexts = () => [...frame.contentDocument.querySelectorAll(hunterQuests + ' .ui-bulleted-list > li')]
        .map(row => row.textContent.trim());
    check(find(hunterQuests + ' h3')?.textContent === 'Quests', 'English quest heading missing');
    check(groupTexts().join('|') === 'Use Hourglass to skip time|Loot Fire Essence from Fire Elementals|' +
        'Reach Character Level 60|Reach Character Level 70', 'English quest labels retain prefixes or are out of order');
    const localeUrl = view.performance.getEntriesByType('resource')
        .find(entry => new URL(entry.name).pathname === '/i18n/locale.js').name;
    const locale = await view.eval('import(' + "'" + localeUrl + "'" + ')');
    locale.setLocale('ru');
    find('#catalog-tab-pet_mimic').click();
    const monthlyDates = [...frame.contentDocument.querySelectorAll(panel + ' .catalog-source-group .catalog-source-row')]
        .map(row => row.textContent);
    check(monthlyDates.includes('Июнь 2026') && monthlyDates.includes('Декабрь 2026'),
        'Russian monthly reward dates should begin with a capital letter');
    find('#catalog-tab-hunting_key').click();
    check(find(hunterQuests + ' h3')?.textContent === 'Задания', 'Russian quest heading missing');
    check(groupTexts().join('|') === 'Используй песочные часы|Собери огненную эссенцию с огненных элементалей|' +
        'Достигни 60-го уровня персонажа|Достигни 70-го уровня персонажа', 'Russian quest labels retain prefixes or are out of order');
    const topRows = [...find(hunterList).children];
    check(topRows.length === 3 && topRows[0].textContent === 'Магазин гильдии' &&
        topRows[1].querySelector('h3')?.textContent === 'Награды' && !topRows[0].querySelector('h3') &&
        [...topRows[1].querySelectorAll('li')].map(row => row.textContent).join('|') ===
            'Награда за ежедневные задания|Частая награда игровых событий', 'Hunter Key reward grouping changed');
    check(style(find(group + ' .ui-bulleted-list')).listStyleType === 'none' &&
        style(find(group + ' .ui-bulleted-list > li')).display === 'grid', 'grouped sources should use flat, markerless rows');
    check(style(find(group + ' h3')).borderTopWidth === '1px', 'group after standalone sources needs a divider');
    checkTextSizes(find('.item-catalog'), 'grouped sources');

    find('#catalog-tab-fate_spiral').click();
    const questGroup = [...frame.contentDocument.querySelectorAll(group)]
        .find(entry => entry.firstElementChild.textContent === 'Задания');
    check(questGroup?.querySelectorAll('li').length === 2 &&
        !questGroup.querySelector('.ui-location-label') &&
        questGroup.textContent.includes('Открой сундук диковинок в городе акта 3'), 'quest group lost instructions or repeats the town badge');

    find('#catalog-tab-party_dungeons_chestplate').click();
    check(find(group + ' h3')?.textContent === 'Магазин события', 'repeated shops must use their common source name');
    const groupHeading = find(group + ' h3');
    const groupStyle = style(groupHeading);
    const rootStyle = style(groupHeading.ownerDocument.documentElement);
    check(groupHeading.classList.contains('item-popover-bonus-section') && groupStyle.fontSize === rootStyle.fontSize &&
        groupStyle.fontWeight === '600' && groupStyle.letterSpacing === 'normal' && groupStyle.textTransform === 'none',
        'acquisition headings should use the shared item subsection typography');
    check(groupStyle.borderTopWidth === '0px', 'first source group must not have a top divider');
    const russianEvents = 'Групповые подземелья 2026|Хэллоуин 2026|Праздник урожая 2026';
    check(groupTexts().join('|') === russianEvents, 'shop rows must contain only their events');
    find('#catalog-tab-pet_spiney').click();
    check(find(group + ' h3')?.textContent === 'Награда за событие' &&
        groupTexts().join('|') === russianEvents, 'grouping by source ID must also work for rewards');
    locale.setLocale('en');
    find('#catalog-tab-party_dungeons_chestplate').click();
    check(find(group + ' h3')?.textContent === 'Event Shop' &&
        groupTexts().join('|') === 'Party Dungeons 2026|Halloween Event 2026|Harvest Event 2026', 'English event shop group');

    find('#catalog-tab-rune_ang').click();
    const ingredient = find(panel + ' .catalog-requirement-link');
    check(ingredient && style(ingredient).textDecorationStyle === 'dotted' &&
        !ingredient.classList.contains('ui-contextual-link'), 'item reference styling changed');
    checkTextSizes(find('.item-catalog'), 'rune fusion');
    const characteristics = panel + ' details[data-section="characteristics"]';
    const adjacentStats = characteristics + ' .item-popover-row + .item-popover-row';
    find('#catalog-tab-sunstone_chestplate').click();
    await until(() => shown(adjacentStats), 'Sunstone Chestplate stats');
    const chestplateRow = find(adjacentStats);
    const chestplateStyle = style(chestplateRow);
    const chestplatePadding = chestplateStyle.paddingBlock;
    const statRowMinimum = chestplateStyle.minBlockSize;
    const chestplateAlignment = chestplateStyle.alignItems;
    const chestplateDivider = view.getComputedStyle(chestplateRow, '::before');
    const dividerColor = chestplateDivider.borderTopColor;
    check(chestplateDivider.content !== 'none' && chestplateDivider.borderTopWidth === '1px', 'missing chestplate row divider');
    for (const id of ['generous_cornucopia', 'luminor']) {
        find('#catalog-tab-' + id).click();
        await until(() => shown(characteristics + ' .item-popover-bonus-section'), 'random characteristic groups for ' + id);
        const headings = [...frame.contentDocument.querySelectorAll(characteristics + ' .item-popover-bonus-section')];
        check(headings.length > 1, 'expected multiple characteristic groups: ' + id);
        const adjacentRow = find(adjacentStats);
        const divider = view.getComputedStyle(adjacentRow, '::before');
        check(style(adjacentRow).paddingBlock === chestplatePadding && style(adjacentRow).alignItems === chestplateAlignment &&
            divider.content !== 'none' && divider.borderTopWidth === '1px' && divider.borderTopColor === dividerColor,
            'trinket rows do not match ungrouped stat rows: ' + id);
        const summary = headings[0].closest('details').querySelector('summary');
        const description = find(panel + ' .item-popover-description');
        check(description && style(description).padding === '0px 0px 8px' &&
            style(description).borderTopWidth === '0px' && style(description).borderBottomWidth === '2px',
            'description spacing or borders do not match the stats section');
        check(headings[0].previousElementSibling?.classList.contains('item-popover-row'), 'missing random bonus summary');
        for (const heading of headings) {
            const css = style(heading);
            const row = heading.nextElementSibling;
            const label = row.querySelector('.item-popover-bonus-label');
            const value = row.querySelector('.item-popover-bonus-val');
            check(css.color === 'rgb(230, 200, 136)' && css.fontWeight === '600' &&
                Number(css.fontWeight) < Number(style(summary).fontWeight) && css.textTransform === 'none' &&
                css.backgroundColor === 'rgba(0, 0, 0, 0)' && css.marginBottom === '8px', 'incorrect group heading style');
            const rowBounds = row.getBoundingClientRect();
            const bodyBounds = row.closest('.catalog-popover-body').getBoundingClientRect();
            check(rowBounds.left === bodyBounds.left && rowBounds.right === bodyBounds.right,
                'stat row hover area does not span the section');
            check(heading.getBoundingClientRect().left === label.getBoundingClientRect().left &&
                value.getBoundingClientRect().right === rowBounds.right - 12, 'stat row alignment changed');
            check(css.borderTopColor === 'rgb(120, 102, 64)' && css.borderTopWidth === '1px' &&
                css.marginTop === '16px' && css.paddingTop === '12px', 'incorrect divider or group spacing');
        }
        checkTextSizes(find('.item-catalog'), 'characteristics');
    }
    find('#catalog-tab-curio_elden_monolith').click();
    const tierRow = panel + ' .item-popover-row-tiers';
    await until(() => shown(tierRow), 'curio tier row');
    find(tierRow).click();
    await until(() => shown('#tier-popover'), 'curio tier popover');
    checkTextSizes(find('#tier-popover'), 'curio tiers');
    find('#tier-popover .popover-close').click();
    find('#catalog-tab-infinite_gloves_1').click();
    await until(() => shown(tierRow), 'gear tier row');
    find(tierRow).click();
    const gearLabels = () => [...frame.contentDocument.querySelectorAll('#tier-popover .tier-popover-cell .detail-lbl')]
        .map(row => row.firstChild.textContent.trim());
    await until(() => gearLabels().length === 16, 'gear tiers 0 through 15');
    check(gearLabels().every((label, index) => label === 'Tier ' + index), 'English gear tier labels changed');
    locale.setLocale('ru');
    await until(() => gearLabels()[0] === 'Тир 0', 'Russian gear tier labels');
    check(gearLabels().length === 16 && gearLabels().every((label, index) => label === 'Тир ' + index),
        'Russian gear tier labels mix tiers and levels');
    locale.setLocale('en');
    find('#tier-popover .popover-close').click();
    find('#catalog-tab-infinite_longsword_1').click();
    const recipe = panel + ' .smith-subrecipe-badge';
    await until(() => shown(recipe), 'nested recipe');
    const ingredientRow = find(recipe).closest('.smith-ingredient');
    check(style(ingredientRow).minBlockSize === statRowMinimum, 'crafting and stat rows have different base heights');
    find(recipe).click();
    checkTextSizes(find('.item-catalog'), 'crafting');
    find('.catalog-desktop-selection a').click();
    await until(() => shown('.catalog-desktop-chips'), 'full catalog');
    const rootFont = parseFloat(style(frame.contentDocument.documentElement).fontSize);
    const found = find('.catalog-count span');
    check(Math.abs(parseFloat(style(found).fontSize) - rootFont * 0.95) < 0.01, 'result counter is not 0.95rem');
    checkTextSizes(find('.item-catalog'), 'full catalog');

    find('[data-catalog-item="grey_bream"]').click();
    const desktopSource = find(sourceLink);
    const desktopStyle = style(desktopSource);
    const sourceAppearance = [desktopStyle.fontWeight, desktopStyle.color, view.getComputedStyle(desktopSource, '::after').content];
    const sourceHref = desktopSource.getAttribute('href');
    desktopSource.click();
    await until(() => view.location.pathname === '/cards', 'navigation to pond drop table');

    frame.width = 390;
    frame.src = '/items?i=grbr,hk';
    await until(() => shown('.catalog-card button') && !find('.catalog-desktop-layout'), 'mobile catalog');
    find('.catalog-card button').click();
    const overlay = '.catalog-item-overlay';
    const mobileSource = overlay + ' .catalog-source-heading a.ui-contextual-link';
    await until(() => shown(mobileSource), 'mobile source link');
    const link = find(mobileSource);
    check([style(link).fontWeight, style(link).color, view.getComputedStyle(link, '::after').content].join('|') ===
        sourceAppearance.join('|') && link.getAttribute('href') === sourceHref, 'mobile source link differs from desktop');
    find(overlay + ' > .mobile-drawer-header .mobile-drawer-close').click();
    await until(() => !find(overlay) && view.history.state?.catalogItemOverlay?.index === 0, 'return to selection');
    find('[data-catalog-item="hunting_key"]').click();
    const mobileList = overlay + ' .catalog-sources';
    await until(() => find(mobileList)?.children.length === 3, 'mobile Hunter Key source groups');
    const groups = [...find(mobileList).querySelectorAll('.catalog-source-group')];
    check(groups.length === 2 && groups[0].querySelectorAll('li').length === 2 &&
        groups[1].querySelector('h3')?.textContent === 'Quests' && groups[1].querySelectorAll('li').length === 4 &&
        groups[1].querySelector('li').textContent === 'Use Hourglass to skip time', 'mobile source groups differ from desktop');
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
            if (pathname === '/catalog-acquisition-typography-browser-test') {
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
    const url = 'http://127.0.0.1:' + server.address().port + '/catalog-acquisition-typography-browser-test';
    const { stdout } = await promisify(execFile)(browser, [
        '--headless', '--disable-gpu', '--no-sandbox', '--disable-background-networking',
        '--disable-extensions', '--no-first-run', '--window-size=1700,900', '--dump-dom', '--virtual-time-budget=22000', url
    ], { encoding: 'utf8', timeout: 35000, windowsHide: true });
    const outcome = stdout.match(/<body data-result="([^"]*)"/)?.[1];
    assert.equal(outcome, 'passed', outcome ?? 'Missing browser test result');
}

test('catalog shares acquisition link styles and keeps desktop text at 0.95rem or above', { timeout: 40000 }, runBrowser);

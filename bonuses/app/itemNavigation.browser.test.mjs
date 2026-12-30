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
    const { expectedRu } = await import('/i18n/fixtures-ru.js');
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
    const navigationRowStyle = ['fontSize', 'fontWeight', 'paddingLeft', 'minHeight', 'color'].map(property => buttonStyle[property]);
    const submenuStyle = view.getComputedStyle(active().closest('.item-sidebar-submenu'));
    const navigationSubmenuStyle = ['marginInlineStart', 'paddingInlineStart', 'borderInlineStart'].map(property => submenuStyle[property]);
    const headingStyle = view.getComputedStyle(find(nav + ' .item-sidebar-heading'));
    const navigationHeadingStyle = ['fontSize', 'fontWeight', 'paddingBlockStart', 'color', 'borderBlockEnd'].map(property => headingStyle[property]);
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
    await until(() => selection(rogue).textContent.includes(expectedRu.itemNavigationbrowsertest1) &&
        findAll(nav + ' .item-sidebar-heading').some(node => node.textContent === expectedRu.itemNavigationbrowsertest2), 'live Russian labels');
    check(activeId() === rogue && searchParam('is') === 'pr', 'language leaves stable selection and URL');
    language.value = 'en';
    language.dispatchEvent(new view.Event('change', { bubbles: true }));
    const search = find('.item-browser .global-search-field > .global-search-input.ui-input');
    check(search?.previousElementSibling?.matches('svg'), 'mechanics search uses the shared search icon');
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
    check(!find('#shell-mobile-search')?.getClientRects().length &&
        !find('.mobile-header-search-btn')?.getClientRects().length && !find('.mobile-drawer .item-search'),
        'Mechanics omits the local search action and drawer field');
    const itemTrigger = '.mobile-bonus-wrap .bonus-select-box';
    const itemMenu = '.mobile-dropdown.open';
    find(itemTrigger).click();
    const baseStats = 'type:base_stats';
    const camp = baseStats + '/category:base_stats_camp';
    await until(() => activeId() === baseStats, 'mobile Mechanics exposes Base Stats');
    disclosure(baseStats).click();
    await until(() => expanded(baseStats), 'Base Stats expands independently of selection');
    check(selection(camp).getClientRects().length && !find(itemMenu + ' .item-type-option-count'),
        'mobile Mechanics shows nested destinations with desktop labels');
    selection(camp).click();
    await until(() => !find(itemMenu) && findAll('.mobile-item-browser .item-card').length === 1,
        'mobile Mechanics selects the Camp subsection');
    find(itemTrigger).click();
    await until(() => activeId() === camp && expanded(baseStats), 'mobile Mechanics reopens at Camp');
    selection(baseStats).click();
    await until(() => !find(itemMenu) && findAll('.mobile-item-browser .item-card').length === 13,
        'Base Stats restores the full mobile section');
    find(itemTrigger).click();
    await until(() => disclosure(progress), 'Mechanics menu reopens');
    const arrow = disclosure(progress).querySelector('.item-sidebar-chevron');
    const closedTransform = view.getComputedStyle(arrow).transform;
    disclosure(progress).click();
    await until(() => expanded(progress) && view.getComputedStyle(arrow).transform !== closedTransform,
        'Progress arrow rotates on expansion');
    const progressGroups = findAll(row(progress) + ' + .item-sidebar-submenu > .item-sidebar-group');
    check(progressGroups.map(group => group.querySelector('.item-sidebar-heading').textContent.trim()).join('|') === 'Classes|Professions' &&
        progressGroups.every(group => group.querySelector('.item-nav-btn').getBoundingClientRect().left >
            selection(progress).getBoundingClientRect().left), 'Progress retains both indented desktop groups');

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

    frame.width = 1400;
    localStorage.setItem('evitania_bonuses_save_tools', '1');
    frame.src = '/bonuses?b=a';
    const bonusNav = '.bonus-navigation';
    const settingsButton = '.bonus-character-button';
    const settingsPanel = '.bonus-character-popover';
    const maxGroup = '.bonus-desktop-max .max-source-group';
    const total = () => find('.bonus-desktop-max .max-panel-val')?.textContent.trim();
    await until(() => find(bonusNav + ' [aria-current="true"]')?.textContent.includes('ATK') &&
        findAll(maxGroup).length > 1, 'desktop bonus navigation and grouped MAX');
    const deleteIcon = findAll(maxGroup + ' .max-delete-icon').find(icon => icon.getBoundingClientRect().width > 0);
    check(deleteIcon, 'visible MAX delete icon');
    const iconStyle = view.getComputedStyle(deleteIcon);
    const iconRect = deleteIcon.getBoundingClientRect();
    const button = deleteIcon.closest('.max-delete-btn');
    check(iconRect.width === button.clientWidth && iconRect.height === button.clientHeight,
        'MAX delete icon fills the button content area');
    check(iconStyle.filter === 'none' && iconStyle.opacity === '1' && iconStyle.imageRendering === 'pixelated',
        'MAX delete icon retains its original colors and pixel rendering');
    const navigationBounds = find(bonusNav).getBoundingClientRect();
    check(find('.bonus-desktop-sources .global-search-field > svg + .global-search-input.ui-input'),
        'bonus source search uses the shared search icon');
    const sourcesBounds = find('.bonus-desktop-sources').getBoundingClientRect();
    const maxBounds = find('.bonus-desktop-max').getBoundingClientRect();
    check(navigationBounds.right < sourcesBounds.left && sourcesBounds.right < maxBounds.left,
        'bonus navigation, sources and calculation form three desktop columns');
    const selectedBonusRow = find(bonusNav + ' [aria-current="true"]');
    const bonusRowStyle = view.getComputedStyle(selectedBonusRow);
    const bonusSubmenuStyle = view.getComputedStyle(selectedBonusRow.closest('.item-sidebar-submenu'));
    const bonusHeadingStyle = view.getComputedStyle(find(bonusNav + ' .item-sidebar-heading'));
    check(['fontSize', 'fontWeight', 'paddingLeft', 'minHeight', 'color'].every((property, index) =>
        bonusRowStyle[property] === navigationRowStyle[index]), 'selected Bonus and Mechanics rows use identical styling');
    check(['marginInlineStart', 'paddingInlineStart', 'borderInlineStart'].every((property, index) =>
        bonusSubmenuStyle[property] === navigationSubmenuStyle[index]), 'Bonus and Mechanics submenu indentation and borders match');
    check(['fontSize', 'fontWeight', 'paddingBlockStart', 'color', 'borderBlockEnd'].every((property, index) =>
        bonusHeadingStyle[property] === navigationHeadingStyle[index]), 'Bonus and Mechanics group headings use identical styling');
    const combatDisclosure = find(bonusNav + ' [data-nav-id="bonus-category:combat-stats"] .item-sidebar-disclosure');
    const bonusNavigationUrl = view.location.search;
    combatDisclosure.click();
    await until(() => combatDisclosure.getAttribute('aria-expanded') === 'false', 'active combat category can collapse');
    check(view.location.search === bonusNavigationUrl && selectedBonusRow.getAttribute('aria-current') === 'true', 'collapsing leaves active bonus selected');
    for (const disclosure of findAll(bonusNav + ' .item-sidebar-disclosure[aria-expanded="false"]')) disclosure.click();
    const navScroll = find(bonusNav + ' > .ui-scroll-panel');
    const calculationScroll = find('.bonus-desktop-max .breakdown');
    await until(() => navScroll.scrollHeight > navScroll.clientHeight, 'expanded bonus navigation scrolls');
    check(view.getComputedStyle(navScroll).overflowY === 'auto' &&
        view.getComputedStyle(calculationScroll).overflowY === 'auto', 'navigation and MAX scroll independently');
    const initialTotal = total();
    const initialBonusUrl = view.location.search;
    const source = find('.bonus-desktop-sources .source-section');
    const sourceTop = source.getBoundingClientRect().top;
    find(maxGroup + ' summary').click();
    await until(() => !find(maxGroup).open, 'MAX source category collapses');
    check(total() === initialTotal && view.location.search === initialBonusUrl,
        'collapsing a MAX group preserves totals and URL');
    find(maxGroup + ' summary').click();
    await until(() => find(maxGroup).open, 'MAX source category expands');
    find(settingsButton).click();
    await until(() => find(settingsPanel + ' .bonus-settings-field input') && find(settingsPanel + ' .save-tools-panel'),
        'anchored character settings includes parameters and save tools');
    check(find(settingsPanel).classList.contains('ui-overlay-anchored') &&
        !find('.sidebar-left .stat-inputs-wrap, .sidebar-left .bonus-settings-field') && source.getBoundingClientRect().top === sourceTop,
        'character settings overlay does not move source cards or remain in the sidebar');
    const groups = findAll(settingsPanel + ' .bonus-settings-group');
    check(groups.map(group => group.querySelector('h2').textContent.trim()).join('|') === 'Levels|Stats|Additional',
        'character fields use the reference section order');
    check(groups.map(group => group.querySelectorAll('input').length).join() === '4,3,2' &&
        groups.map(group => view.getComputedStyle(group.querySelector('.ui-calculation-fields-grid'))
            .gridTemplateColumns.split(' ').length).join() === '2,3,2',
        'all nine parameters use the reference grids');
    const fieldIcons = findAll(settingsPanel + ' .bonus-settings-field .ui-guide-sprite');
    check(fieldIcons.length === 6,
        'levels and additional fields use game sprites');
    for (const icon of fieldIcons) {
        const bounds = icon.getBoundingClientRect();
        const caption = icon.nextElementSibling.querySelector('.ui-field-label');
        check(bounds.width === 30 && bounds.height === 30 && caption.getBoundingClientRect().left - bounds.right === 12,
            'character field sprites use a 30px box and a 12px gap before the caption');
    }
    check(findAll(settingsPanel + ' .condition-row input[type=checkbox]').length === 2 &&
        find(settingsPanel + ' .bonus-settings-load') && !find(settingsPanel + ' .condition-header'),
        'conditions and the save action are directly accessible');
    check(Math.abs(find(settingsPanel).getBoundingClientRect().width - 420) < 1,
        'character settings uses the reference width');
    const heroClasses = findAll(settingsPanel + ' .class-switcher .class-btn');
    heroClasses[1].click();
    await until(() => heroClasses[1].getAttribute('aria-pressed') === 'true' &&
        find(settingsButton).textContent.includes(heroClasses[1].textContent.trim()), 'class selection updates immediately');
    heroClasses[0].click();
    await until(() => heroClasses[0].getAttribute('aria-pressed') === 'true', 'restore original class');
    const fileInput = find(settingsPanel + ' input[type=file]');
    let fileRequested = false;
    fileInput.addEventListener('click', event => { event.preventDefault(); fileRequested = true; }, { once: true });
    find(settingsPanel + ' .bonus-settings-load').click();
    check(fileRequested && fileInput.accept === '.json', 'save action opens the existing JSON file input');
    const level = find(settingsPanel + ' .bonus-settings-field input');
    check(level.min === '1' && level.max === '150', 'character level preserves configured bounds');
    level.value = '90';
    level.dispatchEvent(new view.Event('input', { bubbles: true }));
    level.dispatchEvent(new view.Event('change', { bubbles: true }));
    await until(() => find(settingsButton).textContent.includes('90') && searchParam('l') === '90', 'parameter updates immediately');
    find(settingsPanel + ' .ui-overlay-close').click();
    await until(() => !find(settingsPanel), 'settings closes with shared close button');
    const categoryOrder = () => findAll(bonusNav + ' .item-sidebar-disclosure').map(button => button.textContent.trim());
    const desktopCategories = categoryOrder();
    const desktopHeadings = findAll(bonusNav + ' .item-sidebar-heading').map(node => node.textContent.trim());
    const bonusSearch = find(bonusNav + ' input');
    bonusSearch.value = 'Mining Power';
    bonusSearch.dispatchEvent(new view.Event('input', { bubbles: true }));
    await until(() => findAll(bonusNav + ' .item-nav-btn:not(.item-sidebar-disclosure)').length === 1 &&
        find(bonusNav + ' .item-sidebar-disclosure')?.getAttribute('aria-expanded') === 'true', 'bonus search opens matching category');
    find(bonusNav + ' .item-nav-btn:not(.item-sidebar-disclosure)').click();
    await until(() => find(bonusNav + ' [aria-current="true"]')?.textContent.includes('Mining Power'), 'bonus link selects existing bonus');
    frame.width = 400;
    await until(() => !find(bonusNav) && !find(settingsButton) && find('.mobile-bonus-wrap')?.getClientRects().length,
        'mobile bonus selector is available');
    find('.mobile-header-settings-btn').click();
    const sheet = '.ui-action-sheet > .ui-action-sheet-body';
    await until(() => find(sheet + ' .bonus-settings-field'), 'mobile character settings use the shared action sheet');
    const settingsClose = find('.ui-action-sheet .ui-overlay-close');
    const settingsHeader = settingsClose.parentElement;
    const titleRect = settingsHeader.querySelector('.mobile-drawer-title').getBoundingClientRect();
    const closeRect = settingsClose.getBoundingClientRect();
    const rightEdge = settingsHeader.getBoundingClientRect().right - parseFloat(view.getComputedStyle(settingsHeader).paddingRight);
    check(Math.abs(closeRect.right - rightEdge) < 1 &&
        Math.abs(closeRect.top + closeRect.height / 2 - titleRect.top - titleRect.height / 2) < 1,
        'settings close button aligns with the title at the right edge');
    settingsClose.click();
    await until(() => !find(sheet), 'shared close button dismisses character settings');
    check(!find('#shell-mobile-search')?.getClientRects().length &&
        !findAll('.mobile-header-search-btn').some(button => button.getClientRects().length) && !find('.mobile-drawer .item-search'),
        'mobile Bonuses omits the local source filter and its trigger');
    const trigger = '.mobile-bonus-wrap button.bonus-select-box';
    const picker = '.mobile-bonus-wrap .mobile-dropdown.open';
    const tabs = findAll('.mobile-tabbar .mobile-tab');
    check(tabs.length === 2 && tabs[0].textContent.includes('Sources') && tabs[1].textContent.includes('Max'),
        'Sources and MAX remain on the mobile page');
    tabs[1].click();
    const mobileMax = '.mobile-max-panel';
    await until(() => find(mobileMax + ' .max-source-group[open]'), 'mobile MAX groups sources');
    const mobileTotal = () => find(mobileMax + ' .max-panel-val').textContent.trim();
    const mobileList = find(mobileMax + ' .breakdown');
    check(mobileList.scrollWidth === mobileList.clientWidth, 'mobile MAX fits without a horizontal scrollbar');
    const beforeCollapse = mobileTotal();
    const firstGroup = find(mobileMax + ' .max-source-group');
    firstGroup.querySelector('summary').click();
    check(!firstGroup.open && mobileTotal() === beforeCollapse, 'collapsing a mobile MAX group preserves the total');
    tabs[0].click();
    const selectedUrl = view.location.href;
    const mobilePageWidth = view.document.documentElement.clientWidth;
    check(mobilePageWidth === view.innerWidth, 'mobile bonuses reserve no empty scrollbar gutter');
    find(trigger).click();
    const mobileCategories = () => findAll(picker + ' .item-sidebar-disclosure > .item-nav-label').map(node => node.textContent.trim());
    await until(() => mobileCategories().length, 'section menu opens with category rows');
    const panel = find(picker);
    check(view.document.documentElement.clientWidth === mobilePageWidth, 'opening the bonus picker preserves page width');
    check(panel.getBoundingClientRect().top >= find(trigger).getBoundingClientRect().bottom - 1 &&
        tabs.every(tab => !tab.getClientRects().length) && find(picker + ' .global-search-field svg'),
        'bonus menu opens below its trigger with the shared search icon');
    check(mobileCategories().join('|') === desktopCategories.join('|') &&
        findAll(picker + ' .item-sidebar-disclosure[aria-expanded="true"]').some(button => button.textContent.trim() === 'Mining') &&
        find(picker + ' [aria-current="true"]')?.textContent.trim() === 'Mining Power' &&
        findAll(picker + ' .item-sidebar-heading').map(node => node.textContent.trim()).join('|') === desktopHeadings.join('|') &&
        !find(picker + ' .item-type-option-count'), 'bonus sections and categories match desktop order and labels');
    const pickerSearch = find(picker + ' input[type=search]');
    const list = find(picker + ' .ui-scroll-panel');
    const fixedTop = [find(trigger), pickerSearch].map(element => element.getBoundingClientRect().top);
    for (const button of findAll(picker + ' .item-sidebar-disclosure[aria-expanded="false"]')) button.click();
    await until(() => find(picker + ' .item-sidebar-submenu .item-nav-btn')?.getClientRects().length, 'nested links visible');
    await until(() => list.scrollHeight > list.clientHeight, 'bonus list has its own scroll region');
    const parentLabel = find(picker + ' .item-sidebar-disclosure > span');
    const nestedBonus = find(picker + ' .item-sidebar-submenu .item-nav-btn');
    check(nestedBonus.getBoundingClientRect().left + parseFloat(view.getComputedStyle(nestedBonus).paddingLeft) >
        parentLabel.getBoundingClientRect().left &&
        parseFloat(view.getComputedStyle(nestedBonus.closest('.item-sidebar-submenu')).borderInlineStartWidth) > 0 &&
        findAll(picker + ' .item-sidebar-heading, ' + picker + ' .item-nav-btn').every(element =>
            view.getComputedStyle(element).borderBottomWidth === '0px'),
        'nested bonuses have indentation, a vertical line and no horizontal separators');
    list.scrollTop = list.scrollHeight;
    check(list.scrollTop > 0 && [find(trigger), pickerSearch].every((element, index) =>
        element.getBoundingClientRect().top === fixedTop[index]), 'only the list scrolls');
    find(trigger).click();
    await until(() => !find(picker) && tabs.every(tab => tab.getClientRects().length), 'trigger closes the menu');
    check(view.location.href === selectedUrl && find(trigger).textContent.includes('Mining Power'),
        'dismissal preserves the bonus and public URL');
    find(trigger).click();
    await until(() => find(picker + ' input[type=search]'), 'picker reopens');
    const searchFor = value => {
        const field = find(picker + ' input[type=search]');
        field.value = value;
        field.dispatchEvent(new view.Event('input', { bubbles: true }));
    };
    searchFor('no-matching-bonus-000');
    await until(() => find(picker + ' [role=status]') && !mobileCategories().length, 'empty bonus search');
    searchFor('Fishing Power');
    await until(() => mobileCategories().join() === 'Fishing' &&
        find(picker + ' .item-sidebar-disclosure')?.getAttribute('aria-expanded') === 'true', 'matching category expands');
    find(picker + ' .item-sidebar-submenu .item-nav-btn').click();
    await until(() => !find(picker) && find(trigger).textContent.includes('Fishing Power') &&
        view.location.href !== selectedUrl, 'selection closes picker and uses existing bonus routing');
    check(tabs.every(tab => tab.isConnected && tab.getClientRects().length), 'original mobile tabs remain available');
    find(trigger).click();
    await until(() => find(picker + ' input[type=search]')?.value === '', 'reopening clears the search');
    const selectedChild = find(picker + ' [aria-current="true"]');
    const selectedBounds = selectedChild.getBoundingClientRect();
    const listBounds = find(picker + ' .ui-scroll-panel').getBoundingClientRect();
    check(selectedChild.firstElementChild.textContent.trim() === 'Fishing Power' &&
        selectedChild.closest('.item-sidebar-submenu').previousElementSibling.querySelector('[aria-expanded]').getAttribute('aria-expanded') === 'true' &&
        findAll(picker + ' .is-selected').length === 1 && selectedChild.closest('.is-selected') &&
        selectedBounds.top >= listBounds.top && selectedBounds.bottom <= listBounds.bottom,
        'reopening reveals the selected child in its expanded category and highlights only that child');
    frame.width = 1200;
    await until(() => !find(picker) && find('.bonus-sidebar-scroll .bonus-navigation'), 'desktop resize removes the mobile menu');
}

const harness = '<!doctype html><meta charset="utf-8"><body data-result="pending"><script type="module">' +
    'try { await (' + browserScenario + ')(); document.body.dataset.result = "passed"; }' +
    'catch (error) { document.body.dataset.result = error.message; }</script>';

test('Mechanics and Bonuses desktop navigation, disclosures, settings and mobile behavior', { timeout: 65000 }, async t => {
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

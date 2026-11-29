import { gameTerm, t, translateLabel, translateMarkup } from '../../i18n/locale.js?v=d4fa2391a3';
import { formatVal, unitFor } from '../../bonuses/lib/utils.js';
import { atlasSourcePathToImageAsset } from '../lib/imageAtlas.js?v=2593e30b08';
import { openOverlay } from '../ui/overlays.js';
import { bonusDestination, classGuideSprites, difficultiesSprite, homepageDetails, homepageGoals, homepageGuides, homepageSections } from './homepageContent.js';

const atlasUrl = new URL('../../generated/image-atlas-manifest.json?v=157a3d99e6', import.meta.url);

function escapeMarkup(value) {
    return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function bonfireMessage(key) {
    const terms = {
        bonfire: gameTerm('mechanic', 'bonfire'),
        act: gameTerm('display', 'Act 2'),
        ash: gameTerm('display', 'Ash'),
        heat: gameTerm('display', 'Heat'),
        hunter: gameTerm('mechanic', 'hunter'),
        bonuses: gameTerm('display', 'Bonfire Bonuses', translateLabel('Bonfire Bonuses')),
        heatedZones: gameTerm('display', 'Bonfire Heated Zones', translateLabel('Bonfire Heated Zones')),

        ashChance: gameTerm('display', 'Chance to get 1 Ash per Kill'),
        cap: gameTerm('stat', 'sacrifice_max_level'),
        refund: gameTerm('display', 'Sacrifices Upgrade Refund', translateLabel('Sacrifices Upgrade Refund'))
    };
    return t(key, terms);
}

function engineeringMessage(key) {
    return t(key, {
        engineer: gameTerm('display', 'Engineer'),
        act: gameTerm('display', 'Act 1'),
        gold: gameTerm('item', 'gold'),
        blueprint: gameTerm('item', 'blueprint'),
        runicBlueprint: gameTerm('item', 'runic_blueprint'),
        sunScroll: gameTerm('item', 'sun_scroll'),
        idea: gameTerm('item', 'idea'),
        hunter: gameTerm('mechanic', 'hunter'),
        bonfire: gameTerm('mechanic', 'bonfire')
    });
}

function labelMarkup({ label, displayLabel, localized = false }, tag = 'span') {
    const escaped = escapeMarkup(label);
    const engineering = label.startsWith('home.engineering.') || label === 'home.engineeringGoalCopy';
    const copy = localized ? t(label) : engineering ? engineeringMessage(label)
        : label.startsWith('home.difficulties.') || label.startsWith('home.curio.') || label.startsWith('home.pets.') || label.startsWith('home.runes.') || label === 'catalog.type.pet' ? t(label)
        : label.startsWith('home.bonfire.') ? bonfireMessage(label)
            : label.startsWith('item:') || ['display:Engineer', 'display:Runes'].includes(label) ? gameTerm(...label.split(':'))
                : '';
    return displayLabel
        ? `<${tag} data-home-display="${escaped}">${escapeMarkup(translateLabel(label))}</${tag}>`
        : `<${tag} data-i18n="${escaped}">${escapeMarkup(copy)}</${tag}>`;
}

function linkAttributes(destination, shellNavigation = true) {
    if (!shellNavigation) return `href="${escapeMarkup(destination.href)}"`;
    const route = destination.route && !destination.href.includes('?')
        ? ` data-shell-route="${destination.route}"`
        : '';
    return `href="${escapeMarkup(destination.href)}" data-shell-link${route}`;
}

function renderLink(destination, classes, shellNavigation, icon = '') {
    return `<a class="${classes}" ${linkAttributes(destination, shellNavigation)}>${icon}${labelMarkup(destination)}</a>`;
}

export function hasHomepageOverlay(card) {
    return Boolean(card.detail || card.stats?.length || card.related?.length);
}

function renderIcon([fallback, sprite, image]) {
    if (image) {
        return `<span class="home-icon" aria-hidden="true"><img class="home-sprite" src="${escapeMarkup(image)}" alt=""></span>`;
    }
    return `<span class="home-icon" aria-hidden="true"${sprite ? ` data-home-sprite="${sprite}"` : ''}>${fallback}</span>`;
}

function renderCard(card, sectionIndex, cardIndex) {
    const hasOverlay = hasHomepageOverlay(card);
    const tag = hasOverlay ? 'button' : 'a';
    const attributes = hasOverlay
        ? `type="button" aria-haspopup="dialog" aria-expanded="false" data-home-card="${sectionIndex}:${cardIndex}"${card.detail ? ` data-home-detail="${card.detail}"` : ''}`
        : linkAttributes(card.primary);
    return `<${tag} class="home-card ui-surface-link ui-surface-radius-sm" ${attributes}>
        ${renderIcon(card.icon)}
        <span class="home-card-text">
            ${labelMarkup(card, 'strong')}
            ${card.description ? labelMarkup({ label: card.description }, 'small') : ''}
        </span>
        ${hasOverlay ? '<span class="home-card-arrow" aria-hidden="true">›</span>' : ''}
    </${tag}>`;
}

function renderStatLinks(card, definitions, failed = false) {
    const links = failed
        ? [{ label: 'home.statsUnavailable', href: '/bonuses' }]
        : card.stats.map(id => bonusDestination(id, definitions)).filter(Boolean);
    return renderTextLinks(links, 'home-text-link home-stat-link');
}

function renderTextLinks(links, classes) {
    return links.map(link => `<li>${renderLink(link, classes)}</li>`).join('');
}

const contextualLink = 'home-text-link ui-contextual-link';

function renderResourceLink(link, showCalculatorIcon = false, trailingArrow = false) {
    if (!link.href.startsWith('/tools?')) {
        return renderLink(link, link.plain ? contextualLink + ' ui-contextual-link-plain' : contextualLink);
    }
    const icon = showCalculatorIcon ? '<span class="home-calculator-icon" aria-hidden="true">🧮</span>' : '';
    const classes = trailingArrow ? 'home-text-link home-calculator-link ui-link-arrow' : 'home-text-link home-calculator-link';
    return renderLink(link, classes, true, icon);
}

function renderResourceItem(link, showCalculatorIcon = false) {
    return `<li>${renderResourceLink(link, showCalculatorIcon)}${link.note
        ? ` <span class="home-link-note">${labelMarkup({ label: link.note })}</span>` : ''}</li>`;
}

function renderGoalDetailTrigger(card) {
    return `<button type="button" class="home-detail-trigger ${contextualLink} ui-button-text" data-home-detail="${card.detail}"
        aria-haspopup="dialog" aria-expanded="false" data-i18n="${card.trigger}"
        ${card.triggerLabel ? `data-i18n-aria-label="${card.triggerLabel}"` : ''}></button>`;
}

function renderDetailedGoal(card) {
    return `<article class="home-goal home-goal-pilot ui-surface-panel ui-surface-bordered ui-surface-radius-sm ui-surface-pad-md">
        <header class="home-goal-heading">
            ${renderIcon(card.icon)}
            ${labelMarkup(card, 'h3')}
        </header>
        ${labelMarkup({ label: card.description }, 'p')}
        ${renderGoalDetailTrigger(card)}
        <div class="home-goal-pilot-divider" aria-hidden="true"></div>
        ${renderResourceLink(card.links[0], true)}
    </article>`;
}

function renderGoal(card, index, definitions) {
    if (card.detail) return renderDetailedGoal(card);
    const stats = card.stats?.length
        ? `<ul class="home-goal-stats" role="list" data-home-goal-stats="${index}">${renderStatLinks(card, definitions)}</ul>`
        : '';
    return `<article class="home-goal ui-surface-panel ui-surface-bordered ui-surface-radius-sm ui-surface-pad-md">
        <div class="home-goal-heading">
            ${renderIcon(card.icon)}
            ${labelMarkup(card, 'h3')}
        </div>
        ${labelMarkup({ label: card.description }, 'p')}
        ${stats}
        <ul class="home-goal-links">
            ${card.links.map(link => renderResourceItem(link, true)).join('')}
        </ul>
    </article>`;
}

const compactLink = 'home-compact-link ui-button-surface ui-button-action';

function renderLinkSection({ id, links, shellNavigation }) {
    return `<section class="ui-surface-panel ui-surface-bordered ui-surface-radius-sm ui-surface-pad-md">
        <h2 data-i18n="home.${id}"></h2>
        <div class="home-link-grid">${links.map(link => renderLink(link, compactLink, shellNavigation)).join('')}</div>
    </section>`;
}

export function renderAboutSectionMarkup(definitions = []) {
    return `
        <div class="layout about-view about-mobile-browser">
            <div class="content-center about-shell">
                <div class="home-hero" id="home-search-slot">
                    <h1>${labelMarkup({ label: 'home.title' })}</h1>
                    <p>${labelMarkup({ label: 'home.intro' })}</p>
                </div>
                ${homepageSections.map(({ id, cards }, sectionIndex) => `
                    <section class="home-section home-section-${id}">
                        <h2>${labelMarkup({ label: `home.${id}` })}</h2>
                        <div class="home-grid">${cards.map((card, index) => renderCard(card, sectionIndex, index)).join('')}</div>
                    </section>
                `).join('')}
                <section class="home-section home-section-goals">
                    <h2>${labelMarkup({ label: 'home.goals' })}</h2>
                    <div class="home-goal-grid">${homepageGoals.map((card, index) => renderGoal(card, index, definitions)).join('')}</div>
                </section>
                ${homepageGuides.length ? renderLinkSection({ id: 'guides', links: homepageGuides, shellNavigation: false }) : ''}
            </div>
        </div>
    `;
}

async function readHomepageData(url) {
    const response = await fetch(url, { cache: 'no-cache' });
    if (!response.ok) throw new Error(`Could not load ${url}: ${response.status}`);
    return response.json();
}

function atlasForItem(item, manifest) {
    const path = item?.icon ?? item?.image;
    if (!path) return null;
    const original = new URL(path, new URL('/items/', atlasUrl));
    return atlasSourcePathToImageAsset(manifest, original.pathname, value => new URL(value, atlasUrl).href)
        ?? original.href;
}

function loadSprite(url) {
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.addEventListener('load', resolve, { once: true });
        image.addEventListener('error', reject, { once: true });
        image.src = url;
    });
}

async function enhanceHomepageIcons(mount) {
    const [items, manifest, { createAssetNode }] = await Promise.all([
        readHomepageData('/items/items.json'),
        readHomepageData(atlasUrl).catch(() => null),
        import('../../smith/module.js?v=2e57e78974')
    ]);
    const itemsById = new Map(items.map(item => [item.id, item]));
    const preloads = new Map();
    await Promise.all([...mount.querySelectorAll('[data-home-sprite]')].map(async slot => {
        const asset = atlasForItem(itemsById.get(slot.dataset.homeSprite), manifest);
        if (!asset) return;
        const url = asset.url ?? asset;
        if (!preloads.has(url)) preloads.set(url, loadSprite(url));
        try {
            await preloads.get(url);
            slot.replaceChildren(createAssetNode(asset, '', 'home-sprite'));
        } catch {
            // The fixed-size slot already contains the approved fallback icon.
        }
    }));
}

function renderOverlayGroup(label, listClass, links) {
    if (!links) return '';
    return `<section>
        <h4 data-i18n="${label}"></h4>
        <ul class="${listClass}" role="list">${links}</ul>
    </section>`;
}

export function renderMechanicsOverlayMarkup(card, definitions, failed = false) {
    const destinations = [card.primary, ...(card.related ?? [])].filter(Boolean);
    const tools = destinations.map(link => `<li>${renderResourceLink(link)}</li>`).join('');
    const stats = card.stats?.length ? renderStatLinks(card, definitions, failed) : '';
    return `
        ${renderOverlayGroup('home.stats', 'home-overlay-stats', stats)}
        ${renderOverlayGroup('home.related', 'home-overlay-links', tools)}
    `;
}

const detailSprites = {
    camp: '/shell/images/mechanics/camp.png',
    difficulties: difficultiesSprite,
    engineer: '/shell/images/mechanics/engineer.png',
    engineeringSpeed: '/items/images/engineer/blueprint.png',
    engineeringUpgrades: '/bonuses/images/engineer_upgrades/remote_engineering.png',
    engineeringBalance: '/items/images/engineer/idea.png',
    bonfire: '/shell/images/mechanics/bonfire.png',
    curio: '/shell/images/mechanics/curios.png',
    pets: '/shell/images/mechanics/pets.png',
    runes: '/shell/images/mechanics/runes.png',

    sacrificeRefund: '/bonuses/images/engineer_upgrades/humble_sacrifices.png',
    anvil: '/shell/images/mechanics/smithing.png',
    hunter: '/shell/images/mechanics/hunter.png',
    hunterCostReduction: '/bonuses/images/hunter_upgrades/hunter_cost_reduction.png',
    hunterRefund: '/bonuses/images/engineer_upgrades/hunter_tax_returns.png',
    hunterCostCruncher: '/bonuses/images/gem_shop/hunter_cost_cruncher.png',
    attack: '/items/images/gear/act1/copper_sword.png',
    loot: '/items/images/gold.png',
    cards: '/items/images/cards/hard/act1_hard_card.png',
    time: '/items/images/usables/1_hour_hourglass.png',
    fuel: '/items/images/materials/act1/solid_fuel.png',
    armor: '/bonuses/images/hourglass/phys_defence.png',
    afk: '/bonuses/images/hourglass/combat_offline_gains.png',
    pickaxe: '/items/images/gear/act1/copper_pickaxe.png',
    smeltery: '/items/images/smeltery/copper_bar.png',
    miningSpeed: '/bonuses/images/progression/mining_speed.png',
    miningLoot: '/bonuses/images/progression/mining_multiloot.png',
    miningAfk: '/bonuses/images/hourglass/mining_offline_gains.png',
    axe: '/items/images/gear/act1/copper_axe.png',
    charcoal: '/items/images/smeltery/charcoal.png',
    woodSpeed: '/bonuses/images/progression/woodcutting_speed.png',
    woodLoot: '/bonuses/images/progression/woodcutting_multiloot.png',
    woodAfk: '/bonuses/images/hourglass/woodcutting_offline_gains.png'
};

function renderDetailIcon(icon) {
    if (icon === 'classGuide') {
        return '<span aria-hidden="true">⚔</span>';
    }
    if (icon === 'calculator') {
        return '<svg class="home-detail-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><rect x="5" y="2" width="14" height="20" rx="2"/><path d="M8 7h8m-8 5h1m6 0h1m-8 5h1m6 0h1"/></svg>';
    }
    return `<img class="home-detail-icon" src="${detailSprites[icon]}" alt="">`;
}

function renderDetailChecks(checks) {
    return `<div class="home-detail-checks">${checks.map(([label, positive]) => `
        <div>
            <svg class="home-detail-mark ${positive ? 'is-positive' : 'is-negative'}" viewBox="0 0 16 16" aria-hidden="true"
                fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${positive ? 'M3 8l3 3 7-7' : 'M4 4l8 8m0-8-8 8'}"/></svg>
            ${labelMarkup({ label })}
        </div>`).join('')}</div>`;
}

function renderGuideSprite(src, variant, alt = '') {
    const sizeClass = variant === 'diagram' ? ' ui-guide-sprite-diagram' : '';
    return `<img class="ui-guide-sprite${sizeClass}" src="${escapeMarkup(src)}" alt="${escapeMarkup(alt)}">`;
}

function renderDetailHeading(label, icon, { image, localized = false, variant = 'home-detail-heading' } = {}) {
    const graphic = image ?? (icon ? renderDetailIcon(icon) : '');
    return `<h3 class="${variant}">${graphic}${labelMarkup({ label, localized })}</h3>`;
}

function renderDetailPanel(content) {
    return `<section class="home-detail-mode ui-surface-panel ui-surface-radius-sm">${content}</section>`;
}

function renderDetailComparison(panels, definitions) {
    return `<div class="home-detail-pair">${panels.map(({ heading, paragraph, inline, icon, checks, emphasis, emphasisCopy, resources = [] }) =>
        renderDetailPanel(`
            ${renderDetailHeading(heading, icon)}
            ${inline ? renderDetailInline(inline, definitions) : labelMarkup({ label: paragraph }, 'p')}
            ${emphasis ? `<p>${labelMarkup({ label: emphasis }, 'strong')}${emphasisCopy ? ` ${labelMarkup({ label: emphasisCopy })}` : ''}</p>` : ''}
            ${checks ? renderDetailChecks(checks) : ''}
            ${resources.map(link => renderResourceLink(link)).join('')}
        `)).join('')}</div>`;
}

function renderDetailStat(id, definitions) {
    const label = `stat:${id}`;
    const destination = bonusDestination(id, definitions);
    return destination
        ? renderLink({ ...destination, label, displayLabel: false }, 'home-text-link home-stat-link')
        : labelMarkup({ label });
}

function renderDetailStatGroup(stats, definitions) {
    return `<div class="home-detail-stat-links">${stats.map(id => renderDetailStat(id, definitions)).join('')}</div>`;
}

function renderDetailInline({ before, link, stat, after, punctuation = '', parts }, definitions) {
    if (parts) {
        return `<p>${parts.map(part => typeof part === 'string'
            ? labelMarkup({ label: part })
            : renderLink(part, 'home-text-link')).join('')}</p>`;
    }
    return `<p>${before ? labelMarkup({ label: before }) : ''}${link
        ? renderResourceLink(link)
        : renderDetailStat(stat, definitions)}${after ? labelMarkup({ label: after }) : ''}${punctuation}</p>`;
}

function renderDropFrequencies(rows, {
    labels = ['stat:drop_quantity', 'home.loot.frequency'],
    rowLabel = quantity => `<span>${quantity}</span>`,
    rowValue = frequency => `×${frequency}`
} = {}) {
    const max = Math.max(...rows.map(([, frequency]) => frequency));
    return `<div class="home-detail-frequencies">
        <div class="home-detail-frequency-label">
            ${labels.map(label => labelMarkup({ label })).join(' / ')}
        </div>
        ${rows.map(([quantity, frequency]) => `<div class="home-detail-frequency-row">
            ${rowLabel(quantity)}
            <div class="home-detail-frequency-bar" aria-hidden="true" style="width: ${frequency / max * 100}%"></div>
            <span>${rowValue(frequency)}</span>
        </div>`).join('')}
    </div>`;
}

function renderStackedDetailPanels(panels, definitions) {
    return `<div class="home-detail-stack">${panels.map(({ heading, icon, entries = [], frequencies, paragraphs = [], resources = [] }) =>
        renderDetailPanel(`
            ${heading ? renderDetailHeading(heading, icon) : ''}
            ${paragraphs.map(label => labelMarkup({ label }, 'p')).join('')}
            ${resources.length ? `<div class="home-detail-stack">${resources.map(link => renderResourceLink(link)).join('')}</div>` : ''}
            ${entries.map(({ stat, copy }) => `<div class="home-detail-panel-entry">
                ${renderDetailStat(stat, definitions)}
                ${labelMarkup({ label: copy }, 'p')}
            </div>`).join('')}
            ${frequencies ? renderDropFrequencies(frequencies) : ''}
        `)).join('')}</div>`;
}

function renderHitChart(hits, required, mode, copyPrefix) {
    const online = mode === 'online';
    const baseline = online ? 100 : 70;
    const height = online ? 126 : 90;
    const threshold = baseline - required / 2;
    return `<svg class="home-detail-hit-chart" viewBox="0 0 320 ${height}" role="img"
        data-i18n-aria-label="${copyPrefix}.${mode}Chart">
        ${hits.map((power, index) => `<rect x="${20 + index * 78}" y="${baseline - power / 2}"
            width="46" height="${power / 2}" rx="3" class="${power >= required ? 'is-sufficient' : ''}"/>`).join('')}
        <path class="home-detail-threshold" d="M5 ${threshold}H315"/>
        <g text-anchor="middle">${hits.map((power, index) => {
            const x = 43 + index * 78;
            const label = index === 2 ? 'criticalHit' : 'normalHit';
            return `<text x="${x}" y="${baseline - power / 2 - 6}">${power}</text>
                ${online ? `<text x="${x}" y="117" data-i18n="home.mining.${label}"></text>` : ''}`;
        }).join('')}</g>
    </svg>`;
}

function renderHitExample({ required, base, critChance, critical, labels: copyPrefix = 'home.mining' }) {
    const extra = critical - base;
    const average = base + critChance * extra / 100;
    const hits = [base, base, critical, base];
    const labels = { required, base, critChance: `${critChance}%`, critical };
    const copy = (key, tag) => labelMarkup({ label: `${copyPrefix}.${key}` }, tag);
    const common = (key, tag) => labelMarkup({ label: `home.mining.${key}` }, tag);
    return `<div class="home-detail-hit-example">${renderDetailPanel(`
        ${copy('example', 'strong')}
        <dl>${Object.entries(labels).map(([key, value]) => `<div>${(key === 'critChance' ? copy : common)(key, 'dt')}<dd>${value}</dd></div>`).join('')}</dl>
        ${copy('online', 'strong')}
        ${renderHitChart(hits, required, 'online', copyPrefix)}
        ${copy('onlineExample', 'p')}
        ${copy('offline', 'strong')}
        ${renderHitChart(hits.map(() => average), required, 'offline', copyPrefix)}
        <p>${common('average')} ${base} + ${critChance}% × ${extra} = ${average}.</p>
        ${copy('offlineExample', 'p')}
        <div class="home-detail-threshold-legend">${copy('threshold')}</div>
    `)}</div>`;
}

function renderDetailTool(tool) {
    if (tool.iconInLink) {
        return `<div class="home-detail-tool-inline">
            ${renderResourceLink(tool, true)}
            ${tool.note ? labelMarkup({ label: tool.note }, 'p') : ''}
        </div>`;
    }
    return `<div class="home-detail-tool">
        ${renderDetailIcon(tool.icon ?? 'calculator')}
        <div>
            ${renderResourceLink(tool)}
            ${tool.note ? labelMarkup({ label: tool.note }, 'p') : ''}
        </div>
    </div>`;
}

function renderHunterDiscount({ rows, calculator }, definitions) {
    const chart = renderDropFrequencies(rows, {
        labels: ['home.hunter.chartDay', 'home.hunter.chartCost'],
        rowLabel: day => `<span data-home-hunter-day="${day}"></span>`,
        rowValue: cost => `${cost}%`
    });
    const warning = renderDetailWarning(['home.hunter.warning', 'home.hunter.reset']);
    return `<div class="home-detail-stack home-detail-hunter-discount">${renderDetailPanel(chart)}${warning}
        ${renderDetailInline(calculator, definitions)}
    </div>`;
}

function renderDetailWarning([heading, description], separateIcon = false) {
    const icon = '<span aria-hidden="true" style="color: var(--gold-lt)">⚠</span>';
    const copy = `${labelMarkup({ label: heading }, 'strong')} ${labelMarkup({ label: description })}`;
    return renderDetailPanel(separateIcon
        ? `<div class="ui-panel-with-icon">${icon}<p>${copy}</p></div>`
        : `<p>${icon} ${copy}</p>`);
}

function renderResourceChain(resources) {
    return renderDetailPanel(`<ol class="ui-resource-chain" role="list">
        ${resources.map(id => `<li class="ui-surface-row ui-surface-radius-sm">
            ${renderIcon(['', null, `/items/images/engineer/${id}.png`])}
            ${labelMarkup({ label: `item:${id}` })}
        </li>`).join('')}
    </ol>`);
}

function renderBalanceExample({ heading, production, spent }) {
    const rows = [['gross', production], ['spent', -spent], ['net', production - spent]];
    return renderDetailPanel(`${labelMarkup({ label: heading }, 'strong')}
        <dl class="ui-numeric-rows">
            ${rows.map(([label, amount]) => {
                const total = label === 'net';
                const value = formatVal(amount, '').replace('-', '−');
                const copy = total ? t('home.engineering.hourly', { value }) : value;
                return `<div${total ? ' class="ui-numeric-total"' : ''}>
                    ${labelMarkup({ label: `home.engineering.${label}` }, 'dt')}
                    <dd class="${amount < 0 ? 'is-negative' : 'is-positive'}"${total ? ` data-home-hourly-value="${value}"` : ''}>${escapeMarkup(copy)}</dd>
                </div>`;
            }).join('')}
        </dl>`);
}

function renderDetailBlock(block, definitions) {
    const {
        heading, paragraphs = [], inline, resource, resources, panels, afterPanels = [], hitExample,
        stackedPanels, groups, stats, statLinks, tool, tools, icon, sideIcon, divided, hunterDiscount,
        opening, chain, warning, balance, list, overlayLink
    } = block;
    const headingMarkup = heading ? renderDetailHeading(heading, sideIcon ?? icon) : '';
    const content = `
        ${paragraphs.map(label => labelMarkup({ label }, 'p')).join('')}
        ${inline ? renderDetailInline(inline, definitions) : ''}
        ${panels ? renderDetailComparison(panels, definitions) : ''}
        ${chain ? renderResourceChain(chain) : ''}
        ${balance ? renderBalanceExample(balance) : ''}
        ${afterPanels.map(label => labelMarkup({ label }, 'p')).join('')}
        ${warning ? renderDetailWarning(warning, true) : ''}
        ${list ? `<ul class="ui-bulleted-list">${list.map(label => labelMarkup({ label }, 'li')).join('')}</ul>` : ''}
        ${hunterDiscount ? renderHunterDiscount(hunterDiscount, definitions) : ''}
        ${resource ? renderResourceLink(resource) : ''}
        ${overlayLink ? renderDetailOverlayLink(overlayLink) : ''}
        ${resources ? `<div class="home-detail-stack">${resources.map(link => renderResourceLink(link)).join('')}</div>` : ''}
        ${hitExample ? renderHitExample(hitExample) : ''}
        ${stackedPanels ? renderStackedDetailPanels(stackedPanels, definitions) : ''}
        ${groups ? groups.map(group => `<div class="home-detail-stat-group">
            ${labelMarkup({ label: group.heading }, 'strong')}
            ${renderDetailStatGroup(group.stats, definitions)}
        </div>`).join('') : ''}
        ${stats ? renderDetailStatGroup(stats, definitions) : ''}
        ${statLinks ? `<div class="home-detail-stat-links">${statLinks.map(link =>
            renderLink(link, 'home-text-link home-stat-link')).join('')}</div>` : ''}
        ${tool ? renderDetailTool(tool) : ''}
        ${tools ? `<div class="home-detail-stack">${tools.map(renderDetailTool).join('')}</div>` : ''}`;

    if (sideIcon) {
        return `<section class="home-detail-section home-detail-with-icon">
            ${headingMarkup}
            <div class="home-detail-section-copy">${content}</div>
        </section>`;
    }
    if (opening) return `<section>${headingMarkup}${content}</section>`;
    return divided ? `<section class="home-detail-section">${headingMarkup}${content}</section>` : headingMarkup + content;
}

const curioRarities = [
    ['common', 'elden_monolith'],
    ['uncommon', 'urn_flask'],
    ['rare', 'century_tome'],
    ['epic', 'crystal_cranium'],
    ['legendary', 'ever_eclipsed_sun']
];

function renderCurioPedestals() {
    return `<div class="home-curio-pedestals">${curioRarities.map(([, sprite], index) => `
        <div class="home-curio-pedestal ui-surface-panel ui-surface-radius-sm">
            <svg viewBox="0 0 48 54" aria-hidden="true">
                <path d="M24 3L36 15 24 29 12 15Z" fill="#E6C888" fill-opacity=".25" stroke="#E6C888"/>
                <image href="/items/images/curio/${sprite}.png" x="14" y="5" width="20" height="20"/>
                <path d="M8 33H40V38H33V46H40V51H8V46H15V38H8Z" fill="#697386" stroke="#A5ADBA"/>
            </svg>
            ${index + 1}
        </div>`).join('')}</div>`;
}

function renderCurioDetail(definitions) {
    const copy = (key, params) => escapeMarkup(t(`home.curio.${key}`, params));
    const paragraph = key => `<p>${copy(key)}</p>`;
    const heading = (tag, key, icon) => `<${tag} class="home-detail-heading"><span class="home-curio-icon" aria-hidden="true">${icon}</span>${copy(key)}</${tag}>`;
    const section = (key, icon, content) => `<section class="home-detail-section">${heading('h2', key, icon)}${content}</section>`;
    const panel = (key, icon, content) => renderDetailPanel(heading('h3', key, icon) + content);
    const resource = (key, href) => renderResourceLink({ label: `home.curio.${key}`, href });
    const curios = () => resource('catalog', '/bonuses?v=i&iy=cu');
    const statLink = (key, id, fallback) => {
        const destination = bonusDestination(id, definitions);
        const bonusQuery = destination?.href.split('?')[1] ?? `b=${fallback}`;
        return resource(key, `/bonuses?v=b&${bonusQuery}&c=w`);
    };

    const fateSpiral = gameTerm('item', 'fate_spiral', translateLabel('Fate Spiral'));
    const intro = `<p>${copy('introStart', { curios: gameTerm('display', 'Curios') })}<a class="home-text-link" ${linkAttributes({ href: '/items?i=fs' })}>${copy('fateSpirals', { fateSpiral })}</a>${copy('introEnd')}</p>`;
    const rarity = renderDetailPanel(`<div class="home-curio-rarity">${curioRarities.map(([key]) => `
        <div class="home-curio-rarity-${key}"><span aria-hidden="true">◇</span>${copy(key)}</div>`).join('')}</div>`);

    const content = {
        rarity: paragraph('rarityCopy') + rarity + curios(),
        pedestals: paragraph('pedestalsCopy') + renderCurioPedestals(),
        upgrading: paragraph('upgradingCopy') + `<div class="home-detail-pair">
            ${panel('ascension', '▱', paragraph('ascensionCopy') + paragraph('ascensionRarity'))}
            ${panel('leveling', '◉', paragraph('levelingCopy') + paragraph('levelingCost'))}
        </div>` + paragraph('upgradesCatalog') + curios(),
        production: paragraph('productionCopy') + statLink('production', 'curio_coins', 'ca') +
            panel('capacity', '⚠', paragraph('capacityCopy') + statLink('capacitySources', 'curio_coin_capacity', 'cs')),
        dismantling: paragraph('dismantlingCopy') + curios() + panel('essence', '♧', paragraph('essenceCopy'))
    };

    return `<article class="home-detail-article home-curio-detail ui-guide">
        ${intro}
        ${homepageDetails.curio.blocks.map(({ heading, icon }) => section(heading, icon, content[heading])).join('')}
    </article>`;
}

const petDiagramSprite = '/items/images/pets/basic_bat.png';

function renderPetTierProgression(tier, copy, sprite) {
    const cells = Array.from({ length: 6 }, (_, index) =>
        `<div class="home-pets-tier">${sprite(petDiagramSprite)}${tier} ${index + 1}</div>`);
    return renderDetailPanel(`
        <div class="home-pets-tiers">${cells.join('')}</div>
        <svg viewBox="0 0 300 18" width="100%" aria-hidden="true">
            <path d="M5 5H288L298 9 288 13H5Z" fill="currentColor"/>
        </svg>
        <div class="home-pets-ends"><span>${copy('minimum')}</span><span>${copy('maximum')}</span></div>
    `);
}

function renderPetUpgradeCycle(tier, level) {
    const states = [[1, 1], [1, 50], [2, 1]];
    return `<svg class="home-pets-cycle" viewBox="0 0 320 68" role="img"
        aria-label="${states.map(([rank, xpLevel]) => `${tier} ${rank}, ${level} ${xpLevel}`).join('; ')}">
        ${states.map(([rank, xpLevel], index) => `<g transform="translate(${112 * index})">
            <rect x="1" y="4" width="94" height="60" rx="6"/>
            <text class="home-pets-cycle-tier" x="48" y="27">${tier} ${rank}</text>
            <text x="48" y="46">${level} ${xpLevel}</text>
        </g>`).join('')}
        <path d="M99 34h10 l-4 -4 m4 4 l-4 4 M211 34h10 l-4 -4 m4 4 l-4 4"/>
    </svg>`;
}

function renderPetsDetail() {
    const message = key => t(`home.pets.${key}`);
    const copy = key => escapeMarkup(message(key));
    const term = (group, id, fallback) => escapeMarkup(gameTerm(group, id, fallback));
    const tier = term('petUi', 'pet_tier', message('tier'));
    const level = term('petUi', 'pet_level', message('level'));
    const knowledge = term('item', 'canned_knowledge', translateLabel('Canned Knowledge'));
    const sprite = src => `<img class="home-pets-sprite" src="${src}" alt="">`;
    const icon = symbol => `<span class="home-pets-icon" aria-hidden="true">${symbol}</span>`;
    const heading = (tag, key, symbol) =>
        `<${tag} class="home-detail-heading">${icon(symbol)}${copy(key)}</${tag}>`;
    const paragraph = key => `<p>${copy(key)}</p>`;
    const section = (key, symbol, content) =>
        `<section class="home-detail-section">${heading('h2', key, symbol)}${content}</section>`;
    const panel = (key, symbol, content) => renderDetailPanel(heading('h3', key, symbol) + content);
    const [stats, acquisition] = homepageDetails.pets.blocks;
    const statsLink = () => renderResourceLink(stats.resource);
    const flyoutItem = `<a class="home-text-link" ${linkAttributes({ href: '/items?i=ck' })}>${knowledge}</a>`;
    const upgrades = `<div class="home-detail-pair">
        ${panel('levelUp', '↑', paragraph('levelCopy'))}
        ${panel('tierUp', '▱', paragraph('tierCopy'))}
    </div>`;
    const arrow = '<svg class="home-pets-icon" width="15" height="12" viewBox="0 0 15 12" aria-hidden="true">' +
        '<path d="M1 6h12m-4-4 4 4-4 4" fill="none" stroke="currentColor"/></svg>';
    const flow = renderDetailPanel(`<div class="home-pets-flow">
        <div>${sprite('/shell/images/mechanics/pet-egg.png')}${copy('egg')}</div>
        ${arrow}
        <div>${sprite('/items/images/pets/slyme.png')}${term('petUi', 'slyme', message('slyme'))}</div>
        ${arrow}
        <div>${sprite(petDiagramSprite)}${copy('tierUp')}</div>
    </div>`);
    const services = renderDetailPanel([
        ['serviceTier', '▱'], ['reroll', '⤨'], ['skin', '◈']
    ].map(([key, symbol]) => `<div class="home-pets-service">
        ${icon(symbol)}<div><strong>${copy(key)}</strong>${paragraph(`${key}Copy`)}</div>
    </div>`).join(''));

    return `<article class="home-detail-article home-pets-detail ui-guide">
        ${paragraph('intro')}${statsLink()}
        ${section('acquisition', '◉', paragraph('acquisitionCopy') + renderResourceLink(acquisition.resource))}
        ${section('stats', '▱', paragraph('statsCopy') + renderPetTierProgression(tier, copy, sprite))}
        ${section('upgrades', '↗', upgrades +
            panel('cycle', '↻', renderPetUpgradeCycle(tier, level) + paragraph('cycleCopy')) +
            paragraph('reference') + statsLink() + panel('protection', '♢', paragraph('protectionCopy')))}
        ${section('instant', 'ϟ', `<p>${copy('instantBefore')}${flyoutItem}${copy('instantAfter')}</p>`)}
        ${section('slymes', '◉', paragraph('eggCopy') + paragraph('slymeCopy') + flow)}
        ${section('management', '♙', paragraph('managementCopy') + services)}
    </article>`;
}


const runeRarities = [
    ['common', 'rys'],
    ['rare', 'lum'],
    ['epic', 'ort'],
    ['legendary', 'vex']
];

// The example follows runes_rune_word_1 in bonuses/sources/runes.json.
const runeWordExample = {
    name: 'GOR + MU + HAS',
    runes: [
        ['gor', [['hp', 22, 'flat']]],
        ['mu', [['gold_multiplier', 1, 'percent']]],
        ['has', [['all_experience', 1, 'percent']]]
    ],
    bonuses: [['hp', 200, 'flat'], ['portal_kills', 1, 'flat'], ['all_experience', 10, 'percent']]
};

function renderRuneSprite(id) {
    return '<img class="home-runes-sprite" src="/items/images/runes/' + id + '.png" alt="">';
}

function renderRuneProgression(copy) {
    const arrow = '<svg class="home-runes-arrow" width="14" height="12" viewBox="0 0 14 12" aria-hidden="true">' +
        '<path d="M1 6h11m-4-4 4 4-4 4" fill="none" stroke="currentColor"/></svg>';
    const quantity = count => '<strong class="home-runes-quantity">' + count + arrow + '1</strong>';
    const progression = runeRarities.map(([rarity, id]) =>
        '<div class="home-runes-rarity is-' + rarity + '">' + renderRuneSprite(id) + copy(rarity) + '</div>');
    const fusion = runeRarities.slice(0, -1).map(([rarity, id], index) => {
        const [nextRarity, nextId] = runeRarities[index + 1];
        return '<div class="home-runes-fusion">' +
            '<div class="home-runes-transition"><span class="is-' + rarity + '" aria-label="' + copy(rarity) + '">' +
            renderRuneSprite(id) + '</span>' + arrow +
            '<span class="is-' + nextRarity + '" aria-label="' + copy(nextRarity) + '">' + renderRuneSprite(nextId) + '</span></div>' +
            '<div>' + quantity(3) + '<div class="home-runes-chance">' + (index === 0 ? '50%' : '33%') + '</div></div>' +
            '<div>' + quantity(index === 0 ? 6 : 9) + '<div class="home-runes-sure">100%</div></div></div>';
    });
    return [
        renderDetailPanel('<div class="home-runes-progression">' + progression.join(arrow) + '</div>'),
        renderDetailPanel(fusion.join(''))
    ];
}

function renderRuneComparison(copy, definitions) {
    const statLabels = { portal_kills: 'Portal Kills', all_experience: 'All Experience' };
    const bonuses = entries => entries.map(([id, value, type]) =>
        '<div>' + escapeMarkup(formatVal(value, unitFor(definitions, id, type), type)) + ' ' +
        escapeMarkup(statLabels[id] ? gameTerm('display', statLabels[id]) : gameTerm('stat', id)) + '</div>').join('');
    const sprites = runeWordExample.runes.map(([id]) => renderRuneSprite(id)).join('');
    const individual = runeWordExample.runes.map(([id, entries]) =>
        '<div><strong>' + escapeMarkup(gameTerm('item', 'rune_' + id)) + '</strong>' + bonuses(entries) + '</div>').join('');
    const word = '<strong>' + escapeMarkup(gameTerm('display', runeWordExample.name)) + '</strong>' + bonuses(runeWordExample.bonuses);
    const panel = (key, example, wordClass = '') => renderDetailPanel(
        '<strong>' + copy(key) + '</strong><div class="home-runes-examples' + wordClass + '">' + sprites + '</div>' +
        '<div>' + copy(key + 'Copy') + '</div><div class="home-runes-bonuses">' + example + '</div>');
    return '<div class="home-runes-comparison">' + panel('individual', individual) + panel('word', word, ' is-word') + '</div>';
}

function renderRunesDetail(definitions) {
    const copy = (key, params) => escapeMarkup(t('home.runes.' + key, params));
    const paragraph = (key, params) => '<p>' + copy(key, params) + '</p>';
    const [itemsLink, runeBonuses, unlockLink] = homepageDetails.runes.blocks.map(({ resource }) => renderResourceLink(resource));
    const section = (key, icon, body) => '<section class="home-detail-section">' +
        '<h2 class="home-detail-heading"><span class="home-runes-heading-icon" aria-hidden="true">' + icon + '</span>' +
        copy(key) + '</h2>' + body + '</section>';
    const [rarities, fusion] = renderRuneProgression(copy);
    return '<article class="home-detail-article home-runes-detail ui-guide">' +
        paragraph('intro', { runes: gameTerm('display', 'Runes'), act: gameTerm('display', 'Act 2') }) +
        itemsLink + runeBonuses +
        section('rarity', '▱', paragraph('rarityCopy') + rarities) +
        section('fusion', '⊕', paragraph('fusionCopy') + fusion) +
        section('words', '◇', paragraph('wordsCopy') + renderRuneComparison(copy, definitions) + runeBonuses) +
        section('sockets', '▦', paragraph('socketsCopy') + paragraph('unlockCopy', { gemShop: gameTerm('mechanic', 'gem_shop') }) +
            paragraph('socketLimitsCopy') +
            unlockLink) + '</article>';
}

const advancedClasses = [
    { id: 'warrior', name: 'Warrior', attribute: 'strength', tree: 'pwa', platforms: [[8, 64, 104, 5]] },
    { id: 'rogue', name: 'Rogue', attribute: 'dexterity', tree: 'pr', platforms: [[8, 64, 104, 5], [30, 34, 60, 5]] },
    { id: 'mage', name: 'Mage', attribute: 'intelligence', tree: 'pm', platforms: [[8, 64, 104, 5], [30, 39, 60, 5], [8, 14, 35, 5], [77, 14, 35, 5]] }
];

function renderDetailOverlayLink({ label, detail }) {
    return `<a class="${contextualLink}" href="/?detail=${detail}" data-home-overlay-detail="${detail}" aria-haspopup="dialog">${labelMarkup({ label })}</a>`;
}

function renderClassSprite(id) {
    return `<img class="home-class-sprite" src="${classGuideSprites[id]}" alt="">`;
}

function renderClassLocation(platforms) {
    return `<svg viewBox="0 0 120 80" aria-hidden="true">${platforms.map(([x, y, width, height]) => {
        const positions = width > 50 ? [0.2, 0.5, 0.8] : [0.5];
        return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="2"/>` +
            positions.map(position =>
                `<circle cx="${(x + width * position).toFixed(1)}" cy="${y - 5}" r="4"/>`).join('');
    }).join('')}</svg>`;
}

function renderClassesDetail() {
    const copy = (key, tag) => labelMarkup({ label: `home.classes.${key}` }, tag);
    const name = (key, tag = 'span') => {
        const [group, id] = key.split(':');
        return group === 'classGuide'
            ? `<${tag}>${escapeMarkup(gameTerm(group, id))}</${tag}>`
            : labelMarkup({ label: key }, tag);
    };
    const panel = 'ui-surface-row ui-surface-radius-sm ui-surface-pad-sm home-class-panel';
    const tile = content => `<div class="${panel} home-class-tile">${content}</div>`;
    const row = render => `<div class="home-class-grid">${advancedClasses.map(render).join('')}</div>`;
    const tree = code => renderResourceLink({ label: 'home.classes.tree', href: `/bonuses?v=i&iy=pr&is=${code}` });
    const section = (key, symbol, content) => `<section class="home-detail-section">
        <h2 class="home-detail-heading"><span class="home-class-section-icon" aria-hidden="true">${symbol}</span>${copy(key)}</h2>
        ${content}
    </section>`;

    return `<article class="home-detail-article home-classes-detail ui-guide">
        ${copy('intro', 'p')}
        ${tile(renderClassSprite('beginner') + name('classGuide:beginner', 'strong') + tree('pn'))}
        <svg class="home-class-branch" viewBox="0 0 300 30" preserveAspectRatio="none" aria-hidden="true">
            <path d="M150 0V10H50V25 M150 10V25 M150 10H250V25 M46 21L50 27L54 21 M146 21L150 27L154 21 M246 21L250 27L254 21" fill="none" stroke="currentColor" stroke-width="1.5" vector-effect="non-scaling-stroke"/>
        </svg>
        ${row(entry => tile(`
            ${renderClassSprite(entry.id)}${name(`display:${entry.name}`, 'strong')}
            <small>${copy('primaryAttribute')}</small>
            <span class="home-class-attribute home-class-${entry.id}">${name(`classGuide:${entry.attribute}`)}</span>
            <hr><small>${copy('focus')}</small>${copy(`${entry.id}.focus`)}
            ${tree(entry.tree)}
        `))}
        ${section('attributes', '▥', copy('attack', 'p') + copy('weapons', 'p'))}
        ${section('characterProgression', '⑂', copy('points', 'p') + copy('passives', 'p'))}
        ${section('choose', '⚖', `<div class="${panel}">${advancedClasses.map(entry => `
            <div class="home-class-entry">
                ${renderClassSprite(entry.id)}
                <div>
                    <strong>${name(`display:${entry.name}`)} - ${copy(`${entry.id}.stage`)}</strong>
                    ${copy(`${entry.id}.description`, 'p')}
                    ${entry.id === 'warrior' ? copy('warrior.penalty', 'p') : ''}
                </div>
            </div>`).join('')}</div>`)}
        ${section('activeSkills', 'ϟ', copy('online', 'p') + row(entry => tile(
            renderClassSprite(entry.id) + name(`display:${entry.name}`, 'strong') +
            renderClassLocation(entry.platforms) + copy(`${entry.id}.location`)
        )) + `<p>${renderDetailOverlayLink({ label: 'home.classes.combatLink', detail: 'combat' })}</p>`)}
    </article>`;
}

const difficultyMultipliers = [
    ['normal', 1],
    ['hard', 16],
    ['nightmare', 64]
];

function renderDifficultiesDetail({ links }) {
    const key = part => `home.difficulties.${part}`;
    const copy = (part, tag = 'p') => labelMarkup({ label: key(part) }, tag);
    const name = mode => escapeMarkup(gameTerm('difficulty', mode));
    const panel = content => `<div class="home-difficulties-panel ui-surface-panel ui-surface-pad-sm">${content}</div>`;
    const section = (part, icon, content) => `<section class="home-detail-section">
        ${renderDetailHeading(key(part), icon)}${content}
    </section>`;
    const matrix = `<table class="ui-comparison-table" aria-label="${escapeMarkup(t(key('availability')))}">
        <thead><tr><th scope="col">${copy('act', 'span')}</th>${difficultyMultipliers.map(([mode]) =>
            `<th scope="col">${name(mode)}</th>`).join('')}</tr></thead>
        <tbody>${[1, 2, 3].map(act => `<tr>
            <th scope="row">${escapeMarkup(gameTerm('display', `Act ${act}`))}</th>
            ${difficultyMultipliers.map(([mode]) => {
                const available = act < 3 || mode === 'normal';
                return `<td class="${available ? 'is-available' : 'is-unavailable'}">
                    <span aria-label="${escapeMarkup(t(key(available ? 'available' : 'unavailable')))}" role="img">${available ? '✓' : '–'}</span>
                </td>`;
            }).join('')}
        </tr>`).join('')}</tbody>
    </table>`;
    const maxMultiplier = difficultyMultipliers.at(-1)[1];
    const chart = `${copy('multiplier', 'small')}
        ${difficultyMultipliers.map(([mode, multiplier]) => `<div class="home-difficulty-multiplier is-${mode}">
            <div class="home-difficulty-label"><span>${name(mode)}</span><strong>×${multiplier}</strong></div>
            <div class="home-difficulty-track ui-bar-track" aria-hidden="true">
                <div class="home-difficulty-bar ui-bar" style="width:${100 * multiplier / maxMultiplier}%"></div>
            </div>
        </div>`).join('')}
        <small>${escapeMarkup(t(key('comparison'), {
            nightmare: gameTerm('difficulty', 'nightmare'),
            hard: gameTerm('difficulty', 'hard')
        }))}</small>`;
    return `<article class="home-detail-article home-difficulties-detail ui-guide">
        ${copy('intro')}${panel(matrix)}
        ${section('quantity', 'loot', copy('quantityCopy') + panel(chart) + copy('otherLoot'))}
        ${section('unique', 'difficulties', copy('uniqueCopy') + copy('bossLoot'))}
        ${section('selection', 'armor', copy('selectionCopy') + links.map(link => renderResourceLink(link, true, true)).join(''))}
    </article>`;
}

export function renderHomepageDetailMarkup(detail, definitions, failed = false) {
    if (detail.render) return detail.render({ labelMarkup, renderResourceLink, renderDetailTool, renderDetailHeading, renderGuideSprite, escapeMarkup });
    if (detail === homepageDetails.difficulties) return renderDifficultiesDetail(detail);
    if (detail === homepageDetails.curio) return renderCurioDetail(definitions);
    if (detail === homepageDetails.pets) return renderPetsDetail();
    if (detail === homepageDetails.runes) return renderRunesDetail(definitions);
    if (detail === homepageDetails['classes-talents']) return renderClassesDetail();
    return `<article class="home-detail-article${(detail.title === 'display:Mining' || detail.stackComparisonOnMobile) ? ' home-detail-mining' : ''}">
        ${failed ? renderLink({ label: 'home.statsUnavailable', href: '/bonuses' }, contextualLink) : ''}
        ${detail.blocks.map(block => renderDetailBlock(block, definitions)).join('')}
    </article>`;
}

function setOverlayTitle(overlay, title, icon) {
    const heading = overlay.panel.querySelector('.shell-popover-title');
    heading.textContent = title;
    if (overlay.panel.classList.contains('home-detail-overlay')) {
        heading.insertAdjacentHTML('afterbegin', renderDetailIcon(icon ?? 'attack'));
    }
}

export function resolveHomepageDetail(search) {
    const id = new URLSearchParams(search).get('detail');
    return Object.hasOwn(homepageDetails, id) ? id : null;
}

function translatePilotCopy(root) {
    for (const node of root.querySelectorAll('[data-i18n^="home.engineering."], [data-i18n="home.engineeringGoalCopy"]')) {
        node.textContent = engineeringMessage(node.dataset.i18n);
    }
    for (const node of root.querySelectorAll('[data-home-hourly-value]')) {
        node.textContent = t('home.engineering.hourly', { value: node.dataset.homeHourlyValue });
    }

    const bonfireCopy = root.querySelectorAll('[data-i18n^="home.bonfire."]');
    if (bonfireCopy.length) {
        for (const node of bonfireCopy) node.textContent = bonfireMessage(node.dataset.i18n);
    }

    const hunterCopy = root.querySelectorAll('[data-i18n="home.hunter.intro"], [data-i18n="home.hunter.discountCopy"], [data-i18n="home.hunter.bonuses"]');
    if (hunterCopy.length) {
        const terms = {
            hunter: gameTerm('mechanic', 'hunter'),
            act: gameTerm('display', 'Act 1'),
            gemShop: gameTerm('mechanic', 'gem_shop')
        };
        for (const node of hunterCopy) node.textContent = t(node.dataset.i18n, terms);
    }
    for (const node of root.querySelectorAll('[data-home-hunter-day]')) {
        node.textContent = t('home.hunter.day', { day: node.dataset.homeHunterDay });
    }

    const woodcutting = root.querySelectorAll('[data-i18n^="home.woodcutting."], [data-i18n="home.chopCopy"]');
    if (woodcutting.length) {
        const terms = {
            profession: gameTerm('display', 'Woodcutting'),
            charcoal: gameTerm('item', 'charcoal'),
            smeltery: gameTerm('display', 'Smeltery'),
            power: gameTerm('stat', 'woodcutting_power'),
            speed: gameTerm('stat', 'woodcutting_speed'),
            critChance: gameTerm('stat', 'woodcutting_crit_chance'),
            critDamage: gameTerm('stat', 'woodcutting_crit_damage'),
            multiloot: gameTerm('stat', 'woodcutting_multiloot'),
            dropQuantity: gameTerm('stat', 'drop_quantity'),
            offlineGains: gameTerm('stat', 'woodcutting_offline_gains')
        };
        for (const node of woodcutting) node.textContent = t(node.dataset.i18n, terms);
    }

    const mining = root.querySelectorAll('[data-i18n^="home.mining."]');
    if (mining.length) {
        const terms = {
            miningAfk: gameTerm('stat', 'mining_offline_gains'),
            miningSpeed: gameTerm('stat', 'mining_speed'),
            miningMultiloot: gameTerm('stat', 'mining_multiloot'),
            dropQuantity: gameTerm('stat', 'drop_quantity'),
            smeltery: gameTerm('display', 'Smeltery')
        };
        for (const node of mining) node.textContent = t(node.dataset.i18n, terms);
    }
    const nodes = root.querySelectorAll('[data-i18n^="home.pilot."], [data-i18n="home.killCopy"], [data-i18n="home.loot.bonusesCopy"], [data-i18n="home.loot.cardsRunesCopy"]');
    if (!nodes.length) return;
    const terms = {
        attack: gameTerm('stat', 'attack'),
        attackSpeed: gameTerm('stat', 'attack_speed'),
        movementSpeed: gameTerm('stat', 'movement_speed'),
        respawnTime: gameTerm('stat', 'respawn_time'),
        hp: gameTerm('stat', 'hp'),
        defence: gameTerm('stat', 'phys_defence'),
        offlineGains: gameTerm('stat', 'combat_offline_gains'),
        autoFight: gameTerm('combatUi', 'auto_fight'),
        skills: gameTerm('combatUi', 'skills'),
        combatMultiloot: gameTerm('stat', 'combat_multiloot'),
        dropQuantity: gameTerm('stat', 'drop_quantity')
    };
    for (const node of nodes) node.textContent = t(node.dataset.i18n, terms);
}

function renderOverlayBody(overlay, entry, definitions, failed) {
    overlay.body.innerHTML = entry.detail
        ? renderHomepageDetailMarkup(entry.detail, definitions, failed)
        : renderMechanicsOverlayMarkup(entry.card, definitions, failed);
    translateMarkup(overlay.body);
    translatePilotCopy(overlay.body);
    overlay.position();
}

export function getHomepageGoalPositions(heights, columns, gap) {
    const nextOffset = Array(columns).fill(0);
    const cards = heights.map((height, index) => {
        const column = index % columns;
        const top = nextOffset[column];
        nextOffset[column] += height + gap;
        return { column, top };
    });
    return { cards, height: Math.max(0, ...nextOffset.map(offset => offset - gap)) };
}

function observeHomepageGoals(grid, view) {
    if (!grid || !view.ResizeObserver) return;
    const cards = [...grid.children];
    const observer = new view.ResizeObserver(() => {
        if (!grid.clientWidth) return;
        const styles = view.getComputedStyle(grid);
        const columns = Number(styles.getPropertyValue('--home-goal-columns'));
        const gap = parseFloat(styles.columnGap);
        if (columns === 1) {
            grid.removeAttribute('data-packed');
            return;
        }

        grid.setAttribute('data-packed', '');
        const placement = getHomepageGoalPositions(
            cards.map(card => card.getBoundingClientRect().height), columns, gap
        );
        const width = (grid.getBoundingClientRect().width - (columns - 1) * gap) / columns;
        placement.cards.forEach(({ column, top }, index) => {
            cards[index].style.setProperty('--home-goal-inline', `${column * (width + gap)}px`);
            cards[index].style.setProperty('--home-goal-block', `${top}px`);
        });
        grid.style.setProperty('--home-goal-height', `${placement.height}px`);
    });
    observer.observe(grid);
    for (const card of cards) observer.observe(card);
}

export function bindAboutSection(mount) {
    const view = mount.ownerDocument.defaultView;
    let active;
    let routeClosing = false;
    let statDefinitions = [];
    let failed = false;

    const loadStats = readHomepageData('/bonuses/bonuses.json')
        .then(data => { statDefinitions = data.bonus_types; })
        .catch(() => { failed = true; })
        .then(() => {
            for (const node of mount.querySelectorAll('[data-home-goal-stats]')) {
                const card = homepageGoals[Number(node.dataset.homeGoalStats)];
                node.innerHTML = renderStatLinks(card, statDefinitions, failed);
                translateMarkup(node);
            }
        });

    translatePilotCopy(mount);

    function refreshLanguage() {
        translatePilotCopy(mount);
        for (const node of mount.querySelectorAll('[data-home-display]')) {
            node.textContent = translateLabel(node.dataset.homeDisplay);
        }
        if (!active) return;
        const { overlay } = active;
        if (active.detail?.render) overlay.body.innerHTML = renderHomepageDetailMarkup(active.detail, statDefinitions, failed);
        if (active.id === 'curio') overlay.body.innerHTML = renderCurioDetail(statDefinitions);
        if (active.id === 'pets') overlay.body.innerHTML = renderPetsDetail();
        if (active.id === 'runes') overlay.body.innerHTML = renderRunesDetail(statDefinitions);
        if (active.id === 'classes-talents') overlay.body.innerHTML = renderClassesDetail();
        if (active.id === 'difficulties') overlay.body.innerHTML = renderDifficultiesDetail(homepageDetails.difficulties);
        const title = active.title();
        overlay.panel.setAttribute('aria-label', title);
        setOverlayTitle(overlay, title, active.icon);
        overlay.panel.querySelector('.ui-overlay-close').setAttribute('aria-label', t('catalog.close'));
        for (const node of overlay.body.querySelectorAll('[data-home-display]')) {
            node.textContent = translateLabel(node.dataset.homeDisplay);
        }
        translateMarkup(overlay.body);
        translatePilotCopy(overlay.body);
        overlay.position();
    }

    function updateDetailUrl(id) {
        const url = new URL(view.location.href);
        if (id) url.searchParams.set('detail', id);
        else url.searchParams.delete('detail');
        const method = id ? 'pushState' : 'replaceState';
        view.history[method](view.history.state, '', url);
    }

    function showEntry(trigger, entry) {
        const title = () => {
            if (!entry.detail) return trigger.querySelector('strong').textContent;
            const [key, term] = entry.detail.title.split(':');
            return term ? gameTerm(key, term) : t(key);
        };
        const navigation = entry.detail && mount.ownerDocument.getElementById('shell-shared-header');
        const overlay = openOverlay(trigger, {
            title: title(),
            closeLabel: t('catalog.close'),
            panelClass: 'home-overlay',
            bodyClass: 'home-overlay-content',
            desktopVerticalBounds: navigation ? { topBoundary: navigation, inset: 16 } : undefined,
            mobilePresentation: entry.detail || entry.card?.fullscreen ? 'fullscreen' : 'sheet',
            onClose() {
                active = null;
                if (!routeClosing && entry.id && resolveHomepageDetail(view.location.search) === entry.id) {
                    updateDetailUrl(null);
                }
            }
        });
        overlay.panel.querySelector('.ui-overlay-close').classList.add('ui-button-surface', 'ui-button-close');
        if (entry.detail) {
            overlay.panel.classList.add('home-detail-overlay');
            if (entry.detail.panelVariant) overlay.panel.classList.add(entry.detail.panelVariant);
            overlay.body.classList.add('home-detail-content');
            setOverlayTitle(overlay, title(), entry.detail.icon);
        }
        active = { overlay, title, icon: entry.detail?.icon, id: entry.id, detail: entry.detail };
        renderOverlayBody(overlay, entry, statDefinitions, failed);
        overlay.body.addEventListener('click', event => {
            const link = event.target.closest('[data-home-overlay-detail]');
            if (!link || event.defaultPrevented || event.button !== 0 ||
                event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            const id = link.dataset.homeOverlayDetail;
            const target = mount.querySelector(`[data-home-detail="${id}"]`);
            if (!target) return;
            event.preventDefault();
            updateDetailUrl(id);
            openDetail(target, id);
        });
        if ((entry.detail || entry.card?.stats?.length) && !statDefinitions.length && !failed) {
            loadStats.then(() => {
                if (active?.overlay === overlay) renderOverlayBody(overlay, entry, statDefinitions, failed);
            });
        }
    }

    function openDetail(trigger, id) {
        if (active?.overlay.trigger === trigger) return;
        showEntry(trigger, { id, detail: homepageDetails[id] });
    }

    function syncDetail(search) {
        const id = resolveHomepageDetail(search);
        if (!id) return;
        const trigger = mount.querySelector(`[data-home-detail="${id}"]`);
        if (!trigger) return;
        trigger.scrollIntoView({ block: 'nearest' });
        openDetail(trigger, id);
    }

    mount.addEventListener('click', event => {
        const trigger = event.target.closest('[data-home-detail], [data-home-card]');
        if (!trigger) return;
        const { homeDetail, homeCard } = trigger.dataset;
        if (homeDetail) {
            if (resolveHomepageDetail(view.location.search) !== homeDetail) updateDetailUrl(homeDetail);
            openDetail(trigger, homeDetail);
            return;
        }
        const [section, index] = homeCard.split(':').map(Number);
        showEntry(trigger, { card: homepageSections[section].cards[index] });
    });

    observeHomepageGoals(mount.querySelector('.home-goal-grid'), view);
    enhanceHomepageIcons(mount).catch(() => {});
    return {
        close() {
            routeClosing = true;
            active?.overlay.close();
            routeClosing = false;
        },
        refreshLanguage,
        syncDetail
    };
}

import { renderQuests } from './homepageQuests.js?v=51c1f5b3a3';
import cardData from '../../cards/cards.json?v=4f25bf6132' with { type: 'json' };
import { availableCardModes } from '../../cards/app/cardDataModel.js?v=3c6beeba3f';
import { effectiveRouteHash, effectiveRouteSearch, publishedRouteDestination } from '../routing/routeResolver.js?v=93682ee61f';
import { publishedLinkHref, refreshPublishedLinks, syncPublishedMetadata } from '../routing/publishedRoutes.js?v=1ba8cdb95c';
import { paintGuidePlots } from '../ui/guidePlots.js?v=7824861aa3';
import { localeState } from '../../i18n/localeState.js?v=4b16b5aec1';
import { gameTerm, t, translateLabel, translateMarkup } from '../../i18n/locale.js?v=0b32622e94';
import { formatVal, unitFor } from '../../bonuses/lib/utils.js?v=c411872a46';
import { atlasSourcePathToImageAsset } from '../lib/imageAtlas.js?v=2593e30b08';
import { openOverlay } from '../ui/overlays.js?v=dde5391c8e';
import { createGuideAtlasSprite, getGuideCardIconSource, escapeMarkup, guideArtAttributes, renderGuideIcon, renderGuideSprite, stageHomepageImages } from '../ui/guideIcons.js?v=f510620d12';
import { bonusDestination, classGuideSprites, link as homepageLink, difficultiesSprite, homepageDetailHref, homepageDetailKeys, homepageDetails, homepageGuideNavigation, homepageGuideSections, homepageGoals, homepageGuides, homepageSections } from './homepageContent.js?v=b405639c98';

const atlasUrl = new URL('../../generated/image-atlas-manifest.json?v=bfcbba28b3', import.meta.url);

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
        : label.startsWith('home.loneWolf.') || label.startsWith('home.difficulties.') || label.startsWith('home.curio.') || label.startsWith('home.pets.') || label.startsWith('home.runes.') || label === 'catalog.type.pet' ? t(label)
        : label.startsWith('home.bonfire.') ? bonfireMessage(label)
            : label.startsWith('item:') || ['display:Engineer', 'display:Runes'].includes(label) ? gameTerm(...label.split(':'))
                : '';
    return displayLabel
        ? `<${tag} data-home-display="${escaped}">${escapeMarkup(translateLabel(label))}</${tag}>`
        : `<${tag} data-i18n="${escaped}">${escapeMarkup(copy)}</${tag}>`;
}

function linkAttributes(destination, shellNavigation = true) {
    const href = publishedLinkHref(destination.href);
    if (!shellNavigation && href === destination.href) return `href="${escapeMarkup(href)}"`;
    const route = destination.route && !destination.href.includes('?')
        ? ` data-shell-route="${destination.route}"`
        : '';
    const detail = destination.detail ? ` data-home-overlay-detail="${destination.detail}"` : '';
    return `href="${escapeMarkup(href)}" data-shell-link${route}${detail}`;
}

function renderLink(destination, classes, {
    shellNavigation, content = labelMarkup(destination), icon = '', attributes = ''
} = {}) {
    return `<a class="${classes}" ${linkAttributes(destination, shellNavigation)}${attributes}>${icon}${content}</a>`;
}

export function hasHomepageOverlay(card) {
    return Boolean(card.detail || card.stats?.length || card.related?.length);
}

function renderIcon(icon) {
    const [fallback, itemId] = icon;
    const image = getGuideCardIconSource(icon);
    const artwork = image
        ? `<img class="home-sprite" src="${escapeMarkup(image)}" alt="">`
        : fallback;
    const item = itemId ? ` data-home-sprite="${itemId}"` : '';
    return `<span class="home-icon" aria-hidden="true"${item}>${artwork}</span>`;
}

function renderCard(card, sectionIndex, cardIndex) {
    const hasOverlay = hasHomepageOverlay(card);
    const legacy = card.detail ? homepageDetailHref(card.detail) : '';
    const href = publishedLinkHref(legacy);
    const tag = hasOverlay && href === legacy ? 'button' : 'a';
    const attributes = hasOverlay
        ? `${tag === 'button' ? 'type="button"' : `href="${escapeMarkup(href)}"`} aria-haspopup="dialog" aria-expanded="false" data-home-card="${sectionIndex}:${cardIndex}"${card.detail ? ` data-home-detail="${card.detail}"` : ''}`
        : linkAttributes(card.primary);
    return `<${tag} class="home-card ui-surface-link ui-surface-radius-sm${hasOverlay ? '' : ' ui-contextual-link'}" ${attributes}>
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
    return links.map(link => `<li>${renderLink(link, 'ui-stat-link')}</li>`).join('');
}

function isCalculatorLink({ href }) {
    return href.startsWith('/tools?');
}

function renderCalculatorLink(link, options) {
    return renderLink(link, 'ui-calculator-link', { ...options, icon: renderCalculatorIcon() });
}

function renderQuestLink(label, href) {
    return renderLink(homepageLink(label, href), 'ui-stat-link', { content: escapeMarkup(label) });
}

function renderResourceLink(link, options) {
    return isCalculatorLink(link)
        ? renderCalculatorLink(link, options)
        : renderLink(link, 'ui-contextual-link', options);
}

function renderDetailResource(link) {
    return `<div class="home-detail-resource">${renderGuideDestination(link)}</div>`;
}

function renderResourceItem(link) {
    return `<li>${renderResourceLink(link)}${link.note
        ? ` <span class="home-link-note">${labelMarkup({ label: link.note })}</span>` : ''}</li>`;
}

function renderGoalDetailTrigger(card) {
    const legacy = homepageDetailHref(card.detail);
    const href = publishedLinkHref(legacy);
    const tag = href === legacy ? 'button' : 'a';
    const attributes = tag === 'button' ? 'type="button"' : `href="${escapeMarkup(href)}"`;
    return `<${tag} ${attributes} class="home-detail-trigger ui-contextual-link ui-button-text" data-home-detail="${card.detail}"
        aria-haspopup="dialog" aria-expanded="false" data-i18n="${card.trigger}"
        ${card.triggerLabel ? `data-i18n-aria-label="${card.triggerLabel}"` : ''}></${tag}>`;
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
        ${renderResourceLink(card.links[0])}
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
            ${card.links.map(renderResourceItem).join('')}
        </ul>
    </article>`;
}

const compactLink = 'home-compact-link ui-button-surface ui-button-action';

function renderLinkSection({ id, links, shellNavigation }) {
    return `<section class="ui-surface-panel ui-surface-bordered ui-surface-radius-sm ui-surface-pad-md">
        <h2 data-i18n="home.${id}"></h2>
        <div class="home-link-grid">${links.map(link => renderLink(link, `${compactLink} ui-contextual-link`, { shellNavigation })).join('')}</div>
    </section>`;
}

const gameVersion = '0.401.2';

function renderSiteVersion(buildDate) {
    return `<p class="site-version"><span>
            <span><svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" viewBox="0 2 24 24" aria-hidden="true"><path d="M6 7h12c2 0 3 2 4 7l.3 2c.4 3-2 4-4 2l-3-3H9l-3 3c-2 2-4.4 1-4-2l.3-2C3 9 4 7 6 7Z"/><path d="M7 10v4m-2-2h4m7-1h.01m3 2h.01"/></svg> ${labelMarkup({ label: 'home.gameVersion', localized: true })} <strong>${gameVersion}</strong></span>
            <span><svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" viewBox="0 2 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg> ${labelMarkup({ label: 'home.siteUpdated', localized: true })} <strong><time datetime="${buildDate}">${formatBuildDate(buildDate)}</time></strong></span>
        </span></p>`;
}

function formatBuildDate(date) {
    return new Intl.DateTimeFormat(localeState.current, {
        year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC'
    }).format(new Date(date));
}

export function renderAboutSectionMarkup(definitions = [], buildDate = globalThis.document?.documentElement?.dataset?.buildDate) {
    return `
        <div class="layout about-view about-mobile-browser">
            <div class="content-center about-shell">
                <div class="home-hero" id="home-search-slot">
                    <h1>${labelMarkup({ label: 'home.title' })}</h1>
                    <p>${labelMarkup({ label: 'home.intro' })}</p>
                    ${renderSiteVersion(buildDate || new Date().toISOString().slice(0, 10))}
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
                <footer class="home-hero">
                    <p><span>${renderLink({
                        href: 'https://github.com/badbotexe/evi/blob/main/LICENSE.md',
                        label: 'home.dataLicense',
                        localized: true
                    }, 'ui-contextual-link ui-link-with-icon', {
                        shellNavigation: false,
                        icon: renderGuideIcon('document'),
                        attributes: ' data-contextual-link="plain"'
                    })}</span></p>
                </footer>
            </div>
        </div>
    `;
}

async function readHomepageData(url) {
    const response = await fetch(url, { cache: 'no-cache' });
    if (!response.ok) throw new Error(`Could not load ${url}: ${response.status}`);
    return response.json();
}

function homepageAtlasAsset(manifest, path) {
    return atlasSourcePathToImageAsset(manifest, path, value => new URL(value, atlasUrl).href);
}

function loadSprite(url) {
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.addEventListener('load', resolve, { once: true });
        image.addEventListener('error', reject, { once: true });
        image.src = url;
    });
}

export { stageHomepageImages };

export async function enhanceHomepageAtlasImages(root, { manifest, createAssetNode, preload }, { staged = false } = {}) {
    if (!manifest && !staged) return;
    const images = root.querySelectorAll(staged ? '[data-home-src]' : 'img[src^="/shell/images/"]');
    await Promise.all(Array.from(images, async image => {
        const source = image.getAttribute(staged ? 'data-home-src' : 'src');
        const asset = homepageAtlasAsset(manifest, source);
        const embedded = image.localName === 'image';

        if (staged) image.removeAttribute('data-home-src');
        if (!asset || !await preload(asset.url).then(() => true, () => false)) {
            if (staged) image.setAttribute(embedded ? 'href' : 'src', source);
            return;
        }
        if (!image.parentNode) return;

        const alt = image.alt ?? '';
        const sprite = createAssetNode(asset, alt, embedded ? '' : image.className, image.ownerDocument);
        sprite.setAttribute('data-home-atlas', '');
        if (!alt) sprite.setAttribute('aria-hidden', 'true');
        if (embedded) {
            for (const attribute of ['x', 'y', 'width', 'height']) {
                sprite.setAttribute(attribute, image.getAttribute(attribute));
            }
        }
        if (image.hasAttribute('data-guide-art')) {
            sprite.setAttribute('data-guide-art', '');
            sprite.setAttribute('style', image.getAttribute('style'));
        }
        image.replaceWith(sprite);
    }));
}

function createHomepageAtlasResources() {
    const preloads = new Map();
    function preload(url) {
        if (!preloads.has(url)) preloads.set(url, loadSprite(url));
        return preloads.get(url);
    }
    return readHomepageData(atlasUrl).catch(() => null).then(manifest => ({
        manifest, createAssetNode: createGuideAtlasSprite, preload
    }));
}

function renderOverlayGroup(label, listClass, links, divided = false) {
    if (!links) return '';
    return `<section${divided ? ' class="ui-guide-divider ui-guide-divider-before"' : ''}>
        ${renderDetailHeading(label, null, { tag: 'h4' })}
        <ul class="${listClass}" role="list">${links}</ul>
    </section>`;
}

export function renderMechanicsOverlayMarkup(card, definitions, failed = false) {
    const destinations = [card.primary, ...(card.related ?? [])].filter(Boolean);
    const tools = destinations.map(link => `<li>${renderGuideDestination(link)}</li>`).join('');
    const stats = card.stats?.length ? renderStatLinks(card, definitions, failed) : '';
    return `
        ${renderOverlayGroup('home.stats', 'home-overlay-stats', stats)}
        ${renderOverlayGroup('home.related', 'home-overlay-links', tools, Boolean(stats))}
    `;
}

const detailSprites = {
    camp: '/shell/images/mechanics/camp.png?v=c53d891ad8',
    difficulties: difficultiesSprite,
    engineer: '/shell/images/mechanics/engineer.png?v=9fdd456e5e',
    engineeringSpeed: '/items/images/engineer/blueprint.png?v=bd6dace299',
    engineeringUpgrades: '/bonuses/images/engineer_upgrades/remote_engineering.png?v=7f3ee62ec2',
    engineeringBalance: '/items/images/engineer/idea.png?v=aabed75749',
    bonfire: '/shell/images/mechanics/bonfire.png?v=a5f843a585',
    curio: '/shell/images/mechanics/curios.png?v=24edd58f5f',
    pets: '/shell/images/mechanics/pets.png?v=c97029d64e',
    runes: '/shell/images/mechanics/runes.png?v=f515672ddb',

    sacrificeRefund: '/bonuses/images/engineer_upgrades/humble_sacrifices.png?v=74431d7d4c',
    anvil: '/shell/images/mechanics/smithing.png?v=d7251243d6',
    hunter: '/shell/images/mechanics/hunter.png?v=f86f6857cf',
    hunterCostReduction: '/bonuses/images/hunter_upgrades/hunter_cost_reduction.png?v=71d00bc467',
    hunterRefund: '/bonuses/images/engineer_upgrades/hunter_tax_returns.png?v=2c952e64b1',
    hunterCostCruncher: '/bonuses/images/gem_shop/hunter_cost_cruncher.png?v=e492690721',
    attack: '/items/images/gear/act1/copper_sword.png?v=09f867792a',
    loot: '/items/images/gold.png?v=68c77ec774',
    cards: '/items/images/cards/hard/act1_hard_card.png?v=6c30c996dd',
    time: '/items/images/usables/1_hour_hourglass.png?v=d6840536f9',
    fuel: '/items/images/materials/act1/solid_fuel.png?v=c6508299d4',
    armor: '/bonuses/images/hourglass/phys_defence.png?v=a80cf45e7f',
    afk: '/bonuses/images/hourglass/combat_offline_gains.png?v=d69529b3a5',
    pickaxe: '/items/images/gear/act1/copper_pickaxe.png?v=70d0b2c4f4',
    smeltery: '/items/images/smeltery/copper_bar.png?v=ed80dc7d62',
    miningSpeed: '/bonuses/images/progression/mining_speed.png?v=bc9381d8cf',
    miningLoot: '/bonuses/images/progression/mining_multiloot.png?v=c1e138d2fc',
    miningAfk: '/bonuses/images/hourglass/mining_offline_gains.png?v=e9e48213a2',
    axe: '/items/images/gear/act1/copper_axe.png?v=c03dfe69fc',
    charcoal: '/items/images/smeltery/charcoal.png?v=80e376486f',
    woodSpeed: '/bonuses/images/progression/woodcutting_speed.png?v=0b4b0da516',
    woodLoot: '/bonuses/images/progression/woodcutting_multiloot.png?v=5b1e663cf6',
    woodAfk: '/bonuses/images/hourglass/woodcutting_offline_gains.png?v=078fc06fa5',
    fishingRod: '/items/images/gear/act1/ash_fishing_rod.png?v=5b6670d50b',
    fishingAfk: '/bonuses/images/progression/fishing_offline.png?v=05acbdb3f2'
};

function renderCalculatorIcon(classes = '') {
    return renderGuideIcon('calculator', classes);
}

function renderDetailIcon(icon) {
    if (icon === 'calculator') return renderCalculatorIcon('ui-guide-icon-heading home-detail-icon');
    const src = detailSprites[icon];
    return `<img class="home-detail-icon" src="${src}" alt=""${guideArtAttributes(src)}>`;
}

function renderDetailChecks(checks) {
    return `<div class="home-detail-checks">${checks.map(([label, positive], index) => `
        <div${index === 0 ? ' class="ui-guide-divider ui-guide-divider-before"' : ''}>
            ${renderGuideIcon(positive ? 'check' : 'cross', positive ? 'ui-guide-positive' : 'ui-guide-critical')}
            ${labelMarkup({ label })}
        </div>`).join('')}</div>`;
}

function renderDiagramArrow(direction, { graphic = 'guide', color, spaced = false } = {}) {
    const tone = color === 'currentColor' ? 'ui-diagram-arrow-inherit'
        : color === 'var(--diagram-muted)' ? 'ui-guide-muted'
            : direction === 'up' || direction === 'rising' ? 'ui-guide-positive' : 'ui-guide-gold';
    const name = graphic === 'rune' ? 'rune-arrow' : 'arrow-' + direction;
    const classes = ['ui-diagram-arrow', 'ui-diagram-arrow-' + direction, tone];
    if (spaced) classes.push('ui-diagram-arrow-spaced');
    return renderGuideIcon(name, classes.join(' '));
}

function renderDiagramFlow(steps, { classes = '', separator = '' } = {}) {
    return `<div class="ui-diagram-flow${classes ? ' ' + classes : ''}">${steps.join(separator)}</div>`;
}

function renderDiagramStep(content, classes = '') {
    return `<div class="ui-diagram-step${classes ? ' ' + classes : ''}">${content}</div>`;
}

function renderDetailHeading(label, icon, {
    tag = 'h3', image, vector, classes, localized = false,
    content = labelMarkup({ label, localized }), subheading = false, inline = false
} = {}) {
    const graphic = image ?? (vector
        ? renderGuideIcon(vector, 'ui-guide-icon-heading ui-guide-heading-symbol')
        : icon ? renderDetailIcon(icon) : '');
    const body = inline ? `<span>${graphic}${graphic ? ' ' : ''}${content}</span>` : graphic + content;
    const headingClasses = ['ui-guide-heading', subheading && 'ui-guide-subheading', classes].filter(Boolean).join(' ');
    return `<${tag} class="${headingClasses}">${body}</${tag}>`;
}

function renderDetailPanel(content, { tag = 'section', classes = 'ui-guide-panel-flow', definitions, failed, bonusRows } = {}) {
    if (typeof content === 'string') {
        return `<${tag} class="ui-guide-panel ${classes}">${content}</${tag}>`;
    }

    const detail = content;
    const context = {
        sectionStack: detail.sectionStack,
        bonusRows,
        stackComparisonOnMobile: detail.title === 'display:Mining' || detail.stackComparisonOnMobile,
        visuals: guideVisuals
    };
    if (detail.visuals) {
        context.visuals = detail.visuals({
            labelMarkup, renderGuideSprite, renderDiagramArrow, renderDiagramFlow, renderDiagramStep, renderDiagramCanvas, renderDiagramLabel, renderGuideIcon, escapeMarkup
        });
    }
    const unavailable = failed && detail.showStatsUnavailable !== false
        ? renderResourceLink({ label: 'home.statsUnavailable', href: '/bonuses' })
        : '';
    const blocks = detail.blocks.map(block => renderDetailBlock(block, definitions, context)).join('');
    return `<article class="${detail.articleClasses ?? 'home-detail-article'}">${unavailable}${blocks}</article>`;
}

function renderDetailComparison(panels, definitions, stackOnMobile) {
    return `<div class="ui-guide-pair ui-guide-pair-spaced${stackOnMobile ? ' ui-guide-pair-collapse' : ''}">${panels.map(({ heading, paragraph, inline, icon, checks, emphasis, emphasisCopy, vector, count, tone, resources = [] }) =>
        renderDetailPanel(`
            ${renderDetailHeading(heading, icon)}
            ${inline ? renderDetailInline(inline, definitions) : paragraph ? labelMarkup({ label: paragraph }, 'p') : ''}
            ${vector ? `<div class="ui-guide-icon-tiles ui-guide-icon-tiles-compact${tone ? ' ' + tone : ''}" aria-hidden="true">${Array.from({ length: count },
                () => renderGuideIcon(vector, 'ui-guide-icon-info')).join('')}</div>` : ''}
            ${emphasis ? `<p${vector ? ' class="ui-guide-value"' : ''}>${labelMarkup({ label: emphasis }, 'strong')}${emphasisCopy ? ` ${labelMarkup({ label: emphasisCopy })}` : ''}</p>` : ''}
            ${checks ? renderDetailChecks(checks) : ''}
            ${resources.map(link => renderGuideDestination(link)).join('')}
        `, vector ? { classes: 'ui-guide-panel-flow ui-guide-panel-mobile-compact ui-guide-comparison-summary ui-diagram-centered' } : undefined)).join('')}</div>`;
}

function renderDetailStat(stat, definitions) {
    const { id, label = `stat:${id}` } = typeof stat === 'string' ? { id: stat } : stat;
    const destination = bonusDestination(id, definitions);
    return destination
        ? renderLink({ ...destination, label, displayLabel: false }, 'ui-stat-link')
        : labelMarkup({ label });
}

function renderDetailStatGroup(stats, definitions) {
    return `<div class="home-detail-stat-links">${stats.map(id => renderDetailStat(id, definitions)).join('')}</div>`;
}

function renderDetailInline({ before, link, linkOnly, stat, after, punctuation = '', parts }, definitions) {
    if (parts) {
        return `<p>${parts.map(part => typeof part === 'string'
            ? labelMarkup({ label: part })
            : renderGuideDestination(part, { inline: true })).join('')}</p>`;
    }
    const renderInlineLink = linkOnly ? renderResourceLink : renderGuideDestination;
    return `<p>${before ? labelMarkup({ label: before }) : ''}${link
        ? renderInlineLink(link, { inline: true })
        : renderDetailStat(stat, definitions)}${after ? labelMarkup({ label: after }) : ''}${punctuation}</p>`;
}

function renderDropFrequencies(rows, {
    labels = ['stat:drop_quantity', 'home.loot.frequency'],
    rowLabel = quantity => `<span>${quantity}</span>`,
    rowValue = frequency => `×${frequency}`
} = {}) {
    const max = Math.max(...rows.map(([, frequency]) => frequency));
    return `<div class="home-detail-frequencies ui-guide-divider ui-guide-divider-before">
        <div class="home-detail-frequency-label">
            ${labels.map(label => labelMarkup({ label })).join(' / ')}
        </div>
        ${rows.map(([quantity, frequency]) => `<div class="home-detail-frequency-row">
            ${rowLabel(quantity)}
            <div class="ui-bar" aria-hidden="true" style="width: ${frequency / max * 100}%"></div>
            <span>${rowValue(frequency)}</span>
        </div>`).join('')}
    </div>`;
}

function renderStackedDetailPanels(panels, definitions) {
    return `<div class="ui-guide-stack">${panels.map(({ heading, icon, entries = [], frequencies, paragraphs = [], resources = [] }) =>
        renderDetailPanel(`
            ${heading ? renderDetailHeading(heading, icon) : ''}
            ${paragraphs.map(label => labelMarkup({ label }, 'p')).join('')}
            ${resources.length ? `<div class="ui-guide-stack">${resources.map(link => renderGuideDestination(link)).join('')}</div>` : ''}
            ${entries.map(({ stat, copy }, index) => `<div class="home-detail-panel-entry${index ? ' ui-guide-divider ui-guide-divider-before' : ''}">
                ${renderDetailStat(stat, definitions)}
                ${labelMarkup({ label: copy }, 'p')}
            </div>`).join('')}
            ${frequencies ? renderDropFrequencies(frequencies) : ''}
        `)).join('')}</div>`;
}

function renderDiagramCanvas(graphic, labels = '', classes = '', { scroll = true } = {}) {
    const canvas = `<div class="ui-diagram-canvas${classes ? ' ' + classes : ''}">${graphic}${
        labels ? `<div aria-hidden="true">${labels}</div>` : ''
    }</div>`;
    return scroll ? `<div class="ui-diagram-scroll">${canvas}</div>` : canvas;
}

function renderDiagramLabel(content, x, y, classes = '') {
    return `<span class="ui-diagram-label${classes ? ' ' + classes : ''}" style="--diagram-x:${x}%;--diagram-y:${y}%">${content}</span>`;
}

function renderHitChart(hits, required, mode, copyPrefix) {
    const online = mode === 'online';
    const baseline = online ? 100 : 70;
    const height = online ? 126 : 90;
    const threshold = baseline - required / 2;
    const labels = hits.map((power, index) => {
        const x = (43 + index * 78) / 320 * 100;
        const name = index === 2 ? 'criticalHit' : 'normalHit';
        return renderDiagramLabel(power, x, (baseline - power / 2 - 6) / height * 100) +
            (online ? renderDiagramLabel(labelMarkup({ label: `home.mining.${name}` }), x, 117 / height * 100,
                'ui-diagram-label-caption') : '');
    }).join('');
    const bars = hits.map((power, index) => {
        const tone = power >= required ? ' is-sufficient' : '';
        return `<span class="home-detail-hit-bar${tone}" style="--hit-x:${(20 + index * 78) / 3.2}%;--hit-y:${(baseline - power / 2) / height * 100}%;--hit-height:${power / 2 / height * 100}%"></span>`;
    }).join('');
    return renderDiagramCanvas(`<div class="home-detail-hit-chart" style="--hit-chart-height:${height}" role="img"
        data-i18n-aria-label="${copyPrefix}.${mode}Chart">
        ${bars}<span class="home-detail-threshold" style="--hit-y:${threshold / height * 100}%"></span>
    </div>`, labels, 'home-detail-hit-figure');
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
        <dl>${Object.entries(labels).map(([key, value]) => `<div>${(key === 'critChance' ? copy : common)(key, 'dt')}<dd class="ui-guide-value">${value}</dd></div>`).join('')}</dl>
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

function renderDetailTool(tool, { inline = false } = {}) {
    const description = tool.note ?? tool.toolDescription;
    if (!description) throw new Error('Guide tool needs a localized description: ' + tool.href);
    const note = labelMarkup({ label: description, localized: true });
    const shape = inline ? 'span' : 'div';
    const classes = ['ui-guide-tool'];
    if (inline) classes.push('ui-guide-tool-inline');
    if (isCalculatorLink(tool)) classes.push('ui-guide-tool-calculator');
    else if (tool.icon) classes.push('ui-guide-tool-with-icon');
    const icon = !isCalculatorLink(tool) && tool.icon ? renderDetailIcon(tool.icon) : '';
    const link = renderResourceLink(tool);
    const descriptionMarkup = tool.descriptionBefore
        ? `<p>${note}</p>`
        : `<span class="ui-guide-tool-description">${note}</span>`;
    return `<${shape} class="${classes.join(' ')}">${icon}${tool.descriptionBefore
        ? descriptionMarkup + link : link + descriptionMarkup}</${shape}>`;
}

function renderGuideDestination(link, options) {
    return isCalculatorLink(link) ? renderDetailTool(link, options) : renderResourceLink(link);
}

function renderHunterDiscount({ rows, calculator }, definitions) {
    const chart = renderDropFrequencies(rows, {
        labels: ['home.hunter.chartDay', 'home.hunter.chartCost'],
        rowLabel: day => `<span data-home-hunter-day="${day}"></span>`,
        rowValue: cost => `${cost}%`
    });
    const warning = renderDetailWarning(['home.hunter.warning', 'home.hunter.reset']);
    return `<div class="ui-guide-stack home-detail-hunter-discount">${renderDetailPanel(chart)}${warning}
        ${renderDetailInline(calculator, definitions)}
    </div>`;
}

function renderDetailWarning([heading, description], separateIcon = false) {
    const icon = '<span aria-hidden="true" style="color: var(--gold-lt)">⚠</span>';
    const title = heading ? labelMarkup({ label: heading }, 'strong') + ' ' : '';
    const copy = title + labelMarkup({ label: description });
    return renderDetailPanel(separateIcon
        ? `<div class="ui-panel-with-icon ui-guide-info-row">${icon}<p>${copy}</p></div>`
        : `<p>${icon} ${copy}</p>`, {
        classes: separateIcon ? 'ui-guide-panel-flow ui-guide-panel-inset' : 'ui-guide-panel-flow'
    });
}

function renderResourceChain(resources) {
    return renderDetailPanel(`<ol class="ui-resource-chain" role="list">
        ${resources.map(([id, source]) => `<li class="ui-surface-row ui-surface-radius-sm">
            ${renderGuideSprite(source, 'diagram')}
            ${labelMarkup({ label: `item:${id}` })}
        </li>`).join('')}
    </ol>`, { classes: 'ui-guide-panel-flow ui-guide-panel-inset' });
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
                    <dd class="${amount < 0 ? 'ui-guide-critical' : 'ui-guide-positive'}"${total ? ` data-home-hourly-value="${value}"` : ''}>${escapeMarkup(copy)}</dd>
                </div>`;
            }).join('')}
        </dl>`, { classes: 'ui-guide-panel-flow ui-guide-panel-inset' });
}

function renderGuideTerm([family, id, fallback]) {
    return gameTerm(family, id, fallback ? translateLabel(fallback) : undefined);
}

function renderGuideText(label, params = {}) {
    const terms = Object.fromEntries(Object.entries(params).map(([key, term]) => [key, renderGuideTerm(term)]));
    return escapeMarkup(t(label, terms));
}

function wrapGuideContent(content, { tag, classes, style }) {
    if (!tag) return content;
    return `<${tag}${classes ? ` class="${classes}"` : ''}${style ? ` style="${style}"` : ''}>${content}</${tag}>`;
}

function renderGuideTable({ headings, rows, bonusSource }, definitions, bonusRows) {
    const header = headings.map(label => label
        ? `<th scope="col">${labelMarkup({ label })}</th>`
        : '<td></td>').join('');
    const body = bonusSource
        ? bonusRows?.map(({ bonus, value, unit_type }) => {
            const formatted = formatVal(value, unitFor(definitions, bonus, unit_type), unit_type);
            const tone = Number(value) < 0 ? 'ui-guide-critical' : 'ui-guide-positive';
            const destination = bonusDestination(bonus, definitions);
            const stat = destination ? renderLink(destination, 'ui-stat-link') : renderDetailStat(bonus, definitions);
            return `<tr><th scope="row">${stat}</th><td class="${tone}">${escapeMarkup(formatted)}</td></tr>`;
        }).join('') ?? `<tr><td colspan="${headings.length}" role="status">${labelMarkup({
            label: bonusRows === null ? 'home.loneWolf.unavailable' : 'home.loneWolf.loading'
        })}</td></tr>`
        : rows.map(([label, ...cells]) => `<tr><th scope="row">${labelMarkup({ label })}</th>${
            cells.map(cell => `<td>${typeof cell === 'number' ? cell : labelMarkup({ label: cell })}</td>`).join('')
        }</tr>`).join('');
    return `<table class="ui-comparison-table ui-comparison-table-mobile-compact"><thead><tr>${header}</tr></thead><tbody>${body}</tbody></table>`;
}

function renderDetailLeaf(block, definitions, context) {
    if (block.questAct !== undefined) return renderQuests(block.questAct, renderQuestLink);
    if (block.table) return renderGuideTable(block.table, definitions, context.bonusRows);
    if (block.vector) return renderGuideIcon(block.vector, block.classes);
    if (typeof block === 'string') return block;
    if (block.sectionReferences) {
        const content = t(block.sectionReferences).split(/(\{section:\d+:[^{}]+\})/g).map(part => {
            const reference = /^\{section:(\d+):([^{}]+)\}$/.exec(part);
            return reference
                ? `<button type="button" class="ui-guide-section-reference" data-guide-reference="${reference[1]}">${escapeMarkup(reference[2])}</button>`
                : escapeMarkup(part);
        }).join('');
        return wrapGuideContent(content, block);
    }
    if (block.text) {
        return block.plain
            ? wrapGuideContent(renderGuideText(block.text, block.params), block)
            : labelMarkup({ label: block.text, localized: block.localized }, block.tag);
    }
    if (block.translated) return wrapGuideContent(escapeMarkup(translateLabel(block.translated)), block);
    if (block.term) return wrapGuideContent(escapeMarkup(renderGuideTerm(block.term)), block);
    if (block.symbol) {
        const classes = block.classes ? ` class="${block.classes}"` : '';
        return `<span${classes} aria-hidden="true">${block.symbol}</span>`;
    }
    if (block.sprite) return renderGuideSprite(block.sprite.src, block.sprite.variant);
    if (block.visual) return context.visuals[block.visual](block.data, definitions);
    if (block.divider) return `<hr class="ui-guide-divider"${block.style ? ` style="${block.style}"` : ''}>`;
    if (block.resourceBox) {
        const resource = block.resourceBox;
        const href = resource.stat
            ? `/bonuses?v=b&${bonusDestination(resource.stat, definitions)?.href.split('?')[1] ?? `b=${resource.fallback}`}&c=w`
            : resource.href;
        return renderDetailResource({ ...resource, href });
    }

    return undefined;
}

function renderDetailBlock(block, definitions, context) {
    const leaf = renderDetailLeaf(block, definitions, context);
    if (leaf !== undefined) return leaf;

    const content = block.parts
        ? block.parts.map(part => renderDetailBlock(part, definitions, context)).join('')
        : renderDetailBlockContent(block, definitions, context);
    if (block.parts && block.resource) return renderResourceLink(block.resource, { content });

    const { heading, sideIcon, icon, opening, divided, panel, group } = block;
    const headingMarkup = typeof heading === 'object'
        ? renderDetailHeading(heading.label, heading.icon, {
            tag: heading.tag, vector: heading.vector, classes: heading.classes, localized: heading.localized,
            subheading: heading.subheading, inline: heading.inline,
            image: heading.image ? renderDetailBlock(heading.image, definitions, context) : undefined,
            content: heading.plain ? renderGuideText(heading.label) : undefined
        })
        : heading ? renderDetailHeading(heading, sideIcon ?? icon) : '';
    const body = headingMarkup + content;
    if (panel) return renderDetailPanel(body, panel);
    if (group) return wrapGuideContent(body, group);
    if (sideIcon) {
        return `<section class="ui-guide-section home-detail-with-icon ui-guide-divider ui-guide-divider-before">
            ${headingMarkup}
            <div class="home-detail-section-copy">${content}</div>
        </section>`;
    }
    if (!divided) {
        if (heading && icon) return `<section class="ui-guide-section ui-guide-section-opening">${body}</section>`;
        return opening ? `<section>${body}</section>` : body;
    }
    const stack = context.sectionStack ? ' ui-guide-stack ui-guide-stack-tight' : '';
    return `<section class="ui-guide-section${stack} ui-guide-divider ui-guide-divider-before">${body}</section>`;
}

function renderDetailBlockContent(block, definitions, context) {
    const {
        paragraphs = [], inline, resource, resources, panels, afterPanels = [], hitExample,
        stackedPanels, groups, stats, statLinks, tool, tools, hunterDiscount, chain, warning, balance, list, overlayLink
    } = block;
    return `
        ${paragraphs.map(label => labelMarkup({ label }, 'p')).join('')}
        ${inline ? renderDetailInline(inline, definitions) : ''}
        ${panels ? renderDetailComparison(panels, definitions, context.stackComparisonOnMobile) : ''}
        ${chain ? renderResourceChain(chain) : ''}
        ${balance ? renderBalanceExample(balance) : ''}
        ${afterPanels.map(label => labelMarkup({ label }, 'p')).join('')}
        ${warning ? renderDetailWarning(warning, true) : ''}
        ${list ? `<ul class="ui-bulleted-list">${list.map(label => labelMarkup({ label }, 'li')).join('')}</ul>` : ''}
        ${hunterDiscount ? renderHunterDiscount(hunterDiscount, definitions) : ''}
        ${resource ? renderGuideDestination(resource) : ''}
        ${overlayLink ? renderDetailOverlayLink(overlayLink) : ''}
        ${resources ? `<div class="ui-guide-stack">${resources.map(link => renderGuideDestination(link)).join('')}</div>` : ''}
        ${hitExample ? renderHitExample(hitExample) : ''}
        ${stackedPanels ? renderStackedDetailPanels(stackedPanels, definitions) : ''}
        ${groups ? groups.map(group => `<div class="home-detail-stat-group">
            ${labelMarkup({ label: group.heading }, 'strong')}
            ${renderDetailStatGroup(group.stats, definitions)}
        </div>`).join('') : ''}
        ${stats ? renderDetailStatGroup(stats, definitions) : ''}
        ${statLinks ? `<div class="home-detail-stat-links">${statLinks.map(link =>
            renderLink(link, 'ui-stat-link')).join('')}</div>` : ''}
        ${tool ? renderDetailTool(tool) : ''}
        ${tools ? `<div class="ui-guide-stack">${tools.map(renderDetailTool).join('')}</div>` : ''}`;
}

const curioRarities = [
    ['common', '/items/images/curio/elden_monolith.png?v=7142dfaa2a'],
    ['uncommon', '/items/images/curio/urn_flask.png?v=e06e6f1cd4'],
    ['rare', '/items/images/curio/century_tome.png?v=f510141e18'],
    ['epic', '/items/images/curio/crystal_cranium.png?v=62f1bb51df'],
    ['legendary', '/items/images/curio/ever_eclipsed_sun.png?v=b3b39e0b52']
];

function renderCurioPedestals() {
    return `<div class="home-curio-pedestals">${curioRarities.map(([, spriteUrl], index) => `
        <div class="home-curio-pedestal ui-surface-panel ui-surface-radius-sm">
            <div class="home-curio-pedestal-art" aria-hidden="true">
                <span class="home-curio-pedestal-sprite">${renderGuideSprite(spriteUrl, 'heading')}</span>
            </div>
            ${index + 1}
        </div>`).join('')}</div>`;
}

const petDiagramSprite = '/items/images/pets/basic_bat.png?v=4b0ffd915c';

const petCopy = key => renderGuideText('home.pets.' + key);
const petTier = () => escapeMarkup(gameTerm('petUi', 'pet_tier', t('home.pets.tier')));
const petLevel = () => escapeMarkup(gameTerm('petUi', 'pet_level', t('home.pets.level')));
const petSprite = src => renderGuideSprite(src, 'pixelated');

function renderPetTierProgression() {
    const tier = petTier();
    const cells = Array.from({ length: 6 }, (_, index) =>
        `<div class="ui-guide-cell ui-guide-cell-slim ui-diagram-centered ui-diagram-text home-pets-tier">${petSprite(petDiagramSprite)}${tier} ${index + 1}</div>`);
    return `
        <div class="home-pets-tiers">${cells.join('')}</div>
        <span class="ui-diagram-geometry home-pets-tier-arrow" aria-hidden="true"></span>
        <div class="home-pets-ends"><span>${petCopy('minimum')}</span><span>${petCopy('maximum')}</span></div>
    `;
}

function renderPetUpgradeCycle() {
    const tier = petTier();
    const level = petLevel();
    const states = [[1, 1], [1, 50], [2, 1]];
    const labels = states.map(([rank, xpLevel], index) => {
        const x = (48 + 112 * index) / 320 * 100;
        return renderDiagramLabel(`${tier} ${rank}`, x, 27 / 68 * 100, 'ui-diagram-label-accent ui-diagram-label-wide') +
            renderDiagramLabel(`${level} ${xpLevel}`, x, 46 / 68 * 100, 'ui-diagram-label-wide');
    }).join('');
    const panels = states.map(() => '<span class="home-pets-cycle-panel"></span>');
    const description = states.map(([rank, xpLevel]) => `${tier} ${rank}, ${level} ${xpLevel}`).join('; ');
    return renderDiagramCanvas(`<div class="home-pets-cycle" role="img" aria-label="${description}">
        ${panels.join(renderDiagramArrow('right'))}
    </div>`, labels, 'home-pets-cycle-figure');
}

function renderPetFlow() {
    return renderDiagramFlow([
        renderDiagramStep(petSprite('/shell/images/mechanics/pet-egg.png?v=07b6429238') + petCopy('egg')),
        renderDiagramStep(petSprite('/items/images/pets/slyme.png?v=7550b11e17') + escapeMarkup(gameTerm('petUi', 'slyme', t('home.pets.slyme')))),
        renderDiagramStep(petSprite(petDiagramSprite) + petCopy('tierUp'))
    ], {
        classes: 'ui-diagram-flow-centered ui-diagram-flow-wide',
        separator: renderDiagramArrow('right')
    });
}

const runeRarities = [
    ['common', '/items/images/runes/rys.png?v=ae81b87414'],
    ['rare', '/items/images/runes/lum.png?v=5f76ee3563'],
    ['epic', '/items/images/runes/ort.png?v=d92a08a044'],
    ['legendary', '/items/images/runes/vex.png?v=881d016025']
];

// The example follows runes_rune_word_1 in bonuses/sources/runes.json.
const runeWordExample = {
    name: 'GOR + MU + HAS',
    runes: [
        ['gor', '/items/images/runes/gor.png?v=c73b96728f', [['hp', 22, 'flat']]],
        ['mu', '/items/images/runes/mu.png?v=6de6fb3470', [['gold_multiplier', 1, 'percent']]],
        ['has', '/items/images/runes/has.png?v=933ee2f87a', [['all_experience', 1, 'percent']]]
    ],
    bonuses: [['hp', 200, 'flat'], ['portal_kills', 1, 'flat'], ['all_experience', 10, 'percent']]
};

function renderRuneSprite(source, variant) {
    return renderGuideSprite(source, variant);
}

const runeCopy = key => renderGuideText('home.runes.' + key);
const runeArrow = renderDiagramArrow('right', { graphic: 'rune', color: 'var(--diagram-muted)' });

function renderRuneRarities() {
    const steps = runeRarities.map(([rarity, id]) =>
        renderDiagramStep(renderRuneSprite(id, 'standard') + runeCopy(rarity), `ui-rarity-${rarity}`));
    return renderDiagramFlow(steps, {
        classes: 'ui-diagram-flow-mobile-tight ui-diagram-flow-captioned', separator: runeArrow
    });
}

function renderRuneFusion() {
    const quantity = count => '<strong class="home-runes-quantity">' + count + runeArrow + '1</strong>';
    return runeRarities.slice(0, -1).map(([rarity, id], index) => {
        const [nextRarity, nextId] = runeRarities[index + 1];
        const transition = renderDiagramFlow([
            `<span class="ui-rarity-${rarity}" aria-label="${runeCopy(rarity)}">${renderRuneSprite(id, 'compact')}</span>`,
            `<span class="ui-rarity-${nextRarity}" aria-label="${runeCopy(nextRarity)}">${renderRuneSprite(nextId, 'compact')}</span>`
        ], { classes: 'ui-diagram-flow-centered ui-diagram-flow-mobile-tight', separator: runeArrow });
        return `<div class="home-runes-fusion${index ? ' ui-guide-divider ui-guide-divider-before' : ''}">${transition}` +
            '<div>' + quantity(3) + '<div class="home-runes-chance">' + (index === 0 ? '50%' : '33%') + '</div></div>' +
            '<div>' + quantity(index === 0 ? 6 : 9) + '<div class="home-runes-sure">100%</div></div></div>';
    }).join('');
}

function renderRuneWordSprites(word) {
    const sprites = runeWordExample.runes.map(([, source]) => renderRuneSprite(source, 'fitted'));
    return renderDiagramFlow(sprites, { classes: 'ui-diagram-flow-centered home-runes-examples' + (word ? ' is-word' : '') });
}

function renderRuneWordBonuses(word, definitions) {
    const statLabels = { portal_kills: 'Portal Kills', all_experience: 'All Experience' };
    const bonuses = entries => entries.map(([id, value, type]) =>
        '<div>' + escapeMarkup(formatVal(value, unitFor(definitions, id, type), type)) + ' ' +
        escapeMarkup(statLabels[id] ? gameTerm('display', statLabels[id]) : gameTerm('stat', id)) + '</div>').join('');
    if (word) return '<strong>' + escapeMarkup(gameTerm('display', runeWordExample.name)) + '</strong>' + bonuses(runeWordExample.bonuses);
    return runeWordExample.runes.map(([id, , entries]) =>
        '<div><strong>' + escapeMarkup(gameTerm('item', 'rune_' + id)) + '</strong>' + bonuses(entries) + '</div>').join('');
}

function renderDetailOverlayLink({ label, detail, disabled }) {
    if (disabled) {
        return `<button type="button" class="ui-contextual-link ui-button-text" aria-haspopup="dialog" disabled>${labelMarkup({ label })}</button>`;
    }
    return renderResourceLink({ label, href: homepageDetailHref(detail) }, {
        shellNavigation: false,
        attributes: ` data-home-overlay-detail="${detail}" aria-haspopup="dialog"`
    });
}

function renderClassSprite(id) {
    return renderGuideSprite(classGuideSprites[id], 'portrait');
}

function renderClassLocation(platforms) {
    const bounds = (x, y, width, height) =>
        `--location-x:${x / 1.2}%;--location-y:${y / 0.8}%;--location-width:${width / 1.2}%;--location-height:${height / 0.8}%`;
    const segments = platforms.map(([x, y, width, height]) => {
        const positions = width > 50 ? [0.2, 0.5, 0.8] : [0.5];
        return `<span class="home-class-platform" style="${bounds(x, y, width, height)}"></span>` +
            positions.map(position =>
                `<span class="home-class-location-dot" style="${bounds(x + width * position - 4, y - 9, 8, 8)}"></span>`).join('');
    });
    return `<div class="home-class-location" aria-hidden="true">${segments.join('')}</div>`;
}

function renderClassBranch() {
    return `<span class="ui-diagram-geometry home-class-branch" aria-hidden="true"></span>`;
}

const difficultyMultipliers = [
    ['normal', 1],
    ['hard', 16],
    ['nightmare', 64]
];

function difficultyName(mode) {
    return escapeMarkup(gameTerm('difficulty', mode));
}

function renderDifficultyMatrix() {
    const key = part => `home.difficulties.${part}`;
    const acts = cardData.categories.filter(category => /^act\d+$/.test(category.id));
    return  `<table class="ui-comparison-table ui-comparison-table-mobile-compact" aria-label="${escapeMarkup(t(key('availability')))}">
        <thead><tr><th scope="col">${labelMarkup({ label: key('act') })}</th>${difficultyMultipliers.map(([mode]) =>
            `<th scope="col">${difficultyName(mode)}</th>`).join('')}</tr></thead>
        <tbody>${acts.map(act => `<tr>
            <th scope="row">${escapeMarkup(gameTerm('display', `Act ${act.id.slice(3)}`))}</th>
            ${difficultyMultipliers.map(([mode]) => {
                const available = availableCardModes(cardData, act.id).some(entry => entry.id === mode);
                return `<td class="${available ? 'is-available' : 'is-unavailable'}">
                    <span aria-label="${escapeMarkup(t(key(available ? 'available' : 'unavailable')))}" role="img">${available ? '✓' : '–'}</span>
                </td>`;
            }).join('')}
        </tr>`).join('')}</tbody>
    </table>`;
}

function renderDifficultyBars() {
    const maxMultiplier = difficultyMultipliers.at(-1)[1];
    return `${difficultyMultipliers.map(([mode, multiplier]) => `<div class="home-difficulty-multiplier is-${mode}">
            <div class="home-difficulty-label"><span>${difficultyName(mode)}</span><strong>×${multiplier}</strong></div>
            <div class="home-difficulty-track ui-bar-track" aria-hidden="true">
                <div class="home-difficulty-bar ui-bar" style="width:${100 * multiplier / maxMultiplier}%"></div>
            </div>
        </div>`).join('')}`;
}

const guideVisuals = {
    rightArrow: () => renderDiagramArrow('right'),
    curioPedestals: renderCurioPedestals,
    petTiers: renderPetTierProgression,
    petCycle: renderPetUpgradeCycle,
    petFlow: renderPetFlow,
    runeRarity: renderRuneRarities,
    runeFusion: renderRuneFusion,
    runeWordSprites: renderRuneWordSprites,
    runeWordBonuses: renderRuneWordBonuses,
    classBranch: renderClassBranch,
    classLocation: renderClassLocation,
    classSprite: renderClassSprite,
    difficultyMatrix: renderDifficultyMatrix,
    difficultyBars: renderDifficultyBars
};

export function renderHomepageDetailMarkup(detail, definitions, failed = false, bonusRows) {
    return renderDetailPanel(detail, { definitions, failed, bonusRows });
}

function setOverlayTitle(overlay, title, icon) {
    const heading = overlay.panel.querySelector('.shell-popover-title');
    heading.textContent = title;
    heading.insertAdjacentHTML('afterbegin', stageHomepageImages(`<span class="ui-guide-overlay-icon" aria-hidden="true">${icon}</span>`));
}

function resolveHomepageAnchor(hash, search = '') {
    if (hash) {
        const match = /^#([a-z]+)([2-9]|[1-9][0-9]+)?$/.exec(hash);
        if (!match) return null;
        const id = Object.keys(homepageDetailKeys).find(id => homepageDetailKeys[id] === match[1]);
        const section = match[2] ? Number(match[2]) - 1 : 0;
        if (!id || (section && section >= (homepageGuideSections[id]?.length ?? 0))) return null;
        return { id, section };
    }

    const id = new URLSearchParams(search).get('detail');
    return Object.hasOwn(homepageDetails, id) ? { id, section: 0 } : null;
}

export function resolveHomepageDetail(address) {
    return resolveHomepageAnchor(address.startsWith('#') ? address : '', address)?.id ?? null;
}

export function homepageMessage(key) {
    if (key.startsWith('home.engineering.') || key === 'home.engineeringGoalCopy') return engineeringMessage(key);
    if (key.startsWith('home.bonfire.')) return bonfireMessage(key);
    if (['home.hunter.intro', 'home.hunter.discountCopy', 'home.hunter.bonuses'].includes(key)) {
        return t(key, {
            hunter: gameTerm('mechanic', 'hunter'),
            act: gameTerm('display', 'Act 1'),
            gemShop: gameTerm('mechanic', 'gem_shop')
        });
    }
    if (key.startsWith('home.woodcutting.') || key === 'home.chopCopy') {
        return t(key, {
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
        });
    }
    if (key.startsWith('home.mining.')) {
        return t(key, {
            miningAfk: gameTerm('stat', 'mining_offline_gains'),
            miningSpeed: gameTerm('stat', 'mining_speed'),
            miningMultiloot: gameTerm('stat', 'mining_multiloot'),
            dropQuantity: gameTerm('stat', 'drop_quantity'),
            smeltery: gameTerm('display', 'Smeltery')
        });
    }
    if (key.startsWith('home.pilot.') || ['home.killCopy', 'home.loot.bonusesCopy', 'home.loot.cardsRunesCopy'].includes(key)) {
        return t(key, {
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
        });
    }
    return undefined;
}

function translatePilotCopy(root) {
    for (const node of root.querySelectorAll('[data-i18n]')) {
        const message = homepageMessage(node.dataset.i18n);
        if (message !== undefined) node.textContent = message;
    }
    for (const node of root.querySelectorAll('[data-home-hourly-value]')) {
        node.textContent = t('home.engineering.hourly', { value: node.dataset.homeHourlyValue });
    }
    for (const node of root.querySelectorAll('[data-home-hunter-day]')) {
        node.textContent = t('home.hunter.day', { day: node.dataset.homeHunterDay });
    }
}

function localizeHomepageMarkup(root) {
    const date = root.querySelector('.site-version time');
    if (date) date.textContent = formatBuildDate(date.dateTime);
    for (const node of root.querySelectorAll('[data-home-display]')) {
        node.textContent = translateLabel(node.dataset.homeDisplay);
    }
    translateMarkup(root);
    translatePilotCopy(root);
}

function renderOverlayBody(overlay, entry, definitions, failed, options = {}) {
    const { target = overlay.body, controls, position = true } = options;
    target.innerHTML = stageHomepageImages(controls ?? (entry.detail
        ? renderHomepageDetailMarkup(entry.detail, definitions, failed, entry.bonusRows)
        : renderMechanicsOverlayMarkup(entry.card, definitions, failed)));
    localizeHomepageMarkup(overlay.body);
    if (position) overlay.position();
}

function guideTitle(key) {
    const [group, id] = key.split(':');
    return id ? gameTerm(group, id) : t(key);
}

function bindGuideSections(overlay, sections, icon, settings = {}) {
    const { body, panel } = overlay;
    let index = 0;
    panel.classList.add('ui-guide-overlay-sectioned');
    const overviewLabel = overlay.mobile || settings.homeIcon ? renderGuideIcon('home') : '';
    const labels = settings.labels ?? { navigation: 'home.hourglassGuide.navigation',
        previous: 'home.hourglassGuide.previous', next: 'home.hourglassGuide.next' };
    function sectionLabel({ title, caption }, section) {
        if (caption !== undefined) {
            return `<span data-i18n="${escapeMarkup(title)}"></span><small>${escapeMarkup(t(caption.key, caption.params))}</small>`;
        }
        return section || overviewLabel || `<span data-i18n="${escapeMarkup(title)}"></span>`;
    }
    const controls = `
        <div class="ui-guide-overlay-section-controls">
            <nav class="ui-guide-overlay-section-nav${sections.some(page => page.caption) ? ' ui-guide-overlay-section-nav-captioned' : ''}" data-i18n-aria-label="${labels.navigation}">
                ${sections.map((page, section) => `<button type="button"
                    class="ui-button-choice ui-guide-overlay-section-button" data-guide-section="${section}"
                    data-i18n-aria-label="${escapeMarkup(section === 0 && settings.overviewLabel ? settings.overviewLabel : page.title)}">${sectionLabel(page, section)}</button>`).join('')}
            </nav>
            ${labels.previous && labels.next ? `<div class="ui-guide-overlay-section-switch">
                <button type="button" class="ui-button-surface ui-guide-overlay-section-button" data-guide-step="-1"
                    data-i18n-aria-label="${labels.previous}"><span aria-hidden="true">‹</span></button>
                <h2 class="ui-guide-overlay-section-title" aria-live="polite"></h2>
                <button type="button" class="ui-button-surface ui-guide-overlay-section-button" data-guide-step="1"
                    data-i18n-aria-label="${labels.next}"><span aria-hidden="true">›</span></button>
            </div>` : ''}
        </div>
        <div class="ui-guide-overlay-section-scroll" tabindex="0"></div>`;
    renderOverlayBody(overlay, {}, [], false, { controls, position: false });
    const content = body.querySelector('.ui-guide-overlay-section-scroll');
    const sectionState = settings.prepare?.();
    const heading = body.querySelector('.ui-guide-overlay-section-title');
    const buttons = Array.from(body.querySelectorAll('[data-guide-section]'));
    const [previous, next] = body.querySelectorAll('[data-guide-step]');
    const navigation = body.querySelector('.ui-guide-overlay-section-controls');
    if (overlay.mobile) {
        const sectionBar = navigation.querySelector('.ui-guide-overlay-section-switch');
        if (sectionBar) panel.querySelector('.mobile-drawer-header').append(sectionBar);
        body.append(navigation);
        const row = navigation.querySelector('.ui-guide-overlay-section-nav');
        row.addEventListener('wheel', event => {
            const { deltaMode, deltaX, deltaY } = event;
            if (event.defaultPrevented || event.ctrlKey || event.shiftKey || deltaX || !deltaY ||
                row.scrollWidth <= row.clientWidth) return;
            event.preventDefault();
            const unit = deltaMode === WheelEvent.DOM_DELTA_LINE ? parseFloat(getComputedStyle(row).fontSize)
                : deltaMode === WheelEvent.DOM_DELTA_PAGE ? row.clientWidth : 1;
            row.scrollLeft += deltaY * unit;
        }, { passive: false });
    }

    function render(definitions, failed, target = index) {
        const { scrollTop } = content;
        const focusedLink = Array.from(content.querySelectorAll('a[href]')).indexOf(body.ownerDocument.activeElement);
        const changed = index !== target;
        const returningHome = changed && target === 0;
        if (changed && index === 0) sectionState?.saveOverviewScroll?.(scrollTop);
        index = target;
        if (settings.technicalOnly) {
            panel.dataset.guideSections = index ? 'technical' : 'overview';
            setOverlayTitle(overlay, guideTitle(index ? settings.technicalTitle : sections[0].title), icon);
        }
        const section = sections[index];
        if (heading) {
            heading.textContent = (index ? index + '. ' : '') + guideTitle(section.title);
            if (section.icon) heading.insertAdjacentHTML('afterbegin', stageHomepageImages(renderGuideSprite(section.icon, 'heading')));
            previous.disabled = index <= (settings.technicalOnly ? 1 : 0);
            next.disabled = index === sections.length - 1;
        }
        buttons.forEach((button, sectionIndex) => {
            button.classList.toggle('active', sectionIndex === index);
            button.setAttribute('aria-current', String(sectionIndex === index));
        });
        renderOverlayBody(overlay, { detail: section }, definitions, failed, { target: content, position: false });
        sectionState?.mount(content, index);
        content.scrollTop = changed ? (returningHome ? sectionState?.overviewScroll ?? 0 : 0) : scrollTop;
        if (settings.technicalOnly && !index && changed) content.querySelector('[data-guide-reference="1"]')?.focus({ preventScroll: true });
        if (overlay.mobile && changed) buttons[index].scrollIntoView({ block: 'nearest', inline: 'nearest' });
        if (!changed && focusedLink >= 0) content.querySelectorAll('a[href]')[focusedLink]?.focus({ preventScroll: true });
    }

    return { render, buttons, previous, next, get index() { return index; } };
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

    const atlasResources = createHomepageAtlasResources();
    function enhanceAtlasImages(root) {
        atlasResources.then(resources => enhanceHomepageAtlasImages(root, resources, { staged: true })).catch(() => {});
    }

    const configUrl = '/bonuses/bonuses.json?v=56764ef034';
    const loadConfig = readHomepageData(configUrl);
    const bonusSources = new Map();
    function loadGuideBonuses(type) {
        if (!bonusSources.has(type)) {
            const loading = loadConfig.then(config => {
                const path = config.source_files.find(source => source.split('?')[0] === `sources/${type}.json`);
                return readHomepageData(new URL(path, new URL(configUrl, view.location.href)));
            }).then(data => data.bonuses.flatMap(group => group.bonuses))
                .catch(() => {
                    bonusSources.delete(type);
                    return null;
                });
            bonusSources.set(type, loading);
        }
        return bonusSources.get(type);
    }
    const loadStats = loadConfig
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
        localizeHomepageMarkup(mount);
        refreshPublishedLinks(mount);
        if (!active) return;
        const { overlay, entry, icon, sections } = active;
        const title = active.title();
        overlay.panel.setAttribute('aria-label', title);
        setOverlayTitle(overlay, title, icon);
        overlay.panel.querySelector('.ui-overlay-close').setAttribute('aria-label', t('catalog.close'));
        if (sections) {
            sections.render(statDefinitions, failed);
            return;
        }
        const { scrollTop } = overlay.body;
        const focused = overlay.body.ownerDocument.activeElement;
        const linkIndex = Array.from(overlay.body.querySelectorAll('a[href]')).indexOf(focused);
        renderOverlayBody(overlay, entry, statDefinitions, failed);
        overlay.body.scrollTop = scrollTop;
        if (linkIndex >= 0) overlay.body.querySelectorAll('a[href]')[linkIndex]?.focus({ preventScroll: true });
    }

    function updateDetailUrl(id, section = 0) {
        const url = new URL(view.location.href);
        const published = publishedRouteDestination(view.location, view.document);
        const legacy = id ? homepageDetailHref(id, section) : '/';
        const destination = publishedLinkHref(legacy);
        if (destination !== legacy || published?.hash) {
            const next = new URL(destination, view.location.origin);
            url.pathname = next.pathname;
            url.search = next.search;
            url.hash = next.hash;
        } else {
            if (url.searchParams.has('detail')) url.searchParams.delete('detail');
            url.hash = id ? homepageDetailHref(id, section).slice(1) : '';
        }
        if (url.href !== view.location.href) {
            view.history.replaceState(view.history.state, '', url);
            syncPublishedMetadata(mount.ownerDocument);
        }
    }

    function showEntry(trigger, entry, section = 0) {
        const title = () => {
            if (!entry.detail) return trigger.querySelector('strong').textContent;
            return guideTitle(entry.detail.title);
        };
        const navigation = entry.detail && mount.ownerDocument.getElementById('shell-shared-header');
        const overlay = openOverlay(trigger, {
            title: title(),
            closeLabel: t('catalog.close'),
            panelClass: 'ui-guide-overlay',
            bodyClass: 'home-overlay-content',
            desktopVerticalBounds: navigation ? { topBoundary: navigation, inset: 16 } : undefined,
            mobilePresentation: entry.detail || entry.card?.fullscreen ? 'fullscreen' : 'sheet',
            onClose(outsideTarget) {
                atlasObserver.disconnect();
                active = null;
                const link = outsideTarget?.closest('a[href]');
                const destination = link && new URL(link.href, view.location.href);
                const leaving = destination?.origin === view.location.origin && destination.pathname !== view.location.pathname;
                if (!routeClosing && !leaving && entry.id &&
                    resolveHomepageAnchor(effectiveRouteHash(view.location, view.document), effectiveRouteSearch(view.location, view.document))?.id === entry.id) {
                    updateDetailUrl(null);
                }
            }
        });
        const atlasObserver = new view.MutationObserver(() => {
            enhanceAtlasImages(overlay.panel);
            paintGuidePlots(overlay.panel);
        });
        atlasObserver.observe(overlay.panel, { childList: true, subtree: true });
        if (entry.detail) overlay.panel.classList.add('ui-guide-document');
        overlay.panel.querySelector('.ui-overlay-close').classList.add('ui-button-surface', 'ui-button-close');
        const iconSource = getGuideCardIconSource(entry.card.icon);
        const icon = iconSource ? renderGuideSprite(iconSource, 'heading') : '';
        setOverlayTitle(overlay, title(), icon);
        const sections = entry.sections && bindGuideSections(overlay, entry.sections, icon, homepageGuideNavigation[entry.id]);
        active = { overlay, title, icon, entry, sections };
        if (entry.card?.bonusSource) {
            loadGuideBonuses(entry.card.bonusSource).then(rows => {
                if (active?.entry !== entry) return;
                entry.bonusRows = rows;
                renderOverlayBody(overlay, entry, statDefinitions, failed);
            });
        }
        function selectGuideSection(index) {
            sections.render(statDefinitions, failed, index);
            updateDetailUrl(entry.id, index);
        }
        if (sections) {
            sections.render(statDefinitions, failed, section);
            overlay.position();
            sections.buttons.forEach((button, index) => {
                button.addEventListener('click', () => selectGuideSection(index));
            });
            sections.previous?.addEventListener('click', () => {
                selectGuideSection(sections.index - 1);
                if (sections.previous.disabled) sections.next.focus({ preventScroll: true });
            });
            sections.next?.addEventListener('click', () => {
                selectGuideSection(sections.index + 1);
                if (sections.next.disabled) sections.previous.focus({ preventScroll: true });
            });
        } else {
            renderOverlayBody(overlay, entry, statDefinitions, failed);
        }
        overlay.body.addEventListener('click', event => {
            const reference = event.target.closest('[data-guide-reference]');
            if (reference && sections) {
                const index = Number(reference.dataset.guideReference);
                selectGuideSection(index);
                sections.buttons[index].focus({ preventScroll: true });
                return;
            }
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
                if (active?.overlay !== overlay) return;
                if (sections) sections.render(statDefinitions, failed);
                else renderOverlayBody(overlay, entry, statDefinitions, failed);
            });
        }
    }

    const guideCards = new Map([...homepageSections.flatMap(section => section.cards), ...homepageGoals]
        .filter(card => card.detail).map(card => [card.detail, card]));

    function openDetail(trigger, id, section = 0) {
        if (active?.entry.id === id) {
            if (active.sections && active.sections.index !== section) {
                active.sections.render(statDefinitions, failed, section);
            }
            return;
        }
        showEntry(trigger, { id, detail: homepageDetails[id], sections: homepageGuideSections[id], card: guideCards.get(id) }, section);
    }

    function syncDetail() {
        const destination = resolveHomepageAnchor(effectiveRouteHash(view.location, view.document), effectiveRouteSearch(view.location, view.document));
        if (!destination) {
            if (active?.entry.id) active.overlay.close();
            return;
        }
        const { id, section } = destination;
        const trigger = mount.querySelector(`[data-home-detail="${id}"]`);
        if (!trigger) return;
        if (view.location.search) updateDetailUrl(id, section);
        trigger.scrollIntoView({ block: 'nearest' });
        openDetail(trigger, id, section);
    }

    mount.addEventListener('click', event => {
        const trigger = event.target.closest('[data-home-detail], [data-home-card]');
        if (!trigger) return;
        if (trigger.tagName === 'A') {
            if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
        }
        const { homeDetail, homeCard } = trigger.dataset;
        if (homeDetail) {
            updateDetailUrl(homeDetail);
            openDetail(trigger, homeDetail);
            return;
        }
        const [section, index] = homeCard.split(':').map(Number);
        showEntry(trigger, { card: homepageSections[section].cards[index] });
    });

    observeHomepageGoals(mount.querySelector('.home-goal-grid'), view);
    enhanceAtlasImages(mount);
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

import { renderGuidePlot } from '../ui/guidePlots.js?v=7824861aa3';
import { gameTerm, translateLabel } from '../../i18n/locale.js?v=051537d8da';
import { localeState } from '../../i18n/localeState.js?v=4b16b5aec1';
import { fishingCopy } from './homepageFishingCopy.js?v=88af38ec97';
import { fishingTemplate } from './homepageFishingTemplate.js?v=d732a2d288';
import { prepareFishingGuide } from './homepageFishingCalculators.js?v=9d8b2faf06';

const key = name => 'home.fishingGuide.' + name;
const math = (tex, display = false) => {
    const escaped = tex.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
    return `<span data-fishing-tex="${escaped}"${display ? ' data-fishing-display' : ''}></span>`;
};

const terms = new Map([
    ['Fishing Power', ['stat', 'fishing_power']],
    ['Fishing Multiloot', ['stat', 'fishing_multiloot']],
    ['Fishing Focus', ['display', 'Fishing Focus']],
    ['Fish Weight', ['stat', 'fishing_weight']],
    ['Drop Quantity', ['stat', 'drop_quantity']],
    ['Magic Find', ['stat', 'drop_quantity']],
    ['Multiloot', ['display', 'Multiloot']],
    ['XP Multiplier', ['display', 'XP Multiplier']],
    ['All XP', ['display', 'All Experience (XP)']],
    ['Fishing XP', ['stat', 'fishing_experience']],
    ['Yellowfin Tang', ['item', 'yellowfin_tang']],
    ['Tube Zander', ['item', 'tube_zander']],
    ['Old Boot', ['item', 'old_boot']],
    ['Normal', ['difficulty', 'normal']],
    ['Fishing Offline Gains', ['stat', 'fishing_offline_gains']],
    ['River Shallows', ['card', 'river_shallows']]
]);

const sortedTerms = [...terms].sort(([a], [b]) => b.length - a.length);

const extraCopy = new Map([
    ['B: бонус веса данного вида, %.', 'B: weight bonus for this species, %.'],
    ['Рекорд, кг', 'Record, kg'],
    ['Максимум +1500%. Рекорды обновляются онлайн и офлайн.', 'The maximum is +1500%. Records update online and offline.'],
    ['Игровой код и конфигурация от 25 ноября 2026 года.', 'Game code and configuration as of November 25, 2026.'],
    ['Drop Quantity, единицы', 'Drop Quantity, points']
]);

function localizeText(text) {
    const phrase = text.trim().replace(/\?$/,'').replace(/\s*→$/, '').trim();
    if (!phrase) return text;
    const english = localeState.current === 'en';
    const localized = english ? fishingCopy.get(phrase) ?? extraCopy.get(phrase) ?? phrase : phrase;
    const term = terms.get(localized);
    const copy = term ? gameTerm(...term, translateLabel(localized)) : english ? localized :
        sortedTerms.reduce((value, [word, term]) => value.replaceAll(word, gameTerm(...term, translateLabel(word))), localized);
    const headingPunctuation = /^(Почему |Why )/.test(copy) ? '?' : '';
    return text.replace(text.trim(), copy + headingPunctuation);
}

function localizeMath(text) {
    if (text.startsWith('\\[') && text.endsWith('\\]')) {
        const tex = text.slice(2, -2).replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>');
        return math(tex, true);
    }
    const notation = new Map([
        ['b₀', 'b_0'], ['bᵢ', 'b_i'], ['qᵢ', 'q_i'], ['Pᵢ', 'P_i'],
        ['r₁', 'r_1'], ['r₄', 'r_4'], ['Fishing Power = 1000', 'FP=1000'],
        ['Сила рыбалки = 1000', 'FP=1000'], ['FPmin', 'FP_{\\min}'], ['wmax', 'w_{\\max}'], ['Mfocus', 'M_{\\mathrm{focus}}'],
        ['1.5K', '1.5K'], ['2K', '2K'], ['12K', '12K'], ['Φ', '\\Phi'],
        ['5 = 1/0.2', '5=\\frac{1}{0.2}'], ['FP=200', 'FP=200'],
        ['P=1', 'P=1'], ['P=0', 'P=0'], ['20% × 75% = 15%', '20\\%\\times75\\%=15\\%']
    ]);
    if (/^(?:[BCDdEFikKLMNPRrSQTtWwz]|FP|ln)$/.test(text.trim())) return math(text.trim());
    return text.replace(/20% × 75% = 15%|5 = 1\/0\.2|(?:Fishing Power|Сила рыбалки) = 1000|FP=200|P=[01]|FPmin|wmax|Mfocus|[bqP]ᵢ|b₀|r[₁₄]|Φ|\b[A-DRSTQekrz](?=:)|(?<=^)\d+(?:\.\d+)?K(?=$)/gu,
        token => math(notation.get(token) ?? token));
}

function renderChart(markup, ui) {
    const [, attrs, copy] = /^<figure([^>]+)>([^]*?)<\/figure>$/.exec(markup);
    const read = attribute => attrs.match(new RegExp(attribute + '="([^"]*)"'))?.[1];
    const width = Number(read('data-width'));
    const height = Number(read('data-height'));
    const type = read('data-fishing-chart');
    const trophy = type === 'trophy';
    const labels = Array.from(copy.matchAll(/<span data-plot-label([^>]*)>([^]*?)<\/span>/g), ([, props, label]) => {
        const x = Number(props.match(/\bx="([^"]+)"/)?.[1]) / width * 100;
        const y = (Number(props.match(/\by="([^"]+)"/)?.[1]) - (trophy ? 4 : 0)) / height * 100;
        const tone = props.includes('--guide-positive') ? ' ui-guide-positive'
            : props.includes('--gold-lt') ? ' home-fishing-accent' : '';
        const focusLabel = props.match(/data-focus-label="(minute|axis)"/)?.[1];
        const layout = trophy ? ' home-fishing-trophy-label' : focusLabel ? ' home-fishing-focus-' + focusLabel : '';
        return ui.renderDiagramLabel(label, x, y, 'home-fishing-chart-label' + layout + tone);
    });
    const label = read('aria-label');
    const aria = label ? ` role="img" aria-label="${ui.escapeMarkup(localizeText(label))}"` : ' aria-hidden="true"';
    const graphic = renderGuidePlot(width, height, read('data-shapes').split('\n').map(shape => shape.split('|')),
        ` data-fishing-chart="${type}"${aria}`);
    return ui.renderDiagramCanvas(graphic, labels.join(''), 'home-fishing-chart home-fishing-overview-chart', { scroll: false });
}

function renderFragment(fragment, ui, technical) {
    const result = fragment.replace(/>([^<>]+)</g, (_, content) => {
        const fish = content.includes('🐟');
        const rod = content.includes('🎣');
        const plain = content.replace(/[🐟🎣]/gu, '');
        const sprite = fish
            ? '/items/images/materials/fishing/swordfish.png?v=224418a2f0'
            : rod ? '/items/images/gear/act1/ash_fishing_rod.png?v=5b6670d50b' : null;
        const text = plain.trim().startsWith('\\[') ? plain.trim() : localizeText(plain);
        const copy = technical ? localizeMath(text) : text;
        return '>' + (sprite ? ui.renderGuideSprite(sprite, 'diagram') : '') + copy + '<';
    });
    return result.replace(/>\s*→\s*</g, () => '>' + ui.renderDiagramArrow('right') + '<')
        .replace(/<figure data-guide-figure\b[^]*?<\/figure>/g, figure => renderChart(figure, ui))
        .replace(/<span data-fishing-sprite="([^"]+)"><\/span>/g, (_, src) =>
            ui.renderGuideSprite(src, 'diagram'));
}

function overviewBlocks(fragments, { modes, resources }) {
    const blocks = [];
    for (const fragment of fragments) {
        if (fragment.guideBlock === 'resources') {
            blocks.push(...resources);
        } else if (fragment.guideBlock === 'modes') {
            blocks.at(-1).parts.push(modes);
        } else if (fragment.startsWith('<hr ')) {
            blocks.push({ divided: true, parts: [] });
        } else if (blocks.at(-1)?.divided) {
            blocks.at(-1).parts.push({ visual: 'fishingOverview', data: fragment });
        } else {
            blocks.push({ visual: 'fishingOverview', data: fragment });
        }
    }
    return blocks;
}

export const fishingNavigation = {
    homeIcon: true,
    technicalOnly: true,
    mobileViewport: '(max-width: 600px)',
    labels: { navigation: key('navigation'), previous: key('previous'), next: key('next') },
    overviewLabel: key('home'),
    technicalTitle: key('formulas'),
    prepare: prepareFishingGuide
};

export function createFishingVisuals(ui) {
    return {
        fishingOverview: fragment => renderFragment(fragment, ui, false),
        fishingFragment: fragment => renderFragment(fragment, ui, true)
    };
}

export function createFishingSections(overview) {
    return fishingTemplate.map((fragments, page) => ({
        title: key(page),
        articleClasses: 'home-detail-article home-fishing-guide ui-guide',
        showStatsUnavailable: false,
        blocks: page === 0 ? overviewBlocks(fragments, overview) : fragments.map(data => ({ visual: 'fishingFragment', data })),
        visuals: createFishingVisuals
    }));
}

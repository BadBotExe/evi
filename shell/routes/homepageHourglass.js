import { gameTerm, t } from '../../i18n/locale.js?v=a7f69be5b3';

const productionLabel = 'home.hourglassGuide.0.the-two-production-systems-reinforce';
const productionLabels = [
    [16, 27, false, 'ui-guide-accent', 'home.hourglassGuide.0.sand-production'],
    [76, 73, true, '', 'home.hourglassGuide.0.generators'],
    [213, 73, true, '', 'home.hourglassGuide.0.sand'],
    [350, 73, true, '', 'home.hourglassGuide.0.upgrades'],
    [215, 125, true, 'ui-guide-positive', 'home.hourglassGuide.0.more-sand-per-second'],
    [16, 217, false, 'ui-guide-blue', 'home.hourglassGuide.0.permanent-upgrades'],
    [76, 263, true, '', ['hourglassUi', 'engine']],
    [213, 263, true, '', ['hourglassUi', 'infinity']],
    [350, 263, true, '', 'home.hourglassGuide.0.upgrade-tree'],
    [215, 315, true, 'ui-guide-positive', 'home.hourglassGuide.0.more-stored-infinity'],
    [552, 164, true, 'ui-guide-positive', 'home.hourglassGuide.0.higher'],
    [552, 184, true, 'ui-guide-positive', 'home.hourglassGuide.0.output'],
    [552, 218, true, '', 'home.hourglassGuide.0.faster'],
    [552, 236, true, '', 'home.hourglassGuide.0.next-cycle'],
];

export function createHourglassVisuals({ escapeMarkup, renderDiagramArrow, renderDiagramCanvas, renderDiagramLabel, renderGuideVector }) {
    function production() {
        const connector = 'var(--diagram-muted)';
        const trendPath = 'M510 130v-48m0 48h85m-75-12 22-20 18 7 28-29';
        const systems = [2, 192].map(y => `
            <rect x="2" y="${y}" width="426" height="146" rx="8" fill="var(--bg-comparison-panel)"/>
            ${[16, 153, 290].map(x => `<rect x="${x}" y="${y + 40}" width="120" height="54" rx="6" fill="var(--bg-guide)"/>`).join('')}`);
        const graphic = `<svg class="home-hourglass-production-geometry" viewBox="0 0 640 340" aria-hidden="true">
            ${systems.join('')}
            <g stroke="${connector}" fill="none" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M138 69h13m-4-4 4 4-4 4 M275 69h13m-4-4 4 4-4 4 M138 259h13m-4-4 4 4-4 4 M275 259h13m-4-4 4 4-4 4"/>
                <path stroke-linecap="round" stroke-linejoin="round" d="M215 162v16m-4-12 4-4 4 4m-8 8 4 4 4-4 M432 75h28m-5-5 5 5-5 5 M432 265h28m-5-5 5 5-5 5"/>
            </g>
            <rect x="466" y="2" width="172" height="336" rx="8" fill="var(--bg-comparison-panel)"/>
            <path d="${trendPath}" fill="none" stroke="var(--guide-positive)" stroke-width="3"/>
        </svg>`;
        const labels = productionLabels.map(([x, y, centered, tone, key], index) => {
            const label = typeof key === 'string' ? t(key) : gameTerm(...key);
            const narrow = index >= 6 && index <= 8 ? 'home-hourglass-production-label-narrow' : '';
            const classes = ['home-hourglass-production-label', centered ? '' : 'ui-diagram-label-start', tone, narrow];
            return renderDiagramLabel(escapeMarkup(label), x / 6.4, y / 3.4, classes.filter(Boolean).join(' '));
        });
        const arrow = renderDiagramArrow('down', { color: connector });
        const system = offset => `<div class="home-hourglass-production-system ui-surface-panel ui-surface-pad-sm">
            ${labels[offset]}
            <div class="home-hourglass-production-stages">
                ${labels.slice(offset + 1, offset + 4).map(label => `<div class="home-hourglass-production-stage ui-guide-cell">${label}</div>`)
                    .join(`<span class="home-hourglass-production-connector">${arrow}</span>`)}
            </div>
            ${labels[offset + 4]}
        </div>`;
        const layout = `<div class="home-hourglass-production-layout">
            ${system(0)}
            <div class="home-hourglass-production-exchange home-hourglass-production-connector">
                <svg width="22" height="12" viewBox="0 0 22 12" fill="none" stroke="${connector}" stroke-width="2"
                    stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h16M7 2l-4 4 4 4m8-8 4 4-4 4"/></svg>
            </div>
            ${system(5)}
            <div class="home-hourglass-production-branch home-hourglass-production-connector">${arrow}</div>
            <div class="home-hourglass-production-outcome ui-surface-panel ui-surface-pad-sm">
                <svg class="home-hourglass-production-trend home-hourglass-production-connector" width="72" height="44"
                    viewBox="506 76 94 58" fill="none" stroke="var(--guide-positive)" stroke-width="3"><path d="${trendPath}"/></svg>
                <div>${labels[10]} ${labels[11]}</div>
                <div>${labels[12]} ${labels[13]}</div>
            </div>
        </div>`;
        return `<div role="img" aria-label="${escapeMarkup(t(productionLabel))}">
            ${renderDiagramCanvas(graphic, layout, 'home-hourglass-production')}
        </div>`;
    }
    return {
        arrow: () => renderDiagramArrow('right'),
        complete: () => renderGuideVector('check'),
        improving: () => renderGuideVector('up'),
        production
    };
}

const copy = key => 'home.hourglassGuide.' + key;

const image = (src, variant) => ({ sprite: { src, variant } });
const term = id => ({ term: ['hourglassUi', id] });
const grouped = (tag, classes, parts) => ({ parts, group: { tag, classes } });
const phrase = key => ({ text: copy(key), plain: true });
const diagramCell = (...parts) => grouped('div', 'ui-guide-cell ui-diagram-step', parts);
const tierStatus = (name, status, ...states) => diagramCell(phrase(name),
    grouped('div', 'ui-guide-icon-tiles', states.map(state => grouped('span',
        'ui-guide-icon-tile ui-guide-icon-tile-' + state, [state === 'locked'
            ? image('/shell/images/mechanics/hourglass/locked.png?v=20c401324d', 'mini') : { visual: state }]))), phrase(status));

const rift = (src, id) => grouped('div', 'ui-panel-with-icon ui-guide-info-row',
    [image(src), grouped('span', '', [term(id)])]);
const riftPair = (...rifts) => grouped('div', 'ui-guide-stack ui-guide-stack-tight', rifts);
const combine = (first, second) => grouped('span', '', [first, ' ', phrase('8.and'), ' ', second]);
const dragon = (src, tone, name) => grouped('span', 'ui-guide-inline-art ' + tone,
    [image(src, 'mini'), phrase('8.' + name)]);

const gemHeading = section => ({
    parts: [{ parts: [{ sprite: { src: '/items/images/gem.png?v=7baa400b18', variant: 'heading' } },
        { text: copy(section + '.gem-shop'), plain: true, tag: 'span' }],
        group: { tag: 'span', classes: 'ui-guide-accent' } }],
    group: { tag: 'h4', classes: 'ui-guide-heading' }
});

const occupiedCells = (count, icon, tone) => Array.from({ length: count }, () => ({
    parts: [{ sprite: { src: icon, variant: 'diagram' } }, { symbol: 'T6' }],
    group: { tag: 'div', classes: 'ui-guide-cell home-hourglass-field-cell ' + tone }
}));

const rebirthBoard = {
    parts: [
        ...occupiedCells(10, '/shell/images/mechanics/hourglass/engine.png?v=9e38435921', 'ui-guide-blue'),
        ...occupiedCells(5, '/shell/images/mechanics/hourglass/sand.png?v=fd66be593a', 'ui-guide-accent'),
        ...Array.from({ length: 10 }, () => ({
            parts: [], group: { tag: 'div', classes: 'ui-guide-cell home-hourglass-field-cell home-hourglass-empty' }
        }))
    ],
    group: { tag: 'div', classes: 'home-hourglass-field' }
};

const sections = [
    {
        title: copy('section0'),
        blocks: [
            { text: copy('0.the-hourglass-unlocks-in-act'), plain: true, tag: 'p' },
            {
                heading: { label: copy('0.why-develop-the-hourglass'), plain: true },
                divided: true,
                parts: [
                    {
                        parts: [
                            {
                                panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                                parts: [
                                    { parts: [{ term: ['hourglassUi', 'timeline'] }], group: { tag: 'h4', classes: 'ui-guide-heading' } },
                                    { text: copy('0.permanent-character-bonuses-from-the'), plain: true, tag: 'p' },
                                    { sectionReferences: copy('0.unlocks-at-level-3'), tag: 'span', classes: 'ui-guide-caption' },
                                ],
                            },
                            {
                                panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                                parts: [
                                    { parts: [{ text: copy('0.hourglass-shop'), plain: true }], group: { tag: 'h4', classes: 'ui-guide-heading' } },
                                    { text: copy('0.useful-items-for-rift-currency'), plain: true, tag: 'p' },
                                    { sectionReferences: copy('0.unlocks-at-level-6'), tag: 'span', classes: 'ui-guide-caption' },
                                ],
                            },
                        ],
                        group: { tag: 'div', classes: 'ui-guide-pair ui-guide-pair-tight ui-guide-pair-mobile-tight' },
                    },
                    { resource: { label: copy('0.all-hourglass-bonuses'), localized: true, href: '/bonuses?v=i&iy=hg' } },
                ],
            },
            {
                heading: { label: copy('0.overall-progression-strategy'), plain: true },
                divided: true,
                parts: [
                    { text: copy('0.invest-in-the-hourglass-itself'), plain: true, tag: 'p' },
                    { text: copy('0.as-the-hourglass-develops-its'), plain: true, tag: 'p' },
                    {
                        panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                        parts: [
                            gemHeading('0'),
                            { text: copy('0.gem-upgrades-have-a-major'), plain: true, tag: 'p' },
                        ],
                    },
                ],
            },
            {
                heading: { label: copy('0.how-the-hourglass-develops'), plain: true },
                divided: true,
                parts: [
                    { text: copy('0.the-hourglass-has-two-production'), plain: true, tag: 'p' },
                    { visual: 'production' },
                    { text: copy('0.spend-sand-on-generators-and'), plain: true, tag: 'p' },
                ],
            },
            {
                heading: { label: copy('0.how-new-mechanics-unlock'), plain: true },
                divided: true,
                parts: [{ text: copy('0.hourglass-mechanics-unlock-in-a'), plain: true, tag: 'p' }],
            },
        ],
    },
    {
        title: copy('section1'),
        blocks: [
            {
                parts: [
                    { text: copy('1.available-as-soon-as-the'), plain: true, tag: 'span', classes: 'ui-guide-caption' },
                ],
                group: { tag: 'p' },
            },
            { text: copy('1.generators-automatically-produce-sand-spend'), plain: true, tag: 'p' },
            { sectionReferences: copy('1.only-one-of-the-30'), tag: 'p' },
            {
                heading: { label: copy('1.how-to-develop-generators'), plain: true },
                divided: true,
                parts: [
                    { text: copy('1.unlock-new-generators-in-the'), plain: true, tag: 'p' },
                    { text: copy('1.after-unlocking-new-generators-and'), plain: true, tag: 'p' },
                    {
                        panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                        parts: [
                            {
                                parts: [
                                    { text: copy('1.generator-1'), plain: true, tag: 'span' },
                                    { parts: [{ parts: [], group: { tag: 'div', classes: 'ui-bar', style: 'width:1%' } }], group: { tag: 'div', classes: 'ui-bar-track' } },
                                ],
                                group: { tag: 'div', classes: 'home-hourglass-row ui-guide-divider' },
                            },
                            {
                                parts: [
                                    { text: copy('1.generator-2'), plain: true, tag: 'span' },
                                    { parts: [{ parts: [], group: { tag: 'div', classes: 'ui-bar', style: 'width:3%' } }], group: { tag: 'div', classes: 'ui-bar-track' } },
                                ],
                                group: { tag: 'div', classes: 'home-hourglass-row ui-guide-divider' },
                            },
                            {
                                parts: [
                                    { text: copy('1.generator-3'), plain: true, tag: 'span' },
                                    { parts: [{ parts: [], group: { tag: 'div', classes: 'ui-bar', style: 'width:12%' } }], group: { tag: 'div', classes: 'ui-bar-track' } },
                                ],
                                group: { tag: 'div', classes: 'home-hourglass-row ui-guide-divider' },
                            },
                            {
                                parts: [
                                    { text: copy('1.generator-4'), plain: true, tag: 'span' },
                                    {
                                        parts: [
                                            { parts: [], group: { tag: 'div', classes: 'ui-bar home-hourglass-output-positive', style: 'width:100%' } },
                                        ],
                                        group: { tag: 'div', classes: 'ui-bar-track' },
                                    },
                                ],
                                group: { tag: 'div', classes: 'home-hourglass-row ui-guide-divider' },
                            },
                            { text: copy('1.illustrative-comparison-of-generator-output'), plain: true, tag: 'span', classes: 'ui-guide-caption' },
                        ],
                    },
                ],
            },
            {
                heading: { label: copy('1.level-milestones'), plain: true },
                divided: true,
                parts: [
                    { text: copy('1.aim-for-milestones-that-double'), plain: true, tag: 'p' },
                    {
                        panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                        parts: [
                            {
                                parts: [
                                    {
                                        parts: [
                                            { text: copy('1.lv-25'), plain: true },
                                            '<br>',
                                            { parts: [{ symbol: '×2' }], group: { tag: 'b', classes: 'ui-guide-positive' } },
                                        ],
                                        group: { tag: 'div', classes: 'ui-guide-cell ui-diagram-step' },
                                    },
                                    { visual: 'arrow' },
                                    {
                                        parts: [
                                            { text: copy('1.lv-50'), plain: true },
                                            '<br>',
                                            { parts: [{ symbol: '×2' }], group: { tag: 'b', classes: 'ui-guide-positive' } },
                                        ],
                                        group: { tag: 'div', classes: 'ui-guide-cell ui-diagram-step' },
                                    },
                                    { visual: 'arrow' },
                                    {
                                        parts: [
                                            { text: copy('1.lv-100'), plain: true },
                                            '<br>',
                                            { parts: [{ symbol: '×2' }], group: { tag: 'b', classes: 'ui-guide-positive' } },
                                        ],
                                        group: { tag: 'div', classes: 'ui-guide-cell ui-diagram-step' },
                                    },
                                    { visual: 'arrow' },
                                    {
                                        parts: [
                                            { text: copy('1.lv-200'), plain: true },
                                            '<br>',
                                            { parts: [{ symbol: '×2' }], group: { tag: 'b', classes: 'ui-guide-positive' } },
                                        ],
                                        group: { tag: 'div', classes: 'ui-guide-cell ui-diagram-step' },
                                    },
                                    { visual: 'arrow' },
                                    {
                                        parts: [
                                            { text: copy('1.lv-300'), plain: true },
                                            '<br>',
                                            { parts: [{ symbol: '×2' }], group: { tag: 'b', classes: 'ui-guide-positive' } },
                                        ],
                                        group: { tag: 'div', classes: 'ui-guide-cell ui-diagram-step' },
                                    },
                                ],
                                group: { tag: 'div', classes: 'ui-diagram-flow ui-diagram-flow-tight ui-diagram-flow-wrap' },
                            },
                        ],
                    },
                    { text: copy('1.after-that-output-doubles-every'), plain: true, tag: 'p' },
                    {
                        panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                        parts: [
                            gemHeading('1'),
                            { text: copy('1.an-upgrade-increases-sand-production'), plain: true, tag: 'p' },
                        ],
                    },
                ],
            },
        ],
    },
    {
        title: 'hourglassUi:upgrades',
        blocks: [
            {
                parts: [
                    { text: copy('2.unlocks-at-hourglass-level-2'), plain: true, tag: 'span', classes: 'ui-guide-caption' },
                ],
                group: { tag: 'p' },
            },
            { text: copy('2.upgrades-cost-sand-and-improve'), plain: true, tag: 'p' },
            { text: copy('2.there-are-42-upgrade-tiers'), plain: true, tag: 'p' },
            {
                heading: { label: copy('2.how-to-develop-upgrades'), plain: true },
                divided: true,
                parts: [
                    { text: copy('2.split-your-sand-between-leveling'), plain: true, tag: 'p' },
                    { text: copy('2.prioritize-upgrades-that-boost-the'), plain: true, tag: 'p' },
                    { sectionReferences: copy('2.if-the-current-tier-starts'), tag: 'p' },
                    {
                        panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                        parts: [
                            {
                                parts: [
                                    tierStatus('tier1', '2.complete', 'complete', 'complete', 'complete'),
                                    { visual: 'arrow' },
                                    tierStatus('tier2', '2.in-progress', 'complete', 'improving', 'improving'),
                                    { visual: 'arrow' },
                                    tierStatus('tier3', '2.locked', 'locked', 'locked', 'locked'),
                                ],
                                group: { tag: 'div', classes: 'ui-diagram-flow ui-diagram-flow-equal' },
                            },
                        ],
                    },
                    { text: copy('2.all-upgrades-reset-when-you'), plain: true, tag: 'p' },
                ],
            },
        ],
    },
    {
        title: 'hourglassUi:engine',
        blocks: [
            {
                parts: [
                    { text: copy('3.unlocks-at-hourglass-level-3'), plain: true, tag: 'span', classes: 'ui-guide-caption' },
                ],
                group: { tag: 'p' },
            },
            { text: copy('3.the-timeline-engine-automatically-accumulates'), plain: true, tag: 'p' },
            { text: copy('3.spend-stored-infinity-on-permanent'), plain: true, tag: 'p' },
            {
                parts: [
                    { text: copy('3.unlock-new-sand-generators'), plain: true, tag: 'li' },
                    { text: copy('3.increase-sand-production-and-timeline'), plain: true, tag: 'li' },
                    { text: copy('3.develop-other-hourglass-mechanics'), plain: true, tag: 'li' },
                    { text: copy('3.gain-permanent-character-bonuses'), plain: true, tag: 'li' },
                ],
                group: { tag: 'ul', classes: 'ui-bulleted-list' },
            },
            {
                heading: { label: copy('3.how-to-develop-the-timeline'), plain: true },
                divided: true,
                parts: [
                    { text: copy('3.early-on-prioritize-new-generators'), plain: true, tag: 'p' },
                    { text: copy('3.buy-character-bonuses-with-leftover'), plain: true, tag: 'p' },
                ],
            },
            {
                heading: { label: copy('3.when-to-reset-the-timeline'), plain: true },
                divided: true,
                parts: [
                    { text: copy('3.reset-when-you-have-enough'), plain: true, tag: 'p' },
                    {
                        parts: [
                            {
                                panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                                parts: [
                                    { parts: [{ text: copy('3.resets'), plain: true, tag: 'span', classes: 'ui-guide-critical' }], group: { tag: 'h4', classes: 'ui-guide-heading' } },
                                    {
                                        parts: [
                                            { text: copy('3.buy-and-level-all-generators'), plain: true, tag: 'li' },
                                            { text: copy('3.upgrades-return-to-the-first'), plain: true, tag: 'li' },
                                            { text: copy('3.the-sand-production-counter-returns'), plain: true, tag: 'li' },
                                        ],
                                        group: { tag: 'ul', classes: 'ui-bulleted-list' },
                                    },
                                ],
                            },
                            {
                                panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                                parts: [
                                    { parts: [{ text: copy('3.carries-over'), plain: true, tag: 'span', classes: 'ui-guide-positive' }], group: { tag: 'h4', classes: 'ui-guide-heading' } },
                                    {
                                        parts: [
                                            { text: copy('3.purchased-upgrades-in-the-timeline'), plain: true, tag: 'li' },
                                            { text: copy('3.your-hourglass-level'), plain: true, tag: 'li' },
                                            { text: copy('3.all-progress-in-other-hourglass'), plain: true, tag: 'li' },
                                        ],
                                        group: { tag: 'ul', classes: 'ui-bulleted-list' },
                                    },
                                ],
                            },
                        ],
                        group: { tag: 'div', classes: 'ui-guide-pair ui-guide-pair-tight ui-guide-pair-mobile-tight' },
                    },
                    { text: copy('3.you-can-spend-the-accumulated'), plain: true, tag: 'p' },
                    { text: copy('3.later-the-timeline-tree-lets'), plain: true, tag: 'p' },
                    {
                        panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                        parts: [
                            gemHeading('3'),
                            { text: copy('3.an-upgrade-increases-how-quickly'), plain: true, tag: 'p' },
                        ],
                    },
                ],
            },
        ],
    },
    {
        title: 'hourglassUi:awakening',
        blocks: [
            {
                parts: [
                    { text: copy('4.unlocks-at-hourglass-level-4'), plain: true, tag: 'span', classes: 'ui-guide-caption' },
                ],
                group: { tag: 'p' },
            },
            { text: copy('4.awakening-uses-act-3-resources'), plain: true, tag: 'p' },
            { text: copy('4.upgrades-have-no-level-cap'), plain: true, tag: 'p' },
            {
                heading: { label: copy('4.how-to-develop-awakening'), plain: true },
                divided: true,
                parts: [
                    { text: copy('4.buy-available-upgrades-as-you'), plain: true, tag: 'p' },
                    {
                        panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                        parts: [
                            {
                                parts: [
                                    { parts: [{ text: copy('4.act-3-resources'), plain: true }], group: { tag: 'div', classes: 'ui-guide-cell ui-diagram-step' } },
                                    { visual: 'arrow' },
                                    { parts: [{ term: ['hourglassUi', 'awakening'] }], group: { tag: 'div', classes: 'ui-guide-cell ui-diagram-step' } },
                                    { visual: 'arrow' },
                                    {
                                        parts: [
                                            {
                                                parts: [
                                                    { text: copy('4.more-sand'), plain: true },
                                                    '<br>',
                                                    { text: copy('4.more-stored-infinity'), plain: true },
                                                ],
                                                group: { tag: 'span', classes: 'ui-guide-positive' },
                                            },
                                        ],
                                        group: { tag: 'div', classes: 'ui-guide-cell ui-diagram-step' },
                                    },
                                ],
                                group: { tag: 'div', classes: 'ui-diagram-flow ui-diagram-flow-equal' },
                            },
                        ],
                    },
                    {
                        panel: { tag: 'div', classes: 'ui-guide-panel-flow ui-guide-panel-offset' },
                        parts: [
                            gemHeading('4'),
                            { text: copy('4.the-corresponding-gem-shop-upgrade'), plain: true, tag: 'p' },
                        ],
                    },
                ],
            },
        ],
    },
    {
        title: 'hourglassUi:rifts',
        blocks: [
            {
                parts: [
                    { text: copy('5.unlocks-at-hourglass-level-5'), plain: true, tag: 'span', classes: 'ui-guide-caption' },
                ],
                group: { tag: 'p' },
            },
            { text: copy('5.send-workers-into-rifts-to'), plain: true, tag: 'p' },
            { text: copy('5.unlock-rifts-gradually-in-the'), plain: true, tag: 'p' },
            { text: copy('5.each-rift-can-take-one'), plain: true, tag: 'p' },
            {
                heading: { label: copy('5.how-rifts-work'), plain: true },
                divided: true,
                parts: [
                    { text: copy('5.each-rift-has-its-own'), plain: true, tag: 'p' },
                    { text: copy('5.when-a-mission-ends-resources'), plain: true, tag: 'p' },
                    {
                        panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                        parts: [
                            {
                                parts: [
                                    { parts: [{ text: copy('5.worker'), plain: true }], group: { tag: 'div', classes: 'ui-guide-cell ui-diagram-step' } },
                                    { visual: 'arrow' },
                                    { parts: [{ text: copy('5.resources-and-experience'), plain: true }], group: { tag: 'div', classes: 'ui-guide-cell ui-diagram-step' } },
                                    { visual: 'arrow' },
                                    { parts: [{ text: copy('5.level-up'), plain: true }], group: { tag: 'div', classes: 'ui-guide-cell ui-diagram-step' } },
                                ],
                                group: { tag: 'div', classes: 'ui-diagram-flow ui-diagram-flow-tight ui-diagram-flow-wrap' },
                            },
                        ],
                    },
                ],
            },
            {
                heading: { label: copy('5.when-to-collect-resources'), plain: true },
                divided: true,
                parts: [
                    {
                        parts: [
                            {
                                panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                                parts: [
                                    { parts: [{ text: copy('5.before-max-level'), plain: true }], group: { tag: 'h4', classes: 'ui-guide-heading' } },
                                    { text: copy('5.collect-rewards-as-soon-as'), plain: true, tag: 'p' },
                                ],
                            },
                            {
                                panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                                parts: [
                                    { parts: [{ text: copy('5.at-max-level'), plain: true }], group: { tag: 'h4', classes: 'ui-guide-heading' } },
                                    { text: copy('5.collect-rewards-whenever-convenient-waiting'), plain: true, tag: 'p' },
                                ],
                            },
                        ],
                        group: { tag: 'div', classes: 'ui-guide-pair ui-guide-pair-tight ui-guide-pair-mobile-tight' },
                    },
                ],
            },
            {
                heading: { label: copy('5.which-rifts-to-develop'), plain: true },
                divided: true,
                parts: [
                    {
                        panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                        parts: [
                            {
                                parts: [
                                    rift('/bonuses/images/hourglass/gold_rift.png?v=b67756524c', 'goldRift'),
                                    { text: copy('5.highest-priority'), plain: true, tag: 'span', classes: 'ui-guide-positive' },
                                ],
                                group: { tag: 'div', classes: 'home-hourglass-row ui-guide-divider' },
                            },
                            {
                                parts: [
                                    riftPair(rift('/bonuses/images/hourglass/orange_chroma_rift.png?v=b3bbc45274', 'chromaRift'), rift('/bonuses/images/hourglass/orange_chroma_rift_2.png?v=6e2f3e52a0', 'chromaRift2')),
                                    { text: copy('5.high-priority'), plain: true, tag: 'span', classes: 'ui-guide-positive' },
                                ],
                                group: { tag: 'div', classes: 'home-hourglass-row ui-guide-divider' },
                            },
                            {
                                parts: [
                                    rift('/bonuses/images/hourglass/rebirth_rift.png?v=a52fef8d91', 'rebirthRift'),
                                    { text: copy('5.high-priority'), plain: true, tag: 'span', classes: 'ui-guide-positive' },
                                ],
                                group: { tag: 'div', classes: 'home-hourglass-row ui-guide-divider' },
                            },
                            {
                                parts: [
                                    rift('/bonuses/images/hourglass/sands_of_time_rift.png?v=33e8751604', 'sandRift'),
                                    { text: copy('5.early-game-only'), plain: true, tag: 'span', classes: 'ui-guide-accent' },
                                ],
                                group: { tag: 'div', classes: 'home-hourglass-row ui-guide-divider' },
                            },
                            {
                                parts: [
                                    riftPair(rift('/bonuses/images/hourglass/sands_of_time_rift_2.png?v=5746f194cd', 'sandRift2'), rift('/bonuses/images/hourglass/sands_of_time_rift_3.png?v=b5fbc9a2ee', 'sandRift3')),
                                    { text: copy('5.avoid'), plain: true, tag: 'span', classes: 'ui-guide-critical' },
                                ],
                                group: { tag: 'div', classes: 'home-hourglass-row ui-guide-divider' },
                            },
                        ],
                    },
                    { text: copy('5.timeline-engine-output-grows-much'), plain: true, tag: 'p' },
                    { sectionReferences: copy('5.prioritize-the-gold-rift-which'), tag: 'p' },
                    {
                        panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                        parts: [
                            gemHeading('5'),
                            { text: copy('5.an-upgrade-adds-one-worker'), plain: true, tag: 'p' },
                        ],
                    },
                ],
            },
        ],
    },
    {
        title: copy('section6'),
        blocks: [
            {
                parts: [
                    { text: copy('6.unlocks-at-hourglass-level-6'), plain: true, tag: 'span', classes: 'ui-guide-caption' },
                ],
                group: { tag: 'p' },
            },
            { sectionReferences: copy('6.the-hourglass-shop-sells-items'), tag: 'p' },
            { text: copy('6.the-shop-currently-stocks-only'), plain: true, tag: 'p' },
            {
                panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                parts: [
                    {
                        parts: [
                            diagramCell(image('/bonuses/images/hourglass/gold_rift.png?v=b67756524c', 'diagram'), term('goldRift')),
                            { visual: 'arrow' },
                            diagramCell(image('/bonuses/images/hourglass/gold_rift_gold.png?v=9d14a82095', 'diagram'), phrase('6.currency')),
                            { visual: 'arrow' },
                            diagramCell(image('/bonuses/images/hourglass/shop_curio.png?v=256a10d229', 'diagram'), phrase('6.items')),
                        ],
                        group: { tag: 'div', classes: 'ui-diagram-flow ui-diagram-flow-equal' },
                    },
                ],
            },
            {
                heading: { label: copy('6.how-to-use-the-shop'), plain: true },
                divided: true,
                parts: [{ text: copy('6.max-out-the-gold-rift'), plain: true, tag: 'p' }],
            },
        ],
    },
    {
        title: 'hourglassUi:restoration',
        blocks: [
            {
                parts: [
                    { text: copy('7.unlocks-at-hourglass-level-7'), plain: true, tag: 'span', classes: 'ui-guide-caption' },
                ],
                group: { tag: 'p' },
            },
            { text: copy('7.restoration-of-eternity-is-a'), plain: true, tag: 'p' },
            { text: copy('7.the-generator-starts-at-level'), plain: true, tag: 'p' },
            { text: copy('7.the-tree-increases-hourglass-output'), plain: true, tag: 'p' },
            {
                heading: { label: copy('7.how-to-develop-restoration-of'), plain: true },
                divided: true,
                parts: [
                    { text: copy('7.split-your-sand-between-leveling'), plain: true, tag: 'p' },
                    { text: copy('7.in-the-restoration-of-eternity'), plain: true, tag: 'p' },
                    {
                        panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                        parts: [
                            gemHeading('7'),
                            { text: copy('7.the-corresponding-upgrade-doubles-restoration'), plain: true, tag: 'p' },
                        ],
                    },
                ],
            },
        ],
    },
    {
        title: 'hourglassUi:dragons',
        blocks: [
            {
                parts: [
                    { text: copy('8.unlocks-at-hourglass-level-8'), plain: true, tag: 'span', classes: 'ui-guide-caption' },
                ],
                group: { tag: 'p' },
            },
            { text: copy('8.dragons-automatically-gain-experience-and'), plain: true, tag: 'p' },
            {
                heading: { label: copy('8.dragon-bonuses'), plain: true },
                divided: true,
                parts: [
                    {
                        panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                        parts: [
                            {
                                parts: [
                                    {
                                        parts: [
                                            { sprite: { src: '/shell/images/mechanics/hourglass/red.png?v=0b57bf5acc', variant: 'heading' } },
                                            ' ',
                                            { text: copy('8.red'), plain: true },
                                        ],
                                        group: { tag: 'b', classes: 'ui-guide-critical' },
                                    },
                                    '<br>',
                                    { text: copy('8.increases-sand-production'), plain: true },
                                ],
                                group: { tag: 'div', classes: 'ui-guide-divider' },
                            },
                            {
                                parts: [
                                    {
                                        parts: [
                                            { sprite: { src: '/shell/images/mechanics/hourglass/blue.png?v=7ca64a54d6', variant: 'heading' } },
                                            ' ',
                                            { text: copy('8.blue'), plain: true },
                                        ],
                                        group: { tag: 'b', classes: 'ui-guide-blue' },
                                    },
                                    '<br>',
                                    { text: copy('8.boosts-the-timeline-engine'), plain: true },
                                ],
                                group: { tag: 'div', classes: 'ui-guide-divider' },
                            },
                            {
                                parts: [
                                    {
                                        parts: [
                                            { sprite: { src: '/shell/images/mechanics/hourglass/green.png?v=2317c207b3', variant: 'heading' } },
                                            ' ',
                                            { text: copy('8.green'), plain: true },
                                        ],
                                        group: { tag: 'b', classes: 'ui-guide-positive' },
                                    },
                                    '<br>',
                                    { text: copy('8.reduces-the-experience-other-dragons'), plain: true },
                                ],
                                group: { tag: 'div', classes: 'ui-guide-divider' },
                            },
                            {
                                parts: [
                                    {
                                        parts: [
                                            { sprite: { src: '/shell/images/mechanics/hourglass/gold.png?v=29d8f7ab18', variant: 'heading' } },
                                            ' ',
                                            { text: copy('8.golden'), plain: true },
                                        ],
                                        group: { tag: 'b', classes: 'ui-guide-accent' },
                                    },
                                    '<br>',
                                    { text: copy('8.strengthens-all-dragon-bonuses'), plain: true },
                                ],
                                group: { tag: 'div', classes: 'ui-guide-divider' },
                            },
                            {
                                parts: [
                                    {
                                        parts: [
                                            { sprite: { src: '/shell/images/mechanics/hourglass/black.png?v=852534f31c', variant: 'heading' } },
                                            ' ',
                                            { text: copy('8.black'), plain: true },
                                        ],
                                        group: { tag: 'b', classes: 'ui-guide-muted' },
                                    },
                                    '<br>',
                                    { text: copy('8.when-selected-trains-all-dragons'), plain: true },
                                ],
                                group: { tag: 'div', classes: 'ui-guide-divider' },
                            },
                        ],
                    },
                    { sectionReferences: copy('8.unlock-the-golden-and-black'), tag: 'p' },
                    {
                        panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                        parts: [
                            gemHeading('8'),
                            { text: copy('8.the-corresponding-upgrade-doubles-dragon'), plain: true, tag: 'p' },
                        ],
                    },
                ],
            },
            {
                heading: { label: copy('8.how-to-develop-dragons'), plain: true },
                divided: true,
                parts: [
                    { text: copy('8.the-following-strategy-assumes-you'), plain: true, tag: 'p' },
                    {
                        panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                        parts: [
                            { parts: [{ text: copy('8.before-unlocking-the-golden-dragon'), plain: true }], group: { tag: 'h4', classes: 'ui-guide-heading' } },
                            {
                                parts: [
                                    {
                                        panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                                        parts: [
                                            { group: { tag: 'div' }, parts: [
                                                dragon('/shell/images/mechanics/hourglass/green.png?v=2317c207b3', 'ui-guide-positive', 'green'),
                                                '<br>',
                                                { text: copy('8.main-priority'), plain: true },
                                            ] },
                                        ],
                                    },
                                    {
                                        panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                                        parts: [
                                            { group: { tag: 'div' }, parts: [
                                                combine(dragon('/shell/images/mechanics/hourglass/red.png?v=0b57bf5acc', 'ui-guide-critical', 'red'), dragon('/shell/images/mechanics/hourglass/blue.png?v=7ca64a54d6', 'ui-guide-blue', 'blue')),
                                                '<br>',
                                                { text: copy('8.train-with-time-left-over'), plain: true },
                                            ] },
                                        ],
                                    },
                                ],
                                group: { tag: 'div', classes: 'ui-guide-pair ui-guide-pair-tight ui-guide-pair-mobile-tight' },
                            },
                            { divider: true },
                            { parts: [{ text: copy('8.after-unlocking-the-golden-dragon'), plain: true }], group: { tag: 'b' } },
                            {
                                parts: [
                                    {
                                        panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                                        parts: [
                                            { group: { tag: 'div' }, parts: [
                                                dragon('/shell/images/mechanics/hourglass/green.png?v=2317c207b3', 'ui-guide-positive', 'green'),
                                                ' ',
                                                { text: copy('8.and'), plain: true },
                                                ' ',
                                                dragon('/shell/images/mechanics/hourglass/gold.png?v=29d8f7ab18', 'ui-guide-accent', 'golden'),
                                                '<br>',
                                                { text: copy('8.train-evenly'), plain: true },
                                            ] },
                                        ],
                                    },
                                    {
                                        panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                                        parts: [
                                            { group: { tag: 'div' }, parts: [
                                                combine(dragon('/shell/images/mechanics/hourglass/red.png?v=0b57bf5acc', 'ui-guide-critical', 'red'), dragon('/shell/images/mechanics/hourglass/blue.png?v=7ca64a54d6', 'ui-guide-blue', 'blue')),
                                                '<br>',
                                                { text: copy('8.train-with-time-left-over'), plain: true },
                                            ] },
                                        ],
                                    },
                                ],
                                group: { tag: 'div', classes: 'ui-guide-pair ui-guide-pair-tight ui-guide-pair-mobile-tight' },
                            },
                            { divider: true },
                            { parts: [{ text: copy('8.after-unlocking-the-black-dragon'), plain: true }], group: { tag: 'b' } },
                            grouped('p', 'ui-guide-inline-art', [image('/shell/images/mechanics/hourglass/black.png?v=852534f31c', 'mini'), phrase('8.train-the-black-dragon-exclusively')]),
                            {
                                panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                                parts: [
                                    {
                                        parts: [
                                            diagramCell(dragon('/shell/images/mechanics/hourglass/black.png?v=852534f31c', 'ui-guide-muted', 'black')),
                                            { visual: 'arrow' },
                                            diagramCell(grouped('span', 'ui-guide-inline-art', [
                                                '/shell/images/mechanics/hourglass/red.png?v=0b57bf5acc',
                                                '/shell/images/mechanics/hourglass/blue.png?v=7ca64a54d6',
                                                '/shell/images/mechanics/hourglass/green.png?v=2317c207b3',
                                                '/shell/images/mechanics/hourglass/gold.png?v=29d8f7ab18',
                                            ].map(src => image(src, 'mini'))), phrase('8.all-other-dragons')),
                                        ],
                                        group: { tag: 'div', classes: 'ui-diagram-flow ui-diagram-flow-tight ui-diagram-flow-wrap' },
                                    },
                                ],
                            },
                            { text: copy('8.all-other-dragons-gain-experience'), plain: true, tag: 'p' },
                        ],
                    },
                    { warning: [null, copy('8.dragons-develop-much-more-slowly')] },
                ],
            },
        ],
    },
    {
        title: 'hourglassUi:knowledge',
        blocks: [
            {
                parts: [
                    { text: copy('9.unlocks-at-hourglass-level-9'), plain: true, tag: 'span', classes: 'ui-guide-caption' },
                ],
                group: { tag: 'p' },
            },
            { text: copy('9.secret-knowledge-uses-chroma-to'), plain: true, tag: 'p' },
            { text: copy('9.bonuses-can-boost-all-generators'), plain: true, tag: 'p' },
            { sectionReferences: copy('9.you-start-with-three-bonus'), tag: 'p' },
            {
                heading: { label: copy('9.bonus-rarity'), plain: true },
                divided: true,
                parts: [
                    {
                        parts: [
                            { parts: [{ term: ['hourglassUi', 'common'] }], group: { tag: 'div', classes: 'ui-guide-cell ui-guide-rarity-tile ui-knowledge-rarity-common' } },
                            { parts: [{ term: ['hourglassUi', 'uncommon'] }], group: { tag: 'div', classes: 'ui-guide-cell ui-guide-rarity-tile ui-knowledge-rarity-uncommon' } },
                            { parts: [{ term: ['hourglassUi', 'rare'] }], group: { tag: 'div', classes: 'ui-guide-cell ui-guide-rarity-tile ui-knowledge-rarity-rare' } },
                            { parts: [{ term: ['hourglassUi', 'epic'] }], group: { tag: 'div', classes: 'ui-guide-cell ui-guide-rarity-tile ui-knowledge-rarity-epic' } },
                            { parts: [{ term: ['hourglassUi', 'legendary'] }], group: { tag: 'div', classes: 'ui-guide-cell ui-guide-rarity-tile ui-knowledge-rarity-legendary' } },
                            { parts: [{ term: ['hourglassUi', 'diamond'] }], group: { tag: 'div', classes: 'ui-guide-cell ui-guide-rarity-tile ui-knowledge-rarity-diamond' } },
                        ],
                        group: { tag: 'div', classes: 'home-hourglass-rarities' },
                    },
                    { text: copy('9.higher-rarity-bonuses-have-stronger'), plain: true, tag: 'p' },
                ],
            },
            {
                heading: { label: copy('9.how-locks-work'), plain: true },
                divided: true,
                parts: [
                    { text: copy('9.lock-bonuses-you-want-to'), plain: true, tag: 'p' },
                    {
                        panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                        parts: [
                            {
                                parts: [
                                    {
                                        parts: [
                                            grouped('span', 'ui-guide-inline-art', [{ sprite: { src: '/shell/images/mechanics/hourglass/locked.png?v=20c401324d', variant: 'mini' } }, { parts: [{ symbol: '×2' }], group: { tag: 'b', classes: 'ui-guide-positive' } }]),
                                            { term: ['hourglassUi', 'allGenerators'] },
                                        ],
                                        group: { tag: 'div', classes: 'ui-guide-cell ui-diagram-step' },
                                    },
                                    { visual: 'arrow' },
                                    {
                                        parts: [
                                            grouped('span', 'ui-guide-inline-art', [{ sprite: { src: '/shell/images/mechanics/hourglass/reroll.png?v=24e49a38da', variant: 'mini' } }, { symbol: '×3' }]),
                                            { text: copy('9.generator-12'), plain: true },
                                        ],
                                        group: { tag: 'div', classes: 'ui-guide-cell ui-diagram-step' },
                                    },
                                    { visual: 'arrow' },
                                    {
                                        parts: [
                                            grouped('span', 'ui-guide-inline-art', [{ sprite: { src: '/shell/images/mechanics/hourglass/reroll.png?v=24e49a38da', variant: 'mini' } }, { symbol: '×2' }]),
                                            { text: copy('9.generator-8'), plain: true },
                                        ],
                                        group: { tag: 'div', classes: 'ui-guide-cell ui-diagram-step' },
                                    },
                                ],
                                group: { tag: 'div', classes: 'ui-diagram-flow ui-diagram-flow-equal' },
                            },
                        ],
                    },
                    { text: copy('9.the-first-bonus-stays-and'), plain: true, tag: 'p' },
                ],
            },
            {
                heading: { label: copy('9.which-bonuses-to-choose'), plain: true },
                divided: true,
                parts: [{ text: copy('9.focus-on-bonuses-that-boost'), plain: true, tag: 'p' }],
            },
            {
                heading: { label: copy('9.how-to-use-bonus-pages'), plain: true },
                divided: true,
                parts: [
                    { text: copy('9.only-the-bonuses-on-the'), plain: true, tag: 'p' },
                    { text: copy('9.use-two-pages-to-improve'), plain: true, tag: 'p' },
                    {
                        parts: [
                            {
                                panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                                parts: [
                                    { parts: [{ text: copy('9.page-1'), plain: true }], group: { tag: 'h4', classes: 'ui-guide-heading' } },
                                    { text: copy('9.active'), plain: true, tag: 'p', classes: 'ui-guide-positive' },
                                    { parts: [{ text: copy('9.allgenerator-bonus'), plain: true }], group: { tag: 'div', classes: 'ui-guide-cell ui-guide-bonus-slot ui-guide-positive' } },
                                    { parts: [{ text: copy('9.allgenerator-bonus'), plain: true }], group: { tag: 'div', classes: 'ui-guide-cell ui-guide-bonus-slot ui-guide-positive' } },
                                    { parts: [{ text: copy('9.allgenerator-bonus'), plain: true }], group: { tag: 'div', classes: 'ui-guide-cell ui-guide-bonus-slot ui-guide-positive' } },
                                ],
                            },
                            {
                                panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                                parts: [
                                    { parts: [{ text: copy('9.page-2'), plain: true }], group: { tag: 'h4', classes: 'ui-guide-heading' } },
                                    { text: copy('9.improving'), plain: true, tag: 'p', classes: 'ui-guide-accent' },
                                    {
                                        parts: [
                                            { sprite: { src: '/shell/images/mechanics/hourglass/reroll.png?v=24e49a38da', variant: 'mini' } },
                                            ' ',
                                            { text: copy('9.rolling-for-a-bonus'), plain: true },
                                        ],
                                        group: { tag: 'div', classes: 'ui-guide-cell ui-guide-bonus-slot ui-guide-inline-art' },
                                    },
                                    {
                                        parts: [
                                            { sprite: { src: '/shell/images/mechanics/hourglass/reroll.png?v=24e49a38da', variant: 'mini' } },
                                            ' ',
                                            { text: copy('9.rolling-for-a-bonus'), plain: true },
                                        ],
                                        group: { tag: 'div', classes: 'ui-guide-cell ui-guide-bonus-slot ui-guide-inline-art' },
                                    },
                                    {
                                        parts: [
                                            { sprite: { src: '/shell/images/mechanics/hourglass/reroll.png?v=24e49a38da', variant: 'mini' } },
                                            ' ',
                                            { text: copy('9.rolling-for-a-bonus'), plain: true },
                                        ],
                                        group: { tag: 'div', classes: 'ui-guide-cell ui-guide-bonus-slot ui-guide-inline-art' },
                                    },
                                ],
                            },
                        ],
                        group: { tag: 'div', classes: 'ui-guide-pair ui-guide-pair-tight ui-guide-pair-mobile-tight' },
                    },
                    { parts: [{ symbol: '↔' }, ' ', { text: copy('9.switch-when-the-new-set'), plain: true }], group: { tag: 'p' } },
                    { text: copy('9.first-build-a-set-of'), plain: true, tag: 'p' },
                    { text: copy('9.when-the-second-set-becomes'), plain: true, tag: 'p' },
                    {
                        panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                        parts: [
                            gemHeading('9'),
                            { text: copy('9.an-upgrade-halves-the-cost'), plain: true, tag: 'p' },
                            { text: copy('9.you-can-also-buy-extra'), plain: true, tag: 'p' },
                        ],
                    },
                ],
            },
        ],
    },
    {
        title: 'hourglassUi:rebirth',
        blocks: [
            {
                parts: [
                    { text: copy('10.unlocks-at-hourglass-level-10'), plain: true, tag: 'span', classes: 'ui-guide-caption' },
                ],
                group: { tag: 'p' },
            },
            { text: copy('10.rebirth-lets-you-place-additional'), plain: true, tag: 'p' },
            { text: copy('10.these-bonuses-start-small-and'), plain: true, tag: 'p' },
            {
                heading: { label: copy('10.how-generators-work'), plain: true },
                divided: true,
                parts: [
                    { sectionReferences: copy('10.creation-charges-accumulate-automatically-increase'), tag: 'p' },
                    { text: copy('10.one-charge-creates-a-random'), plain: true, tag: 'p' },
                    {
                        parts: [
                            {
                                panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                                parts: [
                                    {
                                        parts: [
                                            { sprite: { src: '/shell/images/mechanics/hourglass/sand.png?v=fd66be593a', variant: 'heading' } },
                                            ' ',
                                            { term: ['hourglassUi', 'sand'] },
                                        ],
                                        group: { tag: 'h4', classes: 'ui-guide-heading' },
                                    },
                                    { text: copy('10.increases-sand-production'), plain: true, tag: 'p' },
                                ],
                            },
                            {
                                panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                                parts: [
                                    {
                                        parts: [
                                            { sprite: { src: '/shell/images/mechanics/hourglass/engine.png?v=9e38435921', variant: 'heading' } },
                                            ' ',
                                            { term: ['hourglassUi', 'engine'] },
                                        ],
                                        group: { tag: 'h4', classes: 'ui-guide-heading' },
                                    },
                                    { text: copy('10.increases-stored-infinity-production'), plain: true, tag: 'p' },
                                ],
                            },
                        ],
                        group: { tag: 'div', classes: 'ui-guide-pair ui-guide-pair-tight ui-guide-pair-mobile-tight' },
                    },
                ],
            },
            {
                heading: { label: copy('10.merging-generators'), plain: true },
                divided: true,
                parts: [
                    { text: copy('10.merge-three-identical-generators-of'), plain: true, tag: 'p' },
                    {
                        panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                        parts: [
                            {
                                parts: [
                                    { parts: [{ symbol: 'T1' }], group: { tag: 'div', classes: 'ui-guide-cell ui-guide-accent' } },
                                    { parts: [{ symbol: 'T1' }], group: { tag: 'div', classes: 'ui-guide-cell ui-guide-accent' } },
                                    { parts: [{ symbol: 'T1' }], group: { tag: 'div', classes: 'ui-guide-cell ui-guide-accent' } },
                                    { visual: 'arrow' },
                                    { parts: [{ symbol: 'T2' }], group: { tag: 'div', classes: 'ui-guide-cell ui-guide-accent' } },
                                ],
                                group: { tag: 'div', classes: 'home-hourglass-merge' },
                            },
                        ],
                    },
                    {
                        panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                        parts: [
                            gemHeading('10'),
                            { text: copy('10.the-corresponding-upgrade-lets-you'), plain: true, tag: 'p' },
                            {
                                parts: [
                                    { parts: [{ symbol: 'T1' }], group: { tag: 'div', classes: 'ui-guide-cell ui-guide-accent' } },
                                    { parts: [{ symbol: 'T1' }], group: { tag: 'div', classes: 'ui-guide-cell ui-guide-accent' } },
                                    { parts: [{ symbol: 'T1' }], group: { tag: 'div', classes: 'ui-guide-cell ui-guide-accent' } },
                                    { parts: [{ symbol: 'T1' }], group: { tag: 'div', classes: 'ui-guide-cell ui-guide-accent' } },
                                    { parts: [{ symbol: 'T1' }], group: { tag: 'div', classes: 'ui-guide-cell ui-guide-accent' } },
                                    { visual: 'arrow' },
                                    { parts: [{ symbol: 'T2' }], group: { tag: 'div', classes: 'ui-guide-cell ui-guide-positive' } },
                                    { parts: [{ symbol: 'T2' }], group: { tag: 'div', classes: 'ui-guide-cell ui-guide-positive' } },
                                ],
                                group: { tag: 'div', classes: 'home-hourglass-merge' },
                            },
                            { text: copy('10.once-you-own-this-upgrade'), plain: true, tag: 'p' },
                        ],
                    },
                ],
            },
            {
                heading: { label: copy('10.expanding-the-board'), plain: true },
                divided: true,
                parts: [{ text: copy('10.the-board-can-grow-to'), plain: true, tag: 'p' }],
            },
            {
                heading: { label: copy('10.which-generators-to-develop'), plain: true },
                divided: true,
                parts: [
                    { text: copy('10.prioritize-timeline-engine-generators-early'), plain: true, tag: 'p' },
                    {
                        panel: { tag: 'div', classes: 'ui-guide-panel-flow' },
                        parts: [
                            { parts: [{ text: copy('10.recommended-board-allocation'), plain: true }], group: { tag: 'h4', classes: 'ui-guide-heading' } },
                            rebirthBoard,
                            {
                                parts: [
                                    { text: copy('10.10-t6-timeline-engine-generators'), plain: true, tag: 'span', classes: 'ui-guide-blue' },
                                    '<br>',
                                    { text: copy('10.5-t6-sand-generators'), plain: true, tag: 'span', classes: 'ui-guide-accent' },
                                    '<br>',
                                    { text: copy('10.10-working-cells'), plain: true },
                                ],
                                group: { tag: 'p' },
                            },
                        ],
                    },
                    { text: copy('10.use-the-remaining-10-cells'), plain: true, tag: 'p' },
                ],
            },
            {
                heading: { label: copy('10.planning-merges'), plain: true },
                divided: true,
                parts: [
                    { text: copy('10.account-for-free-cells-when'), plain: true, tag: 'p' },
                    { tool: { label: copy('10.hourglass-calculator'), href: '/tools?x=h', localized: true, descriptionBefore: true, toolDescription: copy('10.the-calculator-finds-the-optimal') } },
                ],
            },
        ],
    },
];

const sectionIcons = [
    '/shell/images/mechanics/hourglass.png?v=ba8ea853ab',
    '/shell/images/mechanics/hourglass/sand.png?v=fd66be593a',
    '/shell/images/mechanics/hourglass/section-upgrades.png?v=5289c4dcbe',
    '/shell/images/mechanics/hourglass/engine.png?v=9e38435921',
    '/shell/images/mechanics/hourglass/section-awakening.png?v=3f5a662c1b',
    '/shell/images/mechanics/hourglass/section-rifts.png?v=b575c962f2',
    '/shell/images/mechanics/hourglass/section-shop.png?v=99846235e5',
    '/shell/images/mechanics/hourglass/section-restoration.png?v=1ab4775c13',
    '/shell/images/mechanics/hourglass/section-dragons.png?v=0b57bf5acc',
    '/shell/images/mechanics/hourglass/section-knowledge.png?v=ae6810b2c6',
    '/shell/images/mechanics/hourglass/section-rebirth.png?v=4644e47fb9',
];

export const hourglassSections = sections.map((section, index) => ({
    icon: sectionIcons[index],
    ...section,
    visuals: createHourglassVisuals,
    showStatsUnavailable: false,
    articleClasses: 'home-detail-article home-hourglass-guide ui-guide'
}));

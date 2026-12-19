import { availableCardModes } from '../../cards/app/cardDataModel.js';
import { gameTerm } from '../../i18n/locale.js?v=8eeb27c03b';
import { BonusDataLoader } from '../../bonuses/app/dataLoader.js?v=294d2b66de';
import { fishingTalentModel } from './homepageFishingMath.js?v=8d7daaadee';
import { loadCardsData } from '../../cards/app/cardsDataLoader.js?v=d090afc8ec';
import { calculate, copy, itemName, overviewBiteBars, referenceTable } from './homepageFishingResults.js?v=a87bea5057';

const cardsModule = new URL('../../cards/module.js?v=f530226682', import.meta.url);
const mathSource = new URL('../vendor/mathjax/tex-svg.js?v=cfb8e18acf', import.meta.url).href;
let cardsData;
let fishingTalents;
let mathJax;

function loadFishingData() {
    cardsData ??= loadCardsData({ moduleUrl: cardsModule }).catch(error => {
        cardsData = undefined;
        throw error;
    });
    return cardsData;
}

function loadFishingTalents() {
    fishingTalents ??= new BonusDataLoader().loadFiles(['/bonuses/sources/progression.json?v=8461ee2099'])
        .then(([source]) => fishingTalentModel(source.data)).catch(error => {
            fishingTalents = undefined;
            throw error;
        });
    return fishingTalents;
}

function mathRenderer(doc) {
    const view = doc.defaultView;
    if (view.MathJax?.tex2svgPromise) return Promise.resolve(view.MathJax);
    mathJax ??= new Promise((resolve, reject) => {
        view.MathJax = {
            startup: { typeset: false },
            svg: { fontCache: 'none' },
            options: { enableMenu: false }
        };
        const script = doc.createElement('script');
        script.src = mathSource;
        script.onload = () => view.MathJax.startup.promise.then(() => resolve(view.MathJax), reject);
        script.onerror = () => {
            script.remove();
            reject(new Error('MathJax could not be loaded'));
        };
        doc.head.append(script);
    }).catch(error => {
        mathJax = undefined;
        throw error;
    });
    return mathJax;
}

let mathQueue = Promise.resolve();
function typeset(container) {
    const elements = [...container.querySelectorAll('[data-fishing-tex]:empty')];
    if (!elements.length) return;
    const doc = container.ownerDocument;
    mathQueue = mathQueue.then(async () => {
        const pending = elements.filter(node => node.isConnected && !node.hasChildNodes());
        if (!pending.length) return;
        const engine = await mathRenderer(doc);
        for (const node of pending) {
            if (!node.isConnected) continue;
            const rendered = await engine.tex2svgPromise(node.dataset.fishingTex, {
                display: node.hasAttribute('data-fishing-display')
            });
            if (node.isConnected) node.replaceChildren(rendered);
        }
        const styles = engine.svgStylesheet();
        if (!styles.isConnected) doc.head.append(styles);
    }).catch(() => {
        for (const node of elements) {
            if (node.isConnected) node.textContent = copy('Formula unavailable', 'Формула недоступна');
        }
    });
}

const stringFields = new Set(['species', 'location', 'difficulty', 'd']);
function readFields(fields) {
    return Object.fromEntries([...fields].map(([key, field]) => [key, field.type === 'checkbox'
        ? field.checked : stringFields.has(key) ? field.value : Math.max(0, Number(field.value) || 0)]));
}

function snapshots(fields) {
    return Object.fromEntries([...fields].map(([key, field]) => [key,
        field.type === 'checkbox' ? field.checked : field.value]));
}

function restore(fields, values) {
    for (const [key, value] of Object.entries(values)) {
        const field = fields.get(key);
        if (!field) continue;
        if (field.type === 'checkbox') field.checked = value;
        else if (field.tagName !== 'SELECT' || [...field.options].some(option => option.value === value)) field.value = value;
    }
}

function options(field, entries, value) {
    if (!field) return;
    const doc = field.ownerDocument;
    field.replaceChildren(...entries.map(([key, label]) => {
        const option = doc.createElement('option');
        option.value = key;
        option.textContent = label;
        return option;
    }));
    if ([...field.options].some(option => option.value === String(value))) field.value = value;
}

function updateLocations(fields, data, preferred) {
    const act = Number(fields.get('act').value);
    const ponds = Object.entries(data.fishing.ponds)
        .filter(([, pond]) => pond.act === act)
        .map(([id]) => [id, gameTerm('card', id, data.categories.find(group => group.id === 'fishing')
            .cards.find(card => card.id === id)?.name ?? id)]);
    const location = fields.get('location');
    options(location, ponds, preferred ?? location.value);
    const difficulty = fields.get('difficulty');
    const modes = availableCardModes(data, 'fishing', location.value);
    options(difficulty, modes.map(({ id }) => [id, gameTerm('difficulty', id)]), difficulty.value);
}

function populate(fields, data, species) {
    options(fields.get('species'), [...species.keys()].map(id => [id, itemName(data, id)]), 'yellowfin_tang');
    options(fields.get('d'), Object.keys(data.fishing.weightByDifficulty).map(id => [id, gameTerm('difficulty', id)]), 'normal');
    if (!fields.has('act')) return;
    const acts = [...new Set(Object.values(data.fishing.ponds).map(pond => pond.act))].sort();
    options(fields.get('act'), acts.map(act => [act, String(act)]), 2);
    updateLocations(fields, data, 'river_shallows');
}

function toggleModeFields(fields, values) {
    if (!fields.has('mode')) return;
    const offline = values.mode === 2;
    for (const key of ['n', 'minutes', 'manual']) fields.get(key).closest('label').hidden = offline;
    for (const key of ['r1', 'r4']) fields.get(key).closest('label').hidden = offline || !values.manual;
}

function bindReference(details, page, data, species, locationField) {
    if (!details) return () => {};
    const probabilityTitle = page === 1 ? details.querySelector('summary') : null;
    const update = fields => {
        if (probabilityTitle) {
            const location = locationField.selectedOptions[0].label;
            const title = copy('For example, base drop probabilities at “' + location + '”',
                'Например, базовые вероятности выпадения в лунке «' + location + '»');
            if (probabilityTitle.textContent !== title) probabilityTitle.textContent = title;
        }
        if (!details.open) return;
        details.querySelector('table')?.remove();
        details.insertAdjacentHTML('beforeend', referenceTable(page, data, species, fields));
    };
    return update;
}

function mountCalculator(panel, page, data, species, memory, details, talents) {
    const id = panel.dataset.calc;
    const fields = new Map([...panel.querySelectorAll('input, select')].map(field => [field.name, field]));
    const out = panel.querySelector('.home-fishing-result');
    if (data) populate(fields, data, species);
    if (talents && fields.has('r1')) {
        for (const [index, name] of ['r1', 'r4'].entries()) {
            const ranks = Array.from({ length: talents.manual[index].max_tier + 1 }, (_, rank) => [rank, rank]);
            options(fields.get(name), ranks, 0);
        }
    }
    const defaults = snapshots(fields);
    const saved = memory.get(id);
    if (saved && data && fields.has('act')) {
        fields.get('act').value = saved.act;
        updateLocations(fields, data, saved.location);
    }
    if (saved) restore(fields, saved);
    const updateReference = bindReference(details, page, data, species, fields.get('location'));
    if (details) {
        details.open = saved?.referenceOpen ?? details.open;
        details.addEventListener('toggle', () => {
            const state = memory.get(id);
            if (state) state.referenceOpen = details.open;
            updateReference(readFields(fields));
        });
    }

    const record = fields.get('R');
    const presets = panel.querySelector('.home-fishing-presets[data-field="R"]');
    function updatePresets(values) {
        if (!presets) return;
        const base = species.get(values.species);
        [1, 2, 5, 12, 36].forEach((ratio, i) => {
            const button = presets.children[i];
            const weight = Number((ratio * base).toPrecision(14));
            button.value = weight;
            button.textContent = String(weight).replace('.', copy('.', ','));
        });
    }

    function update() {
        const values = readFields(fields);
        memory.set(id, { ...snapshots(fields), referenceOpen: details?.open ?? false });
        toggleModeFields(fields, values);
        updatePresets(values);
        out.innerHTML = calculate(id, values, data, species, talents);
        typeset(out);
        updateReference(values);
    }

    panel.addEventListener('input', event => {
        if (event.target.name === 'act' || event.target.name === 'location') updateLocations(fields, data);
        update();
    });
    panel.querySelector('.home-fishing-reset').addEventListener('click', () => {
        restore(fields, defaults);
        if (fields.has('act')) updateLocations(fields, data, defaults.location);
        update();
    });
    for (const button of panel.querySelectorAll('[data-field] button')) {
        button.addEventListener('click', () => {
            const field = fields.get(button.parentElement.dataset.field) ?? record;
            field.value = button.value || button.textContent;
            update();
        });
    }
    update();
}

export function prepareFishingGuide() {
    const memory = new Map();
    return {
        overviewScroll: 0,
        saveOverviewScroll(scroll) { this.overviewScroll = scroll; },
        mount(content, page) {
            const article = content.querySelector('article');
            if (!article) return;
            typeset(article);
            const panels = [...article.querySelectorAll('[data-calc]')];
            if (!panels.length) {
                loadFishingData().then(data => {
                    if (!article.isConnected) return;
                    for (const bar of article.querySelectorAll('[data-fishing-overview-mf]')) {
                        bar.innerHTML = overviewBiteBars(data, Number(bar.dataset.fishingOverviewMf));
                    }
                }).catch(() => {
                    for (const bar of article.querySelectorAll('[data-fishing-overview-mf]')) {
                        bar.textContent = copy('Fishing data unavailable', 'Данные рыбалки недоступны');
                    }
                });
                return;
            }
            const details = article.querySelector('details');
            if (page > 7) {
                for (const panel of panels) mountCalculator(panel, page, null, null, memory);
                return;
            }
            for (const field of article.querySelectorAll('.home-fishing-example :is(input, select, button)')) field.disabled = true;
            const data = page < 6 ? loadFishingData() : null;
            const talents = page >= 6 ? loadFishingTalents() : null;
            Promise.all([data, talents]).then(([catalog, talentModel]) => {
                if (!article.isConnected) return;
                const species = catalog && new Map(Object.values(catalog.fishing.ponds).flatMap(pond => Object.entries(pond.fish)));
                for (const field of article.querySelectorAll('.home-fishing-example :is(input, select, button)')) field.disabled = false;
                for (const panel of panels) mountCalculator(panel, page, catalog, species, memory, details, talentModel);
            }).catch(() => {
                if (!article.isConnected) return;
                for (const node of article.querySelectorAll('.home-fishing-result')) node.textContent =
                    copy('Fishing data could not be loaded.', 'Не удалось загрузить данные рыбалки.');
            });
        }
    };
}

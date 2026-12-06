import { toggleShellTextPopover } from '../../shell/layout/shellLayout.js?v=6d1244c72d';
import { gameTerm, t } from '../../i18n/locale.js?v=7f2f57edf3';
import { formatDropRate } from './dropRates.js?v=25bd361092';
import { fishingDropRows, fishingLandChance, guaranteedFishingWeight, minimumFishingPower } from './fishingOdds.js?v=20698e23c5';

const BASE_FISHING_POWER = 1;
const BASE_WEIGHT_BONUS = 0;
let fishingPower = BASE_FISHING_POWER;
let weightBonusPercent = BASE_WEIGHT_BONUS;

export function hasPersonalizedFishing() {
    return fishingPower !== BASE_FISHING_POWER || weightBonusPercent !== BASE_WEIGHT_BONUS;
}

export function resetFishingCalculation() {
    fishingPower = BASE_FISHING_POWER;
    weightBonusPercent = BASE_WEIGHT_BONUS;
}
let fishingFieldId = 0;
const percent = chance => `${Number((chance * 100).toFixed(6))}%`;

function createFishingField(labelText, value, type) {
    const wrapper = document.createElement('div');
    wrapper.className = 'engineering-field';
    wrapper.setAttribute('data-fishing-field', '');
    const label = document.createElement('label');
    label.className = 'engineering-field-label';
    label.textContent = labelText;
    const input = document.createElement('input');
    input.id = 'cards-fishing-field-' + ++fishingFieldId;
    label.htmlFor = input.id;
    input.className = 'engineering-input tools-number-input';
    input.type = type;
    input.value = String(value);
    wrapper.append(label, input);
    return { wrapper, input, label };
}

function appendFishMetric(container, label, value, personalized = false) {
    const row = document.createElement('div');
    if (personalized) row.className = 'fish-personalized-metric';
    const name = document.createElement('span');
    const metric = document.createElement('strong');
    name.textContent = t(label);
    metric.textContent = value;
    row.append(name, metric);
    container.append(row);
}

function appendFishingRows(list, rows, settings, weightMultiplier, appendDropRows) {
    const fishRows = rows.filter(row => row.fishKg != null);
    const sureKg = guaranteedFishingWeight(settings, fishingPower);
    for (const row of fishRows) {
        const section = document.createElement('section');
        section.className = 'fish-section';
        appendDropRows(section, [{ ...row, rate: formatDropRate(row.rollChance) }], {
            rateLabel: t('cards.fishSelectionChance')
        });
        const metrics = document.createElement('div');
        metrics.className = 'fish-metrics';
        appendFishMetric(metrics, 'cards.fishPowerEstimate',
            minimumFishingPower(settings, row.fishKg, weightMultiplier, weightBonusPercent));
        appendFishMetric(metrics, 'cards.fishOfflineEstimate',
            percent(fishingLandChance(settings, row.fishKg, fishingPower, weightMultiplier, weightBonusPercent)), true);
        appendFishMetric(metrics, 'cards.fishGuaranteedWeight', t('cards.fishWeightKg', { kg: sureKg }), true);
        section.append(metrics);
        list.append(section);
    }
    appendDropRows(list, rows.filter(row => row.fishKg == null)
        .map(row => ({ ...row, rate: formatDropRate(row.rollChance) })));
}

export function appendFishingDrops(root, controls, fishing, pond, cardItem, drops, mode, dr, appendDropRows,
    { notes, mobileFishingHelp, onCalculationChange }) {
    const { settings, weightByDifficulty } = fishing;
    const weightMultiplier = weightByDifficulty[mode] ?? 1;
    const rows = fishingDropRows(settings, pond, cardItem, drops, dr);
    const power = createFishingField(gameTerm('stat', 'fishing_power'), fishingPower, 'number');
    power.input.min = '0';
    power.input.step = 'any';
    const bonus = createFishingField(t('cards.fishingWeightBonus'), weightBonusPercent, 'text');
    bonus.wrapper.classList.add('fishing-weight-field');
    bonus.input.inputMode = 'decimal';
    bonus.input.pattern = '[0-9]*[.,]?[0-9]+|[0-9]+[.,]';

    if (!mobileFishingHelp) {
        const heading = document.createElement('div');
        heading.className = 'fishing-weight-heading';
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'fishing-mechanics-button';
        button.textContent = 'i';
        const title = t('cards.fishingMechanicsTitle');
        button.setAttribute('aria-label', title);
        button.setAttribute('aria-haspopup', 'dialog');
        button.setAttribute('aria-expanded', 'false');
        button.addEventListener('click', () => toggleShellTextPopover(button, {
            title,
            text: t('cards.fishingMechanics'),
            closeLabel: t('catalog.close')
        }));
        bonus.label.before(heading);
        heading.append(bonus.label, button);
    }

    const note = document.createElement('small');
    note.className = 'drop-note';
    note.textContent = t('cards.fishingNote', { multiplier: weightMultiplier });
    const list = document.createElement('div');
    list.className = 'drop-list fishing-drop-rows';
    function updateOdds() {
        list.replaceChildren();
        appendFishingRows(list, rows, settings, weightMultiplier, appendDropRows);
        onCalculationChange();
    }

    power.input.addEventListener('input', () => {
        const value = power.input.valueAsNumber;
        if (!Number.isFinite(value) || !power.input.validity.valid) return;
        fishingPower = value;
        updateOdds();
    });
    bonus.input.addEventListener('input', () => {
        const value = Number(bonus.input.value.replace(',', '.'));
        if (!Number.isFinite(value) || !bonus.input.validity.valid) return;
        weightBonusPercent = value;
        updateOdds();
    });
    controls.append(power.wrapper, bonus.wrapper);
    const xpNote = document.createElement('small');
    xpNote.className = 'drop-note';
    xpNote.textContent = t('cards.fishingXp');
    notes.append(note);
    if (mobileFishingHelp) {
        const help = document.createElement('button');
        help.type = 'button';
        help.className = 'ui-button-text cards-fishing-help-trigger';
        const label = document.createElement('span');
        label.textContent = t('cards.fishingMechanicsTitle');
        const arrow = document.createElement('span');
        arrow.textContent = '›';
        arrow.setAttribute('aria-hidden', 'true');
        help.append(label, arrow);
        notes.append(help);
    }
    notes.append(xpNote);
    root.append(list);
    updateOdds();
}

import { kilograms } from '../../i18n/common-ru.js';
/* ==========================================
   CONSTANTS
========================================== */
export const FISH_UNITS_PER_KG = 10;

export function fishingUnitsToKg(units) {
    return units / FISH_UNITS_PER_KG;
}

export function formatFishQuantity(units, locale = 'en') {
    const ru = locale === 'ru';
    const weight = formatFixedNumber(fishingUnitsToKg(units ?? 0), {
        maximumFractionDigits: 2,
        wholeNumberFrom: Infinity
    });
    return `${weight} ${ru ? kilograms : 'kg'}`;
}

export const DEFAULT_UNITS = { flat: '', percent: '%', multiplier: '' };
export const DEFAULT_ITEM_CATEGORY_ID = '__default__';
export const DEFAULT_ITEM_CATEGORY_KEY = 'default';

/* ==========================================
   SHARED HELPERS (pure functions, no state)
========================================== */
export function bonusRouteValue(bonus, definitions) {
    if (!bonus) return null;
    return bonus.key && definitions.filter(entry => entry.key === bonus.key).length === 1 ? bonus.key : bonus.id;
}

export function unitFor(bonusTypes, bonusId, unitType) {
    const bt = bonusTypes.find(b => b.id === bonusId);
    const ut = unitType || 'flat';
    if (!bt) return DEFAULT_UNITS[ut] || '';
    if (bt.units && bt.units[ut] !== undefined) return bt.units[ut];
    return DEFAULT_UNITS[ut] || '';
}

export function formatVal(value, unit, unitType, locale) {
    const v = normalizeValue(value);
    const sign = v >= 0 ? '+' : '';
    const formatted = v.toLocaleString(locale);
    if (unitType === 'multiplier') return 'x' + formatted + (unit ? ' ' + unit : '');
    if (unitType === 'percent') return sign + formatted + unit;
    return sign + formatted + (unit ? ' ' + unit : '');
}

export function formatFixedNumber(value, options = {}) {
    const {
        minimumFractionDigits = 0,
        maximumFractionDigits = 2,
        groupSeparator = ',',
        wholeNumberFrom = 1000
    } = options;

    const numericValue = Number(value ?? 0);
    if (!Number.isFinite(numericValue)) return String(value);

    const wholeNumber = Math.abs(numericValue) > wholeNumberFrom;
    const safeMin = wholeNumber ? 0 : Math.max(0, Math.floor(Number(minimumFractionDigits) || 0));
    const safeMax = wholeNumber ? 0 : Math.max(safeMin, Math.floor(Number(maximumFractionDigits) || 0));
    const sign = numericValue < 0 ? '-' : '';
    const rounded = Number(Math.abs(numericValue).toFixed(safeMax));
    const fixed = rounded.toFixed(safeMax);
    let [integerPart, fractionPart = ''] = fixed.split('.');
    integerPart = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, groupSeparator);

    if (safeMax === 0) return `${sign}${integerPart}`;

    while (fractionPart.length > safeMin && fractionPart.endsWith('0')) {
        fractionPart = fractionPart.slice(0, -1);
    }

    return fractionPart ? `${sign}${integerPart}.${fractionPart}` : `${sign}${integerPart}`;
}

export function formatCompactNumber(value, options = {}) {
    const {
        compactFrom = 1_000_000_000,
        suffixes = ['B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc']
    } = options;

    const numericValue = Number(value ?? 0);
    if (!Number.isFinite(numericValue)) return String(value);

    const absValue = Math.abs(numericValue);
    if (absValue < compactFrom) {
        const maximumFractionDigits = absValue >= 10_000 ? 0 : 2;
        return formatFixedNumber(numericValue, {
            minimumFractionDigits: 0,
            maximumFractionDigits
        });
    }

    let suffixIndex = 0;
    let threshold = compactFrom;
    while (suffixIndex < suffixes.length - 1 && absValue >= threshold * 1000) {
        threshold *= 1000;
        suffixIndex += 1;
    }

    let scaled = absValue / threshold;

    const maxCompactDecimals = 2;
    let rounded = Number(scaled.toFixed(maxCompactDecimals));
    if (rounded >= 1000 && suffixIndex < suffixes.length - 1) {
        suffixIndex += 1;
        scaled = rounded / 1000;
        rounded = Number(scaled.toFixed(maxCompactDecimals));
    }

    return `${formatFixedNumber(numericValue < 0 ? -rounded : rounded, {
        minimumFractionDigits: 0,
        maximumFractionDigits: maxCompactDecimals
    })}${suffixes[suffixIndex] ?? ''}`;
}

export function formatEngineeringNumber(value, options = {}) {
    const {
        compactFrom = 1_000_000,
        engineeringFrom = 1_000_000_000_000_000,
        maximumFractionDigits = 2
    } = options;

    const numericValue = Number(value ?? 0);
    if (!Number.isFinite(numericValue)) return String(value);

    const absValue = Math.abs(numericValue);
    if (absValue < compactFrom) {
        return formatFixedNumber(numericValue, {
            minimumFractionDigits: 0,
            maximumFractionDigits: absValue >= 10_000 ? 0 : maximumFractionDigits
        });
    }

    if (absValue < engineeringFrom) {
        const compactUnits = [
            { threshold: 1_000_000_000_000, suffix: 'T' },
            { threshold: 1_000_000_000, suffix: 'B' },
            { threshold: 1_000_000, suffix: 'M' }
        ];
        const unit = compactUnits.find(candidate => absValue >= candidate.threshold);
        const scaled = numericValue / unit.threshold;
        return `${formatFixedNumber(scaled, {
            minimumFractionDigits: 0,
            maximumFractionDigits
        })}${unit.suffix}`;
    }

    const exponent = Math.floor(Math.log10(absValue));
    const coefficient = numericValue / (10 ** exponent);
    return `${formatFixedNumber(coefficient, {
        minimumFractionDigits: 0,
        maximumFractionDigits
    })}e${exponent}`;
}

export function formatValFixed(value, unit, unitType, decimals) {
    const precision = Math.max(0, Math.floor(Number(decimals) || 0));
    const v = normalizeValue(value, precision);
    const formatted = v.toLocaleString(undefined, {
        minimumFractionDigits: 0,
        maximumFractionDigits: precision
    });
    const sign = v >= 0 ? '+' : '';
    if (unitType === 'multiplier') return 'x' + formatted + (unit ? ' ' + unit : '');
    if (unitType === 'percent') return sign + formatted + unit;
    return sign + formatted + (unit ? ' ' + unit : '');
}

export function formatValExact(value, unit, unitType, decimals, locale) {
    const precision = Math.max(0, Math.floor(Number(decimals) || 0));
    const v = normalizeValue(value, precision);
    const formatted = v.toLocaleString(locale, {
        minimumFractionDigits: precision,
        maximumFractionDigits: precision
    });
    const sign = v >= 0 ? '+' : '';
    if (unitType === 'multiplier') return 'x' + formatted + (unit ? ' ' + unit : '');
    if (unitType === 'percent') return sign + formatted + unit;
    return sign + formatted + (unit ? ' ' + unit : '');
}

export function decimalPlacesForDisplay(value, maxDecimals = 3) {
    const precision = Math.max(0, Math.floor(Number(maxDecimals) || 0));
    const normalized = normalizeValue(Number(value ?? 0), precision);
    const fraction = normalized.toString().split('.')[1] ?? '';
    return Math.min(precision, fraction.length);
}

export function sharedDisplayDecimals(values, maxDecimals = 3) {
    const precision = Math.max(0, Math.floor(Number(maxDecimals) || 0));
    return values.reduce((max, value) => {
        return Math.max(max, decimalPlacesForDisplay(value, precision));
    }, 0);
}

export function maxDecimalsInRows(rows) {
    return rows.reduce((max, r) => {
        if (r.isEllipsis || r._rawVal == null) return max;
        const s = normalizeValue(r._rawVal).toString().split('.')[1] ?? '';
        return Math.max(max, s.length);
    }, 0);
}

export function normalizeValue(value, digits = 4) {
    const coeff = Math.pow(10, digits);
    return Math.round(value * coeff) / coeff;
}

export function isPlainObject(value) {
    return value != null && typeof value === 'object' && !Array.isArray(value);
}

export function deepCloneJson(value) {
    if (typeof structuredClone === 'function') return structuredClone(value);
    return JSON.parse(JSON.stringify(value));
}

export function deepMergeObjects(base, override) {
    if (!isPlainObject(base) || !isPlainObject(override)) return deepCloneJson(override);
    const merged = { ...deepCloneJson(base) };
    for (const [key, value] of Object.entries(override)) {
        if (isPlainObject(value) && isPlainObject(merged[key])) {
            merged[key] = deepMergeObjects(merged[key], value);
        } else {
            merged[key] = deepCloneJson(value);
        }
    }
    return merged;
}

export function positionPopover(el, clientX, clientY) {
    const pw = el.offsetWidth;
    const ph = el.offsetHeight;
    let x = clientX + 12;
    let y = clientY + 12;
    if (x + pw > window.innerWidth) x = clientX - pw - 12;
    if (y + ph > window.innerHeight) y = window.innerHeight - ph - 12;
    if (x < 8) x = 8;
    if (y < 8) y = 8;
    el.style.left = x + 'px';
    el.style.top = y + 'px';
}

export function clampPopover(el) {
    if (!el) return;
    let x = parseFloat(el.style.left) || 0;
    let y = parseFloat(el.style.top) || 0;
    x = Math.max(0, Math.min(window.innerWidth - el.offsetWidth, x));
    y = Math.max(0, Math.min(window.innerHeight - el.offsetHeight, y));
    el.style.left = x + 'px';
    el.style.top = y + 'px';
}

export function observePopoverResize(el) {
    const observer = new ResizeObserver(() => clampPopover(el));
    observer.observe(el, { box: 'border-box' });
    return () => observer.disconnect();
}

export function makeDraggable(el, handleEl, onFocus) {
    handleEl.style.cursor = 'grab';
    handleEl.addEventListener('mousedown', e => {
        if (e.button !== 0) return;
        onFocus?.();
        const startX = e.clientX - el.offsetLeft;
        const startY = e.clientY - el.offsetTop;
        handleEl.style.cursor = 'grabbing';

        function onMove(e) {
            let x = e.clientX - startX;
            let y = e.clientY - startY;
            x = Math.max(0, Math.min(window.innerWidth - el.offsetWidth, x));
            y = Math.max(0, Math.min(window.innerHeight - el.offsetHeight, y));
            el.style.left = x + 'px';
            el.style.top = y + 'px';
        }

        function onUp() {
            handleEl.style.cursor = 'grab';
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
        }

        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
        e.preventDefault();
    });
}

const STORAGE_KEY = 'evitania_tools_offline_fishing';
const LOCATION_FIELDS = ['pond', 'difficulty'];
const NUMBER_FIELDS = ['days', 'power', 'weight', 'multiloot', 'dr', 'efficiency', 'speed', 'primaryRecord', 'secondaryRecord'];

function readNumber(params, key) {
    const raw = params.get(key);
    if (!raw?.trim()) return '';
    const value = Number(raw);
    return Number.isFinite(value) && value >= 0 ? value : '';
}

export function restoreOfflineFishingInputs(storage) {
    let params = new URLSearchParams();
    try {
        params = new URLSearchParams((storage ?? globalThis.localStorage)?.getItem(STORAGE_KEY) ?? '');
    } catch {
        // Keep the form usable when browser storage is unavailable.
    }
    return Object.fromEntries([
        ...LOCATION_FIELDS.map(key => [key, params.get(key) ?? '']),
        ...NUMBER_FIELDS.map(key => [key, readNumber(params, key)])
    ]);
}

export function persistOfflineFishingInputs(inputs, storage) {
    const params = new URLSearchParams();
    for (const key of [...LOCATION_FIELDS, ...NUMBER_FIELDS]) {
        if (inputs[key] !== '') params.set(key, inputs[key]);
    }
    try {
        (storage ?? globalThis.localStorage)?.setItem(STORAGE_KEY, params.toString());
    } catch {
        // Keep the current input usable when browser storage is unavailable.
    }
}

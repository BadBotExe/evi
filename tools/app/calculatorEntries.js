export const publicCalculatorEntries = Object.freeze([
    Object.freeze({ id: 'engineering-planner', key: 'e', label: 'Engineering Planner' }),
    Object.freeze({ id: 'smith-calculator', key: 's', label: 'Craft Planner' }),
    Object.freeze({ id: 'afk-combat', key: 'a', label: 'AFK Combat Calculator' }),
    Object.freeze({ id: 'offline-fishing', key: 'f', label: 'Offline Fishing Calculator' }),
    Object.freeze({ id: 'hourglass-rebirth', key: 'h', label: 'Hourglass Rebirth Calculator' }),
    Object.freeze({ id: 'camp', key: 'c', label: 'Camp Calculator' })
]);

export const saveCalculatorEntry = Object.freeze({
    id: 'curio-gacha', key: 'g', label: 'Curio Gacha History'
});

export function isHiddenCalculatorRequest(url) {
    const path = url.pathname.replace(/^\/(en|ru)(?=\/)/, '');
    const hiddenCalculator = url.searchParams.getAll('x').some(value => value === saveCalculatorEntry.key || value === saveCalculatorEntry.id);
    return hiddenCalculator && (/^\/tools(?:\/|$)/.test(path) ||
        /^\/bonuses(?:\/|$)/.test(path) && url.searchParams.getAll('v').includes('c'));
}

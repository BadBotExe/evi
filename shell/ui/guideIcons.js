// Assets measured at alpha > 32. Bounds are intrinsic pixels with exclusive right and bottom edges.
const spriteBounds = new Map([
['/bonuses/images/camp/hall.png', [32, 32, 0, 0, 32, 32]],
    ['/bonuses/images/camp/house.png', [32, 32, 1, 1, 31, 32]],
    ['/bonuses/images/camp/hunt.png', [32, 32, 1, 2, 31, 30]],
    ['/bonuses/images/camp/lumber.png', [32, 32, 1, 1, 31, 30]],
    ['/bonuses/images/camp/mine.png', [32, 32, 2, 1, 28, 31]],
    ['/bonuses/images/camp/pier.png', [32, 32, 3, 1, 30, 32]],
    ['/bonuses/images/camp/store.png', [32, 32, 0, 1, 32, 31]],
    ['/bonuses/images/camp/tavern.png', [32, 32, 0, 1, 32, 31]],
    ['/bonuses/images/engineer_upgrades/humble_sacrifices.png', [34, 34, 0, 0, 34, 34]],
    ['/bonuses/images/engineer_upgrades/hunter_tax_returns.png', [34, 32, 0, 0, 34, 32]],
    ['/bonuses/images/engineer_upgrades/remote_engineering.png', [32, 32, 0, 0, 32, 32]],
    ['/bonuses/images/gem_shop/hunter_cost_cruncher.png', [32, 32, 0, 1, 32, 32]],
    ['/bonuses/images/hourglass/combat_offline_gains.png', [29, 31, 0, 0, 29, 31]],
    ['/bonuses/images/hourglass/mining_offline_gains.png', [28, 30, 0, 0, 28, 30]],
    ['/bonuses/images/hourglass/phys_defence.png', [24, 32, 0, 0, 24, 32]],
    ['/bonuses/images/hourglass/woodcutting_offline_gains.png', [29, 30, 0, 0, 29, 30]],
    ['/bonuses/images/hunter_upgrades/hunter_cost_reduction.png', [79, 70, 0, 0, 79, 70]],
    ['/bonuses/images/progression/fishing_offline.png', [32, 32, 2, 1, 28, 32]],
    ['/bonuses/images/progression/fishing_speed.png', [32, 32, 1, 0, 32, 32]],
    ['/bonuses/images/progression/mining_multiloot.png', [112, 114, 0, 0, 112, 114]],
    ['/bonuses/images/progression/mining_speed.png', [112, 114, 0, 0, 112, 114]],
    ['/bonuses/images/progression/woodcutting_multiloot.png', [112, 114, 0, 0, 112, 114]],
    ['/bonuses/images/progression/woodcutting_speed.png', [112, 114, 0, 0, 112, 114]],
    ['/items/images/camp_rp.png', [32, 32, 3, 3, 30, 30]],
    ['/items/images/cards/hard/act1_hard_card.png', [24, 32, 0, 0, 24, 32]],
    ['/items/images/engineer/blueprint.png', [32, 29, 0, 0, 32, 29]],
    ['/items/images/engineer/idea.png', [30, 30, 0, 0, 30, 30]],
    ['/items/images/engineer/runic_blueprint.png', [32, 27, 0, 0, 32, 27]],
    ['/items/images/engineer/sun_scroll.png', [34, 29, 0, 0, 34, 29]],
    ['/items/images/gear/act1/ash_fishing_rod.png', [32, 32, 1, 1, 31, 30]],
    ['/items/images/gear/act1/copper_axe.png', [32, 32, 1, 4, 31, 29]],
    ['/items/images/gear/act1/copper_pickaxe.png', [32, 32, 2, 2, 30, 30]],
    ['/items/images/gear/act1/copper_sword.png', [32, 32, 2, 1, 31, 30]],
    ['/items/images/gold.png', [32, 32, 3, 1, 29, 31]],
    ['/items/images/materials/act1/copper_ore.png', [32, 32, 3, 2, 29, 30]],
    ['/items/images/materials/act1/iron_ore.png', [32, 32, 1, 2, 31, 30]],
    ['/items/images/materials/act1/solid_fuel.png', [32, 32, 2, 2, 31, 30]],
    ['/items/images/materials/act1/tin_ore.png', [32, 32, 3, 2, 29, 31]],
    ['/items/images/materials/fishing/daisy_scad.png', [32, 32, 0, 1, 31, 31]],
    ['/items/images/materials/fishing/grey_bream.png', [32, 32, 0, 2, 32, 31]],
    ['/items/images/materials/fishing/horned_snapper.png', [32, 32, 0, 0, 32, 32]],
    ['/items/images/materials/fishing/orange_snapper.png', [32, 32, 2, 1, 31, 31]],
    ['/items/images/materials/fishing/swordfish.png', [32, 32, 0, 1, 32, 32]],
    ['/items/images/materials/fishing/toot_tang.png', [32, 32, 0, 3, 32, 30]],
    ['/items/images/materials/fishing/tube_zander.png', [32, 32, 0, 1, 32, 30]],
    ['/items/images/pets/basic_bat.png', [32, 21, 0, 0, 32, 21]],
    ['/items/images/pets/slyme.png', [20, 15, 0, 0, 20, 15]],
    ['/items/images/runes/gor.png', [26, 34, 0, 0, 26, 34]],
    ['/items/images/runes/has.png', [27, 32, 0, 0, 27, 32]],
    ['/items/images/runes/lum.png', [30, 30, 0, 0, 30, 30]],
    ['/items/images/runes/mu.png', [27, 32, 0, 0, 27, 32]],
    ['/items/images/runes/ort.png', [30, 30, 0, 0, 30, 30]],
    ['/items/images/runes/rys.png', [29, 30, 0, 0, 29, 30]],
    ['/items/images/runes/vex.png', [30, 30, 0, 0, 30, 30]],
    ['/items/images/smeltery/charcoal.png', [32, 32, 4, 3, 28, 29]],
    ['/items/images/smeltery/copper_bar.png', [32, 32, 1, 6, 31, 28]],
    ['/items/images/usables/1_hour_hourglass.png', [32, 32, 2, 0, 29, 32]],
    ['/shell/images/mechanics/bonfire.png', [32, 32, 0, 0, 32, 32]],
    ['/shell/images/mechanics/camp-cat-goldy.png', [37, 35, 1, 1, 36, 34]],
    ['/shell/images/mechanics/camp-cat-greya.png', [38, 34, 1, 1, 37, 33]],
    ['/shell/images/mechanics/camp-cat-tabi.png', [37, 34, 1, 1, 36, 33]],
    ['/shell/images/mechanics/camp.png', [32, 32, 0, 0, 32, 32]],
    ['/shell/images/mechanics/class-beginner.png', [57, 64, 2, 2, 55, 62]],
    ['/shell/images/mechanics/class-mage.png', [147, 165, 2, 2, 145, 163]],
    ['/shell/images/mechanics/class-rogue.png', [138, 138, 2, 2, 136, 136]],
    ['/shell/images/mechanics/class-warrior.png', [77, 77, 2, 2, 75, 75]],
    ['/shell/images/mechanics/curios.png', [75, 67, 1, 1, 74, 66]],
    ['/shell/images/mechanics/difficulties.png', [94, 107, 0, 0, 94, 107]],
    ['/shell/images/mechanics/engineer.png', [32, 32, 1, 1, 31, 31]],
    ['/shell/images/mechanics/guild/activity.png', [32, 32, 1, 0, 31, 32]],
    ['/shell/images/mechanics/guild/calendar.png', [256, 256, 62, 62, 195, 195]],
    ['/shell/images/mechanics/guild/chest.png', [32, 32, 0, 1, 32, 32]],
    ['/shell/images/mechanics/guild/contribution.png', [32, 32, 0, 0, 31, 32]],
    ['/shell/images/mechanics/guild/efficiency.png', [32, 32, 1, 0, 29, 31]],
    ['/shell/images/mechanics/guild/funds.png', [32, 32, 1, 0, 31, 32]],
    ['/shell/images/mechanics/guild/growth.png', [32, 32, 0, 1, 32, 30]],
    ['/shell/images/mechanics/guild/guild.png', [512, 512, 68, 73, 443, 438]],
    ['/shell/images/mechanics/guild/heights.png', [32, 32, 0, 1, 31, 32]],
    ['/shell/images/mechanics/guild/research.png', [32, 32, 0, 0, 32, 31]],
    ['/shell/images/mechanics/guild/seal-rewards.png', [32, 32, 1, 1, 31, 31]],
    ['/shell/images/mechanics/guild/seals.png', [32, 32, 1, 0, 31, 32]],
    ['/shell/images/mechanics/guild/stock.png', [32, 32, 1, 0, 32, 32]],
    ['/shell/images/mechanics/guild/xp.png', [32, 32, 0, 1, 32, 31]],
    ['/shell/images/mechanics/hourglass.png', [128, 128, 26, 12, 102, 120]],
    ['/items/images/gem.png', [32, 32, 2, 4, 29, 29]],
    ['/shell/images/mechanics/hourglass/black.png', [32, 30, 0, 0, 32, 30]],
    ['/shell/images/mechanics/hourglass/blue.png', [32, 32, 0, 0, 32, 32]],
    ['/shell/images/mechanics/hourglass/engine.png', [25, 26, 0, 0, 25, 26]],
    ['/shell/images/mechanics/hourglass/gold.png', [32, 32, 0, 0, 32, 32]],
    ['/shell/images/mechanics/hourglass/green.png', [30, 31, 0, 0, 30, 31]],
    ['/shell/images/mechanics/hourglass/locked.png', [97, 138, 0, 0, 97, 138]],
    ['/shell/images/mechanics/hourglass/red.png', [32, 32, 0, 0, 32, 32]],
    ['/shell/images/mechanics/hourglass/reroll.png', [118, 132, 0, 0, 118, 132]],
    ['/shell/images/mechanics/hourglass/sand.png', [26, 21, 0, 0, 26, 21]],
    ['/shell/images/mechanics/hunter.png', [128, 128, 12, 6, 116, 127]],
    ['/shell/images/mechanics/pet-egg.png', [38, 42, 1, 1, 37, 41]],
    ['/shell/images/mechanics/pets.png', [147, 153, 2, 2, 145, 151]],
    ['/shell/images/mechanics/runes.png', [32, 32, 1, 1, 31, 31]],
    ['/shell/images/mechanics/smithing.png', [128, 128, 8, 27, 120, 106]],
]);

// These IDs are the item-catalog entries used by cards with atlas sprites.
const itemIconSources = new Map([
    ['copper_sword', '/items/images/gear/act1/copper_sword.png'],
    ['gold', '/items/images/gold.png'],
    ['copper_pickaxe', '/items/images/gear/act1/copper_pickaxe.png'],
    ['copper_axe', '/items/images/gear/act1/copper_axe.png'],
    ['swordfish', '/items/images/materials/fishing/swordfish.png'],
]);

const vectors = {
    diamond: ['1 1 22 22', '<path d="M12 2 22 12 12 22 2 12Z"/>'],
    tiers: ['1 2 22 20', '<path d="M7 3h15l-5 6H2zm0 6h15l-5 6H2zm0 6h15l-5 6H2z"/>'],
    grid: ['1 1 22 22', '<rect x="2" y="2" width="20" height="20" rx="2"/><path d="M2 9h20M2 15h20M9 2v20m6-20v20"/>'],
    trend: ['1 1 22 22', '<path d="M2 22 22 2M12 2h10v10"/>'],
    focus: ['1 1 22 22', '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4"/>'],
    hammer: ['1 1 22 22', '<path d="m2 18 11-11 4 4L6 22zm9-15 4-1 7 7-4 4z"/>'],
    combine: ['1 1 22 22', '<circle cx="12" cy="12" r="10"/><path d="M7 12h10m-5-5v10"/>'],
    bolt: ['3 0 18 24', '<path d="m13 1-9 13h7l-1 9 10-13h-7z"/>'],
    person: ['2 1 20 22', '<circle cx="12" cy="6" r="4"/><path d="M3 22v-3a9 9 0 0 1 18 0v3Z"/>'],
    home: ['0 0 24 24', '<path d="m3 10 9-7 9 7M5 9v11h5v-6h4v6h5V9"/>'],
    check: ['2 3 20 18', '<path d="m4 12 5 5L20 6"/>'],
    up: ['3 0 18 24', '<path d="M12 23V1m-8 8 8-8 8 8"/>'],
    rotate: ['1 1 22 22', '<path d="M3 8a10 10 0 1 1-1 6M3 2v6h6"/>'],
    shield: ['2 0 20 24', '<path d="m12 1 9 4v6c0 5-4 9-9 12-5-3-9-7-9-12V5z"/>'],
    warning: ['0 1 24 22', '<path d="M12 2 1 22h22zM12 9v5m0 4h.01"/>'],
    spark: ['1 0 22 24', '<path d="m12 1 2 8 8 3-8 3-2 8-2-8-8-3 8-3z"/>'],
    columns: ['1 1 22 22', '<path d="M2 22V2h5v20m3 0V8h5v14m3 0V5h4v17M2 22h20"/>'],
    branch: ['1 1 22 22', '<path d="M12 2v9m0 0-10 8v3m10-11 10 8v3m-10-11v11"/>'],
    scales: ['1 1 22 22', '<path d="M12 2v20m-6 0h12M2 7h20M5 7l-3 8h6zm14 0-3 8h6z"/>'],
    calculator: ['4.25 1.25 15.5 21.5', '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M8 7h8m-8 5h1m6 0h1m-8 5h1m6 0h1"/>']
};

export function getGuideSpriteFit(source) {
    const bounds = spriteBounds.get(source.split('?')[0]);
    if (!bounds) return undefined;
    const [width, height, left, top, right, bottom] = bounds;
    const canvas = Math.max(width, height);
    return {
        scale: canvas / Math.max(right - left, bottom - top),
        x: (width - left - right) * 50 / canvas,
        y: (height - top - bottom) * 50 / canvas
    };
}

export function getGuideCardIconSource([, id, source]) {
    return source ?? itemIconSources.get(id);
}

export function renderGuideVector(name, attributes = '') {
    const [viewBox, shape] = vectors[name];
    const stroke = name === 'calculator' ? '1.5' : '2';
    return `<svg${attributes} viewBox="${viewBox}" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${shape}</svg>`;
}

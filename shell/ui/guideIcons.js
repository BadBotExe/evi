// Assets measured at alpha > 32. Bounds are intrinsic pixels with exclusive right and bottom edges.
const spriteBounds = new Map([
    ['/shell/images/mechanics/account-progression.png', [256, 256, 20, 40, 237, 226]],
    ['/shell/images/mechanics/act1-town.png', [54, 54, 6, 2, 48, 54]],
    ['/shell/images/mechanics/act2-town.png', [54, 54, 0, 4, 54, 53]],
    ['/shell/images/mechanics/tower.png', [130, 151, 1, 0, 130, 151]],
    ['/shell/images/mechanics/journal.png', [256, 256, 40, 24, 216, 242]],
    ['/shell/images/mechanics/map.png', [128, 128, 7, 19, 121, 114]],
    ['/shell/images/mechanics/stash.png', [128, 128, 18, 19, 110, 114]],
    ['/shell/images/mechanics/talents.png', [128, 128, 13, 18, 115, 115]],
    ['/shell/images/mechanics/lone-wolf.png', [32, 32, 1, 1, 31, 31]],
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
    ['/items/images/curio/elden_monolith.png', [49, 70, 0, 0, 49, 70]],
    ['/items/images/curio/urn_flask.png', [56, 70, 0, 0, 56, 70]],
    ['/items/images/curio/century_tome.png', [58, 71, 0, 0, 58, 71]],
    ['/items/images/curio/crystal_cranium.png', [55, 68, 0, 0, 55, 68]],
    ['/items/images/curio/ever_eclipsed_sun.png', [60, 73, 0, 0, 60, 73]],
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
    ['/shell/images/mechanics/quests.png', [128, 128, 11, 14, 122, 119]],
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
    ['/shell/images/mechanics/evitania-online.png', [32, 32, 0, 0, 32, 32]],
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
    ['/cards/images/boar.png', [264, 170, 1, 0, 263, 170]],
    ['/cards/images/pebble.png', [265, 170, 0, 1, 265, 170]],
    ['/cards/images/plant.png', [132, 172, 0, 0, 132, 172]],
    ['/cards/images/bringer_of_death.png', [168, 174, 0, 0, 168, 174]],
    ['/items/images/usables/rename_feather.png', [32, 32, 2, 1, 31, 32]],
    ['/cards/images/bat.png', [274, 142, 0, 0, 274, 142]],
    ['/cards/images/yrsainir.png', [272, 174, 0, 0, 272, 174]],
].map(([source, bounds]) => [source.split('?')[0], bounds]));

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

export function escapeMarkup(value) {
    return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

export function guideArtAttributes(src) {
    const fit = getGuideSpriteFit(src);
    if (!fit || (fit.scale === 1 && fit.x === 0 && fit.y === 0)) return '';
    return guideArtStyle(fit);
}

function guideArtStyle({ scale, x, y }, suffix = '') {
    return ` data-guide-art style="--guide-art-scale:${scale.toFixed(6)};--guide-art-x:${x.toFixed(6)}%;--guide-art-y:${y.toFixed(6)}%${suffix}"`;
}

// Keep the source URL inert until the manifest and sheet have been checked.
export function stageHomepageImages(markup) {
    return markup.replace(/(<img\b[^<>]*?\s)src="/g, '$1data-home-src="')
        .replace(/(<image\b[^<>]*?\s)href="/g, '$1data-home-src="');
}

export function renderGuideSprite(src, variant, alt = '') {
    const sizeClass = variant ? ` ui-guide-sprite-${variant}` : '';
    return `<img class="ui-guide-sprite${sizeClass}" src="${escapeMarkup(src)}" alt="${escapeMarkup(alt)}"${guideArtAttributes(src)}>`;
}

export function getGuideCardIconSource([, , source]) {
    return source;
}

export function renderGuideIcon(name, classes = '') {
    return `<span class="ui-guide-icon${classes ? ' ' + classes : ''}" data-guide-icon="${name}" aria-hidden="true"></span>`;
}

export function createGuideAtlasSprite(asset, alt, classes, document) {
    const { width, height, sheetWidth, sheetHeight, x, y, url } = asset;
    const sprite = document.createElement('span');
    const artwork = document.createElement('span');
    const longestSide = Math.max(width, height);

    sprite.className = ['ui-guide-atlas', classes].filter(Boolean).join(' ');
    if (alt) {
        sprite.setAttribute('role', 'img');
        sprite.setAttribute('aria-label', alt);
    }
    artwork.className = 'ui-guide-atlas-art';
    artwork.style.setProperty('--guide-atlas-width', `${width / longestSide * 100}%`);
    artwork.style.setProperty('--guide-atlas-height', `${height / longestSide * 100}%`);
    artwork.style.backgroundImage = `url("${url}")`;
    artwork.style.backgroundSize = `${sheetWidth / width * 100}% ${sheetHeight / height * 100}%`;
    const backgroundOffset = (offset, spriteSize, sheetSize) =>
        sheetSize > spriteSize ? offset / (sheetSize - spriteSize) * 100 : 0;
    artwork.style.backgroundPosition = `${backgroundOffset(x, width, sheetWidth)}% ${backgroundOffset(y, height, sheetHeight)}%`;
    sprite.append(artwork);
    return sprite;
}

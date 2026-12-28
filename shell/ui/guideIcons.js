// Assets measured at alpha > 32. Bounds are intrinsic pixels with exclusive right and bottom edges.
const spriteBounds = new Map([
    ['/shell/images/mechanics/account-progression.png?v=6ea58cecf9', [256, 256, 20, 40, 237, 226]],
    ['/shell/images/mechanics/act1-town.png?v=779f98f1d0', [54, 54, 6, 2, 48, 54]],
    ['/shell/images/mechanics/act2-town.png?v=110f3f2f18', [54, 54, 0, 4, 54, 53]],
    ['/shell/images/mechanics/tower.png?v=17ca5c4589', [130, 151, 1, 0, 130, 151]],
    ['/shell/images/mechanics/journal.png?v=1deb2dafe7', [256, 256, 40, 24, 216, 242]],
    ['/shell/images/mechanics/map.png?v=f1e397df2f', [128, 128, 7, 19, 121, 114]],
    ['/shell/images/mechanics/stash.png?v=ffafd4cbab', [128, 128, 18, 19, 110, 114]],
    ['/shell/images/mechanics/talents.png?v=892c1cc792', [128, 128, 13, 18, 115, 115]],
    ['/shell/images/mechanics/lone-wolf.png?v=3f78290c42', [32, 32, 1, 1, 31, 31]],
['/bonuses/images/camp/hall.png?v=c53d891ad8', [32, 32, 0, 0, 32, 32]],
    ['/bonuses/images/camp/house.png?v=4c438594df', [32, 32, 1, 1, 31, 32]],
    ['/bonuses/images/camp/hunt.png?v=f820b88bc7', [32, 32, 1, 2, 31, 30]],
    ['/bonuses/images/camp/lumber.png?v=66a20e7033', [32, 32, 1, 1, 31, 30]],
    ['/bonuses/images/camp/mine.png?v=8d0eeb4af1', [32, 32, 2, 1, 28, 31]],
    ['/bonuses/images/camp/pier.png?v=40a306fbf5', [32, 32, 3, 1, 30, 32]],
    ['/bonuses/images/camp/store.png?v=a4a2737861', [32, 32, 0, 1, 32, 31]],
    ['/bonuses/images/camp/tavern.png?v=7745531f8c', [32, 32, 0, 1, 32, 31]],
    ['/bonuses/images/engineer_upgrades/humble_sacrifices.png?v=74431d7d4c', [34, 34, 0, 0, 34, 34]],
    ['/bonuses/images/engineer_upgrades/hunter_tax_returns.png?v=2c952e64b1', [34, 32, 0, 0, 34, 32]],
    ['/bonuses/images/engineer_upgrades/remote_engineering.png?v=7f3ee62ec2', [32, 32, 0, 0, 32, 32]],
    ['/bonuses/images/gem_shop/hunter_cost_cruncher.png?v=e492690721', [32, 32, 0, 1, 32, 32]],
    ['/bonuses/images/hourglass/combat_offline_gains.png?v=d69529b3a5', [29, 31, 0, 0, 29, 31]],
    ['/bonuses/images/hourglass/mining_offline_gains.png?v=e9e48213a2', [28, 30, 0, 0, 28, 30]],
    ['/bonuses/images/hourglass/phys_defence.png?v=a80cf45e7f', [24, 32, 0, 0, 24, 32]],
    ['/bonuses/images/hourglass/woodcutting_offline_gains.png?v=078fc06fa5', [29, 30, 0, 0, 29, 30]],
    ['/bonuses/images/hunter_upgrades/hunter_cost_reduction.png?v=71d00bc467', [79, 70, 0, 0, 79, 70]],
    ['/bonuses/images/progression/fishing_offline.png?v=05acbdb3f2', [32, 32, 2, 1, 28, 32]],
    ['/bonuses/images/progression/fishing_speed.png?v=30d69d1c21', [32, 32, 1, 0, 32, 32]],
    ['/bonuses/images/progression/mining_multiloot.png?v=c1e138d2fc', [112, 114, 0, 0, 112, 114]],
    ['/bonuses/images/progression/mining_speed.png?v=bc9381d8cf', [112, 114, 0, 0, 112, 114]],
    ['/bonuses/images/progression/woodcutting_multiloot.png?v=5b1e663cf6', [112, 114, 0, 0, 112, 114]],
    ['/bonuses/images/progression/woodcutting_speed.png?v=0b4b0da516', [112, 114, 0, 0, 112, 114]],
    ['/items/images/camp_rp.png?v=d129d591e1', [32, 32, 3, 3, 30, 30]],
    ['/items/images/curio/elden_monolith.png?v=7142dfaa2a', [49, 70, 0, 0, 49, 70]],
    ['/items/images/curio/urn_flask.png?v=e06e6f1cd4', [56, 70, 0, 0, 56, 70]],
    ['/items/images/curio/century_tome.png?v=f510141e18', [58, 71, 0, 0, 58, 71]],
    ['/items/images/curio/crystal_cranium.png?v=62f1bb51df', [55, 68, 0, 0, 55, 68]],
    ['/items/images/curio/ever_eclipsed_sun.png?v=b3b39e0b52', [60, 73, 0, 0, 60, 73]],
    ['/items/images/cards/hard/act1_hard_card.png?v=6c30c996dd', [24, 32, 0, 0, 24, 32]],
    ['/items/images/engineer/blueprint.png?v=bd6dace299', [32, 29, 0, 0, 32, 29]],
    ['/items/images/engineer/idea.png?v=aabed75749', [30, 30, 0, 0, 30, 30]],
    ['/items/images/engineer/runic_blueprint.png?v=6fade41833', [32, 27, 0, 0, 32, 27]],
    ['/items/images/engineer/sun_scroll.png?v=b719074452', [34, 29, 0, 0, 34, 29]],
    ['/items/images/gear/act1/ash_fishing_rod.png?v=5b6670d50b', [32, 32, 1, 1, 31, 30]],
    ['/items/images/gear/act1/copper_axe.png?v=c03dfe69fc', [32, 32, 1, 4, 31, 29]],
    ['/items/images/gear/act1/copper_pickaxe.png?v=70d0b2c4f4', [32, 32, 2, 2, 30, 30]],
    ['/items/images/gear/act1/copper_sword.png?v=09f867792a', [32, 32, 2, 1, 31, 30]],
    ['/items/images/gold.png?v=68c77ec774', [32, 32, 3, 1, 29, 31]],
    ['/items/images/materials/act1/copper_ore.png?v=74a0a85972', [32, 32, 3, 2, 29, 30]],
    ['/items/images/materials/act1/iron_ore.png?v=eceb35aaa5', [32, 32, 1, 2, 31, 30]],
    ['/items/images/materials/act1/solid_fuel.png?v=c6508299d4', [32, 32, 2, 2, 31, 30]],
    ['/items/images/materials/act1/tin_ore.png?v=40295ec77d', [32, 32, 3, 2, 29, 31]],
    ['/items/images/materials/fishing/daisy_scad.png?v=21c0c06e96', [32, 32, 0, 1, 31, 31]],
    ['/items/images/materials/fishing/grey_bream.png?v=8eed54236f', [32, 32, 0, 2, 32, 31]],
    ['/items/images/materials/fishing/horned_snapper.png?v=b8410e138b', [32, 32, 0, 0, 32, 32]],
    ['/items/images/materials/fishing/orange_snapper.png?v=de3461023a', [32, 32, 2, 1, 31, 31]],
    ['/items/images/materials/fishing/swordfish.png?v=224418a2f0', [32, 32, 0, 1, 32, 32]],
    ['/items/images/materials/fishing/toot_tang.png?v=6ed6f47239', [32, 32, 0, 3, 32, 30]],
    ['/items/images/materials/fishing/tube_zander.png?v=cda0f09bc4', [32, 32, 0, 1, 32, 30]],
    ['/items/images/pets/basic_bat.png?v=4b0ffd915c', [32, 21, 0, 0, 32, 21]],
    ['/items/images/pets/slyme.png?v=7550b11e17', [20, 15, 0, 0, 20, 15]],
    ['/items/images/runes/gor.png?v=c73b96728f', [26, 34, 0, 0, 26, 34]],
    ['/items/images/runes/has.png?v=933ee2f87a', [27, 32, 0, 0, 27, 32]],
    ['/items/images/runes/lum.png?v=5f76ee3563', [30, 30, 0, 0, 30, 30]],
    ['/items/images/runes/mu.png?v=6de6fb3470', [27, 32, 0, 0, 27, 32]],
    ['/items/images/runes/ort.png?v=d92a08a044', [30, 30, 0, 0, 30, 30]],
    ['/items/images/runes/rys.png?v=ae81b87414', [29, 30, 0, 0, 29, 30]],
    ['/items/images/runes/vex.png?v=881d016025', [30, 30, 0, 0, 30, 30]],
    ['/items/images/smeltery/charcoal.png?v=80e376486f', [32, 32, 4, 3, 28, 29]],
    ['/items/images/smeltery/copper_bar.png?v=ed80dc7d62', [32, 32, 1, 6, 31, 28]],
    ['/items/images/usables/1_hour_hourglass.png?v=d6840536f9', [32, 32, 2, 0, 29, 32]],
    ['/shell/images/mechanics/quests.png?v=0385d7c892', [128, 128, 11, 14, 122, 119]],
    ['/shell/images/mechanics/bonfire.png?v=a5f843a585', [32, 32, 0, 0, 32, 32]],
    ['/shell/images/mechanics/camp-cat-goldy.png?v=498ae6bf17', [37, 35, 1, 1, 36, 34]],
    ['/shell/images/mechanics/camp-cat-greya.png?v=9c996a08e2', [38, 34, 1, 1, 37, 33]],
    ['/shell/images/mechanics/camp-cat-tabi.png?v=4ef031966d', [37, 34, 1, 1, 36, 33]],
    ['/shell/images/mechanics/camp.png?v=c53d891ad8', [32, 32, 0, 0, 32, 32]],
    ['/shell/images/mechanics/class-beginner.png?v=27411effd9', [57, 64, 2, 2, 55, 62]],
    ['/shell/images/mechanics/class-mage.png?v=6f494998d1', [147, 165, 2, 2, 145, 163]],
    ['/shell/images/mechanics/class-rogue.png?v=6830bd3dfd', [138, 138, 2, 2, 136, 136]],
    ['/shell/images/mechanics/class-warrior.png?v=c720c87151', [77, 77, 2, 2, 75, 75]],
    ['/shell/images/mechanics/curios.png?v=24edd58f5f', [75, 67, 1, 1, 74, 66]],
    ['/shell/images/mechanics/difficulties.png?v=068ba0cfac', [94, 107, 0, 0, 94, 107]],
    ['/shell/images/mechanics/engineer.png?v=9fdd456e5e', [32, 32, 1, 1, 31, 31]],
    ['/shell/images/mechanics/evitania-online.png?v=22a4301635', [32, 32, 0, 0, 32, 32]],
    ['/shell/images/mechanics/guild/activity.png?v=fb59f4a1f9', [32, 32, 1, 0, 31, 32]],
    ['/shell/images/mechanics/guild/calendar.png?v=111438bc65', [256, 256, 62, 62, 195, 195]],
    ['/shell/images/mechanics/guild/chest.png?v=97f5b4bdea', [32, 32, 0, 1, 32, 32]],
    ['/shell/images/mechanics/guild/contribution.png?v=0cf7febc93', [32, 32, 0, 0, 31, 32]],
    ['/shell/images/mechanics/guild/efficiency.png?v=2f6c86c9eb', [32, 32, 1, 0, 29, 31]],
    ['/shell/images/mechanics/guild/funds.png?v=25ad298511', [32, 32, 1, 0, 31, 32]],
    ['/shell/images/mechanics/guild/growth.png?v=a0e9862638', [32, 32, 0, 1, 32, 30]],
    ['/shell/images/mechanics/guild/guild.png?v=e980d01fcc', [512, 512, 68, 73, 443, 438]],
    ['/shell/images/mechanics/guild/heights.png?v=bbe057de47', [32, 32, 0, 1, 31, 32]],
    ['/shell/images/mechanics/guild/research.png?v=f6f48e088b', [32, 32, 0, 0, 32, 31]],
    ['/shell/images/mechanics/guild/seal-rewards.png?v=4d5d0529ef', [32, 32, 1, 1, 31, 31]],
    ['/shell/images/mechanics/guild/seals.png?v=f857c93a9d', [32, 32, 1, 0, 31, 32]],
    ['/shell/images/mechanics/guild/stock.png?v=edd6bf9ade', [32, 32, 1, 0, 32, 32]],
    ['/shell/images/mechanics/guild/xp.png?v=df1bb4b439', [32, 32, 0, 1, 32, 31]],
    ['/shell/images/mechanics/hourglass.png?v=ba8ea853ab', [128, 128, 26, 12, 102, 120]],
    ['/items/images/gem.png?v=7baa400b18', [32, 32, 2, 4, 29, 29]],
    ['/shell/images/mechanics/hourglass/black.png?v=852534f31c', [32, 30, 0, 0, 32, 30]],
    ['/shell/images/mechanics/hourglass/blue.png?v=7ca64a54d6', [32, 32, 0, 0, 32, 32]],
    ['/shell/images/mechanics/hourglass/engine.png?v=9e38435921', [25, 26, 0, 0, 25, 26]],
    ['/shell/images/mechanics/hourglass/gold.png?v=29d8f7ab18', [32, 32, 0, 0, 32, 32]],
    ['/shell/images/mechanics/hourglass/green.png?v=2317c207b3', [30, 31, 0, 0, 30, 31]],
    ['/shell/images/mechanics/hourglass/locked.png?v=20c401324d', [97, 138, 0, 0, 97, 138]],
    ['/shell/images/mechanics/hourglass/red.png?v=0b57bf5acc', [32, 32, 0, 0, 32, 32]],
    ['/shell/images/mechanics/hourglass/reroll.png?v=24e49a38da', [118, 132, 0, 0, 118, 132]],
    ['/shell/images/mechanics/hourglass/sand.png?v=fd66be593a', [26, 21, 0, 0, 26, 21]],
    ['/shell/images/mechanics/hunter.png?v=f86f6857cf', [128, 128, 12, 6, 116, 127]],
    ['/shell/images/mechanics/pet-egg.png?v=07b6429238', [38, 42, 1, 1, 37, 41]],
    ['/shell/images/mechanics/pets.png?v=c97029d64e', [147, 153, 2, 2, 145, 151]],
    ['/shell/images/mechanics/runes.png?v=f515672ddb', [32, 32, 1, 1, 31, 31]],
    ['/shell/images/mechanics/smithing.png?v=d7251243d6', [128, 128, 8, 27, 120, 106]],
    ['/cards/images/boar.png?v=33d2ad21ca', [264, 170, 1, 0, 263, 170]],
    ['/cards/images/pebble.png?v=d5d0f7eb15', [265, 170, 0, 1, 265, 170]],
    ['/cards/images/plant.png?v=9ab20b69df', [132, 172, 0, 0, 132, 172]],
    ['/cards/images/bringer_of_death.png?v=43bb010d76', [168, 174, 0, 0, 168, 174]],
    ['/items/images/usables/rename_feather.png?v=85c9ec101a', [32, 32, 2, 1, 31, 32]],
    ['/cards/images/bat.png?v=00a6ea5f51', [274, 142, 0, 0, 274, 142]],
    ['/cards/images/yrsainir.png?v=6a69f31d82', [272, 174, 0, 0, 272, 174]],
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

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { parseFragment } from 'parse5';
import sharp from 'sharp';
import { getGuideCardIconSource, getGuideSpriteFit } from '../ui/guideIcons.js';
import { renderHomepageDetailMarkup } from './aboutSection.js';
import { homepageDetails, homepageGoals, homepageSections } from './homepageContent.js';

const root = new URL('../../', import.meta.url);
const definitions = JSON.parse(readFileSync(new URL('bonuses/bonuses.json', root), 'utf8')).bonus_types;

function collectImages(node, output) {
    if (node.tagName === 'img') {
        output.push(Object.fromEntries(node.attrs.map(({ name, value }) => [name, value])));
    }
    for (const child of node.childNodes ?? []) collectImages(child, output);
    return output;
}

function guideImages(id) {
    return collectImages(parseFragment(renderHomepageDetailMarkup(homepageDetails[id], definitions)), []);
}

async function readVisibleBounds(source) {
    const filename = fileURLToPath(new URL(source.slice(1), root));
    const { data, info } = await sharp(filename).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const { width, height, channels } = info;
    let left = width;
    let right = 0;
    let top = height;
    let bottom = 0;
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            if (data[(y * width + x) * channels + channels - 1] <= 32) continue;
            left = Math.min(left, x);
            right = Math.max(right, x + 1);
            top = Math.min(top, y);
            bottom = Math.max(bottom, y + 1);
        }
    }
    const canvas = Math.max(width, height);
    return {
        length: Math.max(right - left, bottom - top) / canvas,
        x: (left + right - width) * 50 / canvas,
        y: (top + bottom - height) * 50 / canvas
    };
}

test('shared sprite fitting sizes and centers actual artwork across guide bodies and titles', async () => {
    const cards = [...homepageSections.flatMap(section => section.cards), ...homepageGoals];
    const sources = new Set(cards.filter(card => card.icon).map(card => getGuideCardIconSource(card.icon)));
    for (const id of Object.keys(homepageDetails)) {
        for (const image of guideImages(id)) {
            if (image.class?.split(' ').includes('ui-guide-sprite')) sources.add(image.src);
        }
    }

    assert.ok(sources.size > 50, 'cover both guide decorations and comparative diagrams');
    for (const source of sources) {
        const fit = getGuideSpriteFit(source);
        assert.ok(fit, source + ' must use measured bounds');
        const bounds = await readVisibleBounds(source);
        assert.ok(Math.abs(bounds.length * fit.scale - 1) < 1e-6, source + ' fills its visible role');
        assert.ok(Math.abs(bounds.x + fit.x) < 1e-6, source + ' centers horizontally');
        assert.ok(Math.abs(bounds.y + fit.y) < 1e-6, source + ' centers vertically');
    }
});

test('Guild uses the castle sprite referenced by the game menu', async () => {
    const guild = homepageSections.flatMap(section => section.cards).find(card => card.detail === 'guild');
    const source = getGuideCardIconSource(guild.icon);
    const { width, height } = await sharp(fileURLToPath(new URL(source.slice(1), root))).metadata();
    assert.deepEqual([width, height], [512, 512]);
});

test('Optimize Camp progression uses the same visible artwork role as the class comparison', () => {
    const images = guideImages('optimize-camp');
    const steps = images.filter(({ class: names, src }) => names.includes('ui-guide-sprite-diagram') &&
        /\/(?:hall|tavern|camp-cat-greya)\.png$/.test(new URL(src, root).pathname));
    assert.deepEqual(steps.slice(0, 3).map(({ src }) => new URL(src, root).pathname.split('/').at(-1)),
        ['hall.png', 'tavern.png', 'camp-cat-greya.png']);
    for (const image of steps.slice(0, 3)) {
        const { scale, x, y } = getGuideSpriteFit(image.src);
        assert.equal(Object.hasOwn(image, 'data-guide-art'), scale !== 1 || x !== 0 || y !== 0, image.src);
    }
    assert.ok(guideImages('classes-talents').some(image =>
        image.class.includes('ui-guide-sprite-portrait') && Object.hasOwn(image, 'data-guide-art')));
});

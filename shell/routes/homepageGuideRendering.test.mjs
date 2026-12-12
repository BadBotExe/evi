import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { setLocale } from '../../i18n/locale.js';
import { renderHomepageDetailMarkup } from './aboutSection.js';
import { homepageDetails } from './homepageContent.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const definitions = JSON.parse(read('../../bonuses/bonuses.json')).bonus_types;

// Approved English and Russian markup with the shared popover visual standards.
// Normalize formatting whitespace and generated image cache versions.
const approved = {
    'optimize-camp': [
        'cf9727c5505ae094540d87ca6ce34b95fc9c6486d17064b9b7c6ad5ee0833b67',
        '98fc955adbc4fbe8ab8b632a80ae122627b923cabfbadc49e9f543762d582a08'
    ],
    'camp': [
        'f8b443ba833e396427b6f04dcdd2e37d2cb54a3ab683f5be36d3cf68d814a441',
        'a18f6d4e4521042bb7c867b6c4af68ae91e527744ae12451a7268a3d87b3593a'
    ],
    'runes': [
        '770a88d0b604b01bf8a5317286b7354f6152e7a676b34c5f1746d1ef4afe4f78',
        'bff02be7ee15ebbc68d8675a7c3c828bcd7228c674d06e10d9bd4a973e410c9d'
    ],
    'pets': [
        '4e3b9c0385c8e0630970ebbbe2869fc628375ab114415313b4d8d76613779d7c',
        'd2759194b2196b67e4d4cc724c26864b4739e9a7899a3e067d655e93f2a19726'
    ],
    'curio': [
        'a5e0dda90a0e3bd08316eabf7c0583c4a482648cbb4288db08c0ae3919bc2b1a',
        '49006ef062b4e3c6ed4d54fa83ed65812da2971d25a248f811b9bca1772c8e89'
    ],
    'classes-talents': [
        '21c242cadd1ea8f4d19fb0cd53bbc295df8ab5727560cb24087d365cbbfc96d4',
        '8ce2b6d30472e294b8d1771f776d6c916c798c347870de8e0f741b43cfec1ce4'
    ],
    'difficulties': [
        '04443e4086acc4e248d2cbba0a0559834428d2914a9e98f89f6be1ea3157ffa1',
        '4eed868525574f92b70142e59b2b479a4e3c5acf27c463179c767514731ba7ef'
    ]
};

test('migrated definitions preserve the approved markup in both locales', () => {
    try {
        for (const [index, locale] of ['en', 'ru'].entries()) {
            setLocale(locale);
            for (const [id, hashes] of Object.entries(approved)) {
                const definition = homepageDetails[id];
                const copy = { ...definition, blocks: structuredClone(definition.blocks) };
                const markup = renderHomepageDetailMarkup(copy, definitions);
                const normalized = markup
                    .replace(/>\s+</g, '><')
                    .replace(/<div\s+class=/g, '<div class=')
                    .replace(/((?:src|href)="[^"]+\.png)\?v=[a-f0-9]+"/g, '$1"')
                    .trim();
                assert.equal(createHash('sha256').update(normalized).digest('hex'), hashes[index], id + ' ' + locale);
            }
        }
    } finally {
        setLocale('en');
    }
});

test('all homepage guides use declarative blocks and one render and language refresh path', () => {
    for (const [id, definition] of Object.entries(homepageDetails)) {
        assert.ok(definition.blocks.length, id);
        assert.ok(!Object.hasOwn(definition, 'render'), id);
        assert.match(renderHomepageDetailMarkup(definition, definitions), /^<article\b/, id);
    }

    const homepage = read('./aboutSection.js');
    const camp = read('./homepageCamp.js');
    assert.match(homepage, /return renderDetailPanel\(detail, \{ definitions, failed, bonusRows }\)/);
    assert.match(homepage, /detail\.blocks\.map\(block => renderDetailBlock\(/);
    assert.doesNotMatch(homepage, /detail === homepageDetails|function render(?:Curio|Pets|Runes|Classes|Difficulties)Detail\b/);
    assert.doesNotMatch(camp, /<article\b|<section\b|renderDetailPanel|renderResourceLink/);
    const refresh = homepage.slice(homepage.indexOf('function refreshLanguage()'), homepage.indexOf('function updateDetailUrl'));
    assert.match(refresh, /renderOverlayBody\(overlay, entry, statDefinitions, failed\)/);
    assert.doesNotMatch(refresh, /innerHTML|active\.id|active\.detail/);
});

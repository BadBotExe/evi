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
        '3e2712dd1e66653d1e12c247fd914c14c0c8746d866701cc33259f19be7245f2',
        '8e60474029dc9d494f13b176680b9eec22ad7c7eba47109af2b00cec6ef0a967'
    ],
    'pets': [
        '11453128f1857f0858f6b6f62a8d7987a9ca3dbda3363a98fd428f97f2bcc523',
        'fb53f4f2c5dbf0d2e074b274434090618373a1c81373614b007becd4a5d6e957'
    ],
    'curio': [
        '565164b1a405cc2d3cbbd3598514134bbc2417cd5ef0840d5f9346618fef4c88',
        '56a22b0da61d62d0d4e96a334b3bc77e2d0c0da85836b3e41344ed282c386906'
    ],
    'classes-talents': [
        'a4842798fceee2d2080132d3b2503f721fe25854c1c0dcc1ae212cebd00c96ea',
        'b6daa0b7bdd69198863e2ec085b3851fc86395d015b4c8a17ddba93c5efdc9ea'
    ],
    'difficulties': [
        'a9dfb91f185d4fb9d943464cbb83cec28070ff00ca1ddbaa96c2baebf435f237',
        'df56b0d69e469e5397ada3b746b3dfdf55a451dcf9c98f7bf2fd5ac6a22368dd'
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

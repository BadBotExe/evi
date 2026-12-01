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
        '0f2463c328c260aecf0865e267420d1537a7ae37e7559f2b41353f2b4d8a1e8e',
        '8ad3f675f0ce85cdff897def766ff4477404ac04a732317e90096f6125e9f32c'
    ],
    'camp': [
        '83ebd92356f423decd27faa08c918b2400a8bf569c1d220d7ac5991864cd1bf6',
        'ea26ba826bb299256cdb359494abaca9ef3a93f7655a877b3cc16df2ffd059b6'
    ],
    'runes': [
        '56eb66e039893f39c5f4c7e900bfd11a103452d690de979c3e73e2ed0a5d7da8',
        '4e5daa1bbd4402e5a7c7d95fef06183c532e58cd28ef4f78e31394e00c2d06cb'
    ],
    'pets': [
        '4c2e8d2f776c74c45615596a65354779c0fda0520d6b4d2313f15b59419376a2',
        '752bc5cb6bdd3a2381fd70169057a7a31a5b315d6dd52c993ed3b4a8fe2a1ce2'
    ],
    'curio': [
        '182450de58540956f860d59c58486cd80dbd528979eb94ca746cef928854c378',
        '9da2c0ab72013a89b2d9f4568cce121e3653e2c5cdbaf758872f64888e7f1d3f'
    ],
    'classes-talents': [
        '3598a9aabb4db4f1be297e8d74cc1ed4643c65ab2bff377ca716099aa80fb5f9',
        '3922718b067e3477b911809f27d081f5500863021680472e85fa3f06356a9be4'
    ],
    'difficulties': [
        '73ac286b6b83de9bf9c15ad632a2c74ff1643508d7c196fd8bfd2c8692b7959b',
        '31aa5956acc600cded1ca65724aca4cfa86880e33c07d39b29e3ca3f982d36b0'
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
    assert.match(homepage, /return renderDetailPanel\(detail, \{ definitions, failed }\)/);
    assert.match(homepage, /detail\.blocks\.map\(block => renderDetailBlock\(/);
    assert.doesNotMatch(homepage, /detail === homepageDetails|function render(?:Curio|Pets|Runes|Classes|Difficulties)Detail\b/);
    assert.doesNotMatch(camp, /<article\b|<section\b|renderDetailPanel|renderResourceLink/);
    const refresh = homepage.slice(homepage.indexOf('function refreshLanguage()'), homepage.indexOf('function updateDetailUrl'));
    assert.match(refresh, /renderOverlayBody\(overlay, entry, statDefinitions, failed\)/);
    assert.doesNotMatch(refresh, /innerHTML|active\.id|active\.detail/);
});

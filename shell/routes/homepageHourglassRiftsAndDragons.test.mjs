import { expectedRu } from '../../i18n/fixtures-ru.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setLocale } from '../../i18n/locale.js';
import { renderHomepageDetailMarkup } from './aboutSection.js';
import { hourglassSections } from './homepageHourglass.js';

const markup = index => renderHomepageDetailMarkup(hourglassSections[index], []);

test('paired rifts each have an icon and label on their own row with one shared priority', () => {
    const pairs = [...markup(5).matchAll(/<div class="ui-guide-stack ui-guide-stack-tight">((?:<div class="ui-panel-with-icon ui-guide-info-row">.*?<\/div>){2})<\/div>/g)];
    assert.equal(pairs.length, 2);
    const files = pairs.map(([, pair]) => [...pair.matchAll(/src="[^"]+\/([a-z0-9_]+\.png)(?:\?v=[a-f0-9]+)?"/g)].map(([, file]) => file));
    assert.deepEqual(files, [
        ['orange_chroma_rift.png', 'orange_chroma_rift_2.png'],
        ['sands_of_time_rift_2.png', 'sands_of_time_rift_3.png']
    ]);
});

test('dragon labels share capitalization and the strategy caveat uses the warning panel', () => {
    try {
        for (const [locale, title] of [['en', 'Golden'], ['ru', expectedRu.homepageHourglassRiftsAndDragonstest1]]) {
            setLocale(locale);
            const rendered = markup(8);
            assert.match(rendered, new RegExp('gold\\.png(?:\\?v=[a-f0-9]+)?"[^>]*>' + title + '</span>'));
            assert.match(rendered, /class="ui-guide-panel ui-guide-panel-flow ui-guide-panel-inset"><div class="ui-panel-with-icon ui-guide-info-row">[^]*?data-i18n="home\.hourglassGuide\.8\.dragons-develop-much-more-slowly"/);
        }
    } finally {
        setLocale('en');
    }
});

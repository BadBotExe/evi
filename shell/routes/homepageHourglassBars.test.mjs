import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderHomepageDetailMarkup } from './aboutSection.js';
import { hourglassSections } from './homepageHourglass.js';

test('generator comparison fills are block elements with the template proportions', () => {
    const markup = renderHomepageDetailMarkup(hourglassSections[1], []);
    const fills = [...markup.matchAll(/<div class="ui-bar-track"><(\w+) class="ui-bar([^"]*)" style="width:(\d+)%"><\/\1><\/div>/g)];
    assert.deepEqual(fills.map(([, tag, tone, width]) => [tag, tone.trim(), Number(width)]), [
        ['div', '', 1],
        ['div', '', 3],
        ['div', '', 12],
        ['div', 'home-hourglass-output-positive', 100]
    ]);
});

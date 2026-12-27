import assert from 'node:assert/strict';
import { getHomepageGoalPositions, renderAboutSectionMarkup } from './aboutSection.js';

const markup = renderAboutSectionMarkup();

assert.match(markup, /data-i18n="home.dataLicense">Data license<\/span>/);
for (const [, key, text] of markup.matchAll(/data-i18n="([^"]+)"[^>]*>([^<]*)</g)) {
    assert.ok(text.trim(), key);
    assert.notEqual(text, key);
}

assert.equal(
    markup.includes('layout about-view about-mobile-browser'),
    true,
    'about section should keep the desktop layout class and the dedicated mobile about class'
);

assert.equal(
    markup.includes('data-shell-link'),
    true,
    'about section cards should keep shell navigation hooks'
);

assert.equal(
    markup.includes('href="/tools?x=a"'),
    true,
    'about section should link to calculators'
);

assert.equal(
    markup.includes('data-home-detail="smithing"'),
    true,
    'about section should open the Smithing detail'
);

const heights = [120, 80, 100, 90];
assert.deepEqual(getHomepageGoalPositions(heights, 3, 12), {
    cards: [{ column: 0, top: 0 }, { column: 1, top: 0 }, { column: 2, top: 0 }, { column: 0, top: 132 }],
    height: 222
});
assert.deepEqual(getHomepageGoalPositions(heights, 2, 12), {
    cards: [{ column: 0, top: 0 }, { column: 1, top: 0 }, { column: 0, top: 132 }, { column: 1, top: 92 }],
    height: 232
});
assert.deepEqual(getHomepageGoalPositions(heights, 1, 8), {
    cards: [{ column: 0, top: 0 }, { column: 0, top: 128 }, { column: 0, top: 216 }, { column: 0, top: 324 }],
    height: 414
});

console.log('shell/aboutSection.test.mjs passed');

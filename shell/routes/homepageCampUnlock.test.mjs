import { expectedRu } from '../../i18n/fixtures-ru.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setLocale } from '../../i18n/locale.js';
import { renderHomepageDetailMarkup } from './aboutSection.js';
import { homepageDetails } from './homepageContent.js';

test('Camp guide explains the Act 2 unlock after defeating Jötunn in both locales', () => {
    const introductions = [
        ['en', 'Camp unlocks in Act 2 after defeating Jötunn.'],
        ['ru', expectedRu.homepageCampUnlocktest1]
    ];

    try {
        for (const [locale, introduction] of introductions) {
            setLocale(locale);
            const markup = renderHomepageDetailMarkup(homepageDetails.camp, []);
            assert.ok(markup.includes('data-i18n="home.camp.intro">' + introduction), locale);
        }
    } finally {
        setLocale('en');
    }
});

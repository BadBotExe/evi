import { expectedRu } from '../../i18n/fixtures-ru.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setLocale, t } from '../../i18n/locale.js';
import { renderHomepageDetailMarkup } from './aboutSection.js';
import { homepageDetails } from './homepageContent.js';

test('the fishing goal presents four localized trophy paragraphs before its chart', () => {
    const markup = renderHomepageDetailMarkup(homepageDetails['catch-more-fish'], []);
    const section = markup.split('data-i18n="home.fishGoal.trophies"')[1]
        .split('data-i18n="home.fishGoal.location"')[0];
    const keys = [...section.matchAll(/<p data-i18n="(home\.fishGoal\.[^"]+)">[^<]+<\/p>/g)]
        .map(([, key]) => key);
    assert.deepEqual(keys, [
        'home.fishGoal.trophyCopy',
        'home.fishGoal.trophyRecordBonus',
        'home.fishGoal.trophyStarChance',
        'home.fishGoal.trophyAdvice'
    ]);
    const chart = section.indexOf('home-fish-goal-trophy');
    assert.ok(chart > section.indexOf(keys.at(-1)));

    try {
        for (const [locale, phrases] of Object.entries({
            ru: [/95%.*68%.*148%/, expectedRu.homepageFishingGoaltest1, /0%/, expectedRu.homepageFishingGoaltest2],
            en: [/95%.*68%.*148%/, /every new record/, /0%/, /enough Fishing Power/]
        })) {
            setLocale(locale);
            keys.forEach((key, index) => assert.match(t(key), phrases[index]));
        }
    } finally {
        setLocale('en');
    }
});


test('the fishing goal localizes fishing stats and explanations in Russian', () => {
    try {
        setLocale('ru');
        const label = expectedRu.homepageFishingGoaltest3;
        assert.equal(t('home.fishGoal.stat.fishing_offline_gains'), label);
        assert.equal(t('home.fishGoal.afk'), expectedRu.homepageFishingGoaltest4);
        assert.ok(t('home.fishGoal.afkCopy').startsWith(label));
        assert.doesNotMatch(t('home.fishGoal.afkCopy'), /Fishing AFK/i);
        assert.equal(t('home.fishGoal.stat.drop_quantity'), expectedRu.homepageFishingGoaltest5);
        assert.match(t('home.fishGoal.magicFindCopy'), expectedRu.homepageFishingGoaltest6);
        for (const [stat, expected] of Object.entries({
            fishing_power: expectedRu.homepageFishingGoaltest7,
            fishing_speed: expectedRu.homepageFishingGoaltest8,
            fishing_multiloot: expectedRu.homepageFishingGoaltest9,
            fishing_weight: expectedRu.homepageFishingGoaltest10
        })) {
            assert.equal(t('home.fishGoal.stat.' + stat), expected);
        }
        for (const key of ['powerCopy', 'powerWeight', 'powerExample', 'lootCopy', 'trophyAdvice',
            'onlineCopy', 'multiloot', 'weight']) {
            assert.doesNotMatch(t('home.fishGoal.' + key), /Fishing|Fish Weight|Multiloot/i);
        }
    } finally {
        setLocale('en');
    }
});

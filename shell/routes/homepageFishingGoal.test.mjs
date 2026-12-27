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
            ru: [/95%.*68%.*148%/, /с каждым новым рекордом/, /0%/, /достаточную силу рыбалки/],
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
        const label = 'Офлайн-доход рыбалки';
        assert.equal(t('home.fishGoal.stat.fishing_offline_gains'), label);
        assert.equal(t('home.fishGoal.afk'), 'Увеличить офлайн-доход рыбалки');
        assert.ok(t('home.fishGoal.afkCopy').startsWith(label));
        assert.doesNotMatch(t('home.fishGoal.afkCopy'), /Fishing AFK/i);
        assert.equal(t('home.fishGoal.stat.drop_quantity'), 'Кол-во трофеев');
        assert.match(t('home.fishGoal.magicFindCopy'), /Кол-во трофеев/);
        for (const [stat, expected] of Object.entries({
            fishing_power: 'Сила рыбалки',
            fishing_speed: 'Скорость рыбалки',
            fishing_multiloot: 'Мульт. рыбалки',
            fishing_weight: 'Вес рыбы'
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

import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import test from 'node:test';

test('JavaScript keeps Cyrillic text in localization resources', () => {
    const files = globSync('**/*.{js,mjs,cjs}', {
        exclude: ['node_modules/**', 'dist/**', '.git/**', 'i18n/*-ru.js']
    });
    const violations = [];
    for (const file of files) {
        const lines = readFileSync(file, 'utf8').split('\n');
        lines.forEach((line, index) => {
            if (/\p{Script=Cyrillic}/u.test(line)) violations.push(file + ':' + (index + 1));
        });
    }
    assert.deepEqual(violations, []);
});

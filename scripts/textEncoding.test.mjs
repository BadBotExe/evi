import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = fileURLToPath(new URL('../', import.meta.url));
const binaryExtensions = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.woff', '.woff2', '.ttf', '.otf']);
const questionPlaceholders = new Map([
    ['cards/cards.json', ['"name": "' + '?'.repeat(3) + '",']],
    ['cards/app/cardsDataLoader.test.mjs', ["name: '" + '?'.repeat(3) + "',"]],
    ['shell/vendor/mathjax/tex-svg.js', ['void 0===t&&(t="' + '?'.repeat(3) + '")', 'null==n[o]&&(n[o]="' + '?'.repeat(3) + '")']]
]);
const localizationFiles = /^i18n\/(?:game|ui|section)-(?:en|ru)\.js$/;

function findEncodingProblems(path, text) {
    // Published assets are byte-for-byte copies of the source catalogs. Apply
    // the same known placeholder exceptions while checking generated HTML too.
    const sourcePath = path.startsWith('dist/') ? path.slice('dist/'.length) : path;
    const problems = [];
    const patterns = [
        ['invalid UTF-8 or Unicode replacement character', /\uFFFD/g],
        ['unexpected control character', /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g],
        ['UTF-8 decoded as Windows-1251', /(?:[\u0420\u0421][\u0080-\u00BF\u0400-\u040F\u0450-\u045F\u0490\u0491\u2010-\u203A\u20AC\u2116\u2122]){2,}/g],
        ['UTF-8 decoded as Latin-1 or Windows-1252', /(?:[\u00D0\u00D1][\u0080-\u00BF\u0152-\u017E\u2010-\u203A\u20AC\u2122]){2,}/g],
        ['text replaced with question marks', /\?{3,}/g],
        ['question mark inside a Cyrillic word', /\p{Script=Cyrillic}\?+\p{Script=Cyrillic}/gu]
    ];
    for (const [index, original] of text.split(/\r?\n/).entries()) {
        let line = original;
        for (const placeholder of questionPlaceholders.get(sourcePath) ?? []) {
            line = line.replaceAll(placeholder, ' '.repeat(placeholder.length));
        }
        for (const [reason, pattern] of patterns) {
            for (const match of line.matchAll(pattern)) {
                problems.push(`${path}:${index + 1}:${match.index + 1}: ${reason}`);
            }
        }
        if (localizationFiles.test(sourcePath)) {
            const value = line.match(/:\s*(['"])(.*)\1,?\s*$/)?.[2];
            if (value && /\?{2,}|^\?|[\p{L}\p{N}]\?[\p{L}\p{N}]|\s\?(?=\s|\d)/u.test(value)) {
                problems.push(`${path}:${index + 1}: suspicious question mark in localized text`);
            }
        }
    }
    return problems;
}

const excludedDirectories = new Set(['.git', '.idea', 'node_modules', '.wrangler']);

function* repositoryFiles(directory) {
    for (const entry of readdirSync(directory, { withFileTypes: true, encoding: 'utf8' })) {
        const absolute = join(directory, entry.name);
        if (entry.isDirectory() && !excludedDirectories.has(entry.name)) {
            yield* repositoryFiles(absolute);
        } else if (entry.isFile() && !binaryExtensions.has(extname(entry.name).toLowerCase())) {
            yield absolute;
        }
    }
}

test('all repository text files preserve UTF-8 and readable characters', () => {
    const problems = [];
    for (const absolute of repositoryFiles(root)) {
        const path = relative(root, absolute).replaceAll('\\', '/');
        problems.push(...findEncodingProblems(path, readFileSync(absolute, { encoding: 'utf8' })));
    }
    assert.deepEqual(problems, [], problems.join('\n'));
});

test('encoding check catches common forms of corruption and reports the location', () => {
    const russian = '\u041F\u0440\u0438\u0432\u0435\u0442';
    const bytes = Buffer.from(russian, 'utf8');
    const corrupted = [
        bytes.toString('latin1'),
        new TextDecoder('windows-1251').decode(bytes),
        '?'.repeat(russian.length),
        russian.slice(0, 2) + '?' + russian.slice(3),
        '\uFFFD',
        Buffer.from([0xD0, 0xFF]).toString('utf8')
    ];
    for (const value of corrupted) {
        const failures = findEncodingProblems('example.json', `valid\n${value}`);
        assert.ok(failures.length > 0);
        assert.match(failures[0], /^example\.json:2:/);
    }
    for (const value of ['word' + '?' + 's', 'Acts 1' + '?' + '3', '?'.repeat(2)]) {
        assert.ok(findEncodingProblems('i18n/ui-ru.js', `    'key': '${value}',`).length);
    }
    assert.deepEqual(findEncodingProblems('i18n/ui-ru.js', `    'key': '${russian}?',`), []);
    assert.deepEqual(findEncodingProblems('example.js', 'const value = a ?? b;'), []);
    assert.deepEqual(findEncodingProblems('dist/cards/cards.json', '"name": "' + '?'.repeat(3) + '",'), []);
    assert(findEncodingProblems('dist/en/index.html', '<p>' + '?'.repeat(3) + '</p>').length > 0);
});

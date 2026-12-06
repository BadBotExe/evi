import { spawnSync } from 'node:child_process';
import { globSync } from 'node:fs';
import { join } from 'node:path';

const appDirectories = ['bonuses', 'cards', 'smith', 'shell', 'tools', 'items'];
const browserSuffix = '.browser.test.mjs';
const concurrency = { unit: 4, browser: 2 };
// The optimizer asserts a wall-clock budget and needs an idle test runner.
const performanceTest = join('bonuses', 'lib', 'optimizer.v2.test.mjs');

function findTestFiles(suite) {
    const paths = globSync(appDirectories.map(directory => directory + '/**/*.test.mjs'));
    return paths.filter(path => path.endsWith(browserSuffix) === (suite === 'browser')).sort();
}

function runFiles(files, options, workers) {
    const result = spawnSync(process.execPath, [
        '--test', '--test-concurrency=' + workers, ...options, ...files
    ], { stdio: 'inherit' });
    if (result.error) throw result.error;
    return result.status ?? 1;
}

function runSuite(suite, options) {
    const files = findTestFiles(suite);
    if (!files.length) throw new Error('No app test files found for ' + suite);
    if (!files.includes(performanceTest)) return runFiles(files, options, concurrency[suite]);

    return runFiles(files.filter(file => file !== performanceTest), options, concurrency[suite]) ||
        runFiles([performanceTest], options, 1);
}

function main([suite, ...options]) {
    if (!Object.hasOwn(concurrency, suite)) {
        console.error('Choose an app test suite: unit or browser.');
        return 1;
    }

    return runSuite(suite, options);
}

process.exitCode = main(process.argv.slice(2));

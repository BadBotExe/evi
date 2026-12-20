import { spawn } from 'node:child_process';
import { globSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { browserTestEndpoints, launchBrowser } from './browserTestRuntime.js';

const appDirectories = ['bonuses', 'cards', 'smith', 'shell', 'tools', 'items'];
const scriptPatterns = ['scripts/**/*.test.mjs', 'shell/lib/**/*.test.mjs', 'i18n/**/*.test.mjs'];
const browserSuffix = '.browser.test.mjs';
// The optimizer asserts a wall-clock budget and needs an idle test runner.
const performanceTest = join('bonuses', 'lib', 'optimizer.v2.test.mjs');
// The SSG integration test writes the complete publication tree. Keep that disk
// and CPU work separate from browser tests that exercise native input timing.
const ssgBuildTest = join('scripts', 'build-ssg.test.mjs');

function findUnitTests() {
    const paths = globSync(appDirectories.map(directory => directory + '/**/*.test.mjs'));
    return paths.filter(path => !path.endsWith(browserSuffix)).sort();
}

function runFiles(files, options, workers, env = process.env) {
    if (!files.length) throw new Error('No tests found');
    const args = ['--test', '--test-concurrency=' + workers, ...options, ...files];
    return new Promise((resolve, reject) => {
        const child = spawn(process.execPath, args, { stdio: 'inherit', env });
        child.once('error', reject);
        child.once('exit', status => resolve(status ?? 1));
    });
}

async function runBrowserTests(options) {
    const browserCount = availableParallelism() >= 4 ? 2 : 1;
    const attempts = await Promise.allSettled(Array.from({ length: browserCount }, () => launchBrowser()));
    const browsers = attempts.filter(result => result.status === 'fulfilled').map(result => result.value);
    try {
        const failed = attempts.find(result => result.status === 'rejected');
        if (failed) throw failed.reason;
        const env = { ...process.env, [browserTestEndpoints]: browsers.map(browser => browser.endpoint).join(',') };
        return await runFiles([join('scripts', 'browserSuite.mjs')], options, 1, env);
    } finally {
        await Promise.all(browsers.map(browser => browser.close()));
    }
}

async function main([suite, ...options]) {
    if (suite === 'browser') return runBrowserTests(options);
    if (!['unit', 'apps', 'all'].includes(suite)) {
        console.error('Choose a test suite: unit, browser, apps, or all.');
        return 1;
    }
    const unitFiles = findUnitTests();
    const performanceStatus = await runFiles([performanceTest], options, 1);
    const files = unitFiles.filter(file => file !== performanceTest);
    const unitOptions = ['--test-isolation=none', ...options];
    if (suite === 'unit') return (await runFiles(files, unitOptions, 1)) || performanceStatus;

    const buildStatus = suite === 'all' ? await runFiles([ssgBuildTest], options, 1) : 0;
    const allUnitFiles = suite === 'all' ? [...new Set([...files, ...globSync(scriptPatterns)])].filter(path => path !== ssgBuildTest) : files;
    const [unitStatus, browserStatus] = await Promise.all([
        runFiles(allUnitFiles, unitOptions, 1),
        runBrowserTests(options)
    ]);
    return performanceStatus || buildStatus || unitStatus || browserStatus;
}

const started = performance.now();
const args = process.argv.slice(2);
process.exitCode = await main(args);
if (args[0] === 'all' || args[0] === 'apps') {
    console.log(`Test run: ${((performance.now() - started) / 1000).toFixed(1)} s`);
}

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import Fuse from '../vendor/fuse/7.1.0/fuse.min.mjs';
import * as engine from './searchEngine.js';
import { createSearchLoader } from './searchLoader.js';

const manifest = { v: 1, file: 'index.' + 'a'.repeat(64) + '.json' };
const index = {
    v: 1, kinds: ['item'], records: [[0, 'gold', 'Gold', 'Золото', '/items?i=g', null, null, null]]
};
const response = body => ({ ok: true, json: async () => body });
const modules = [engine, { default: Fuse }];

test('loads nothing until requested and shares the same in-flight and resolved search engine', async () => {
    const requests = [];
    let releaseManifest;
    const manifestPending = new Promise(resolve => { releaseManifest = resolve; });
    const load = createSearchLoader({
        fetchImpl(url, options) {
            requests.push([url.pathname, options]);
            return url.pathname.endsWith('/manifest.json') ? manifestPending : response(index);
        },
        loadModules(attempt) {
            requests.push(['modules', attempt]);
            return modules;
        }
    });
    assert.deepEqual(requests, []);
    const first = load();
    assert.equal(load(), first);
    assert.equal(requests.length, 2);
    assert.deepEqual(requests[0][1], { cache: 'no-cache' });
    releaseManifest(response(manifest));
    const search = await first;
    assert.equal(search.search('золото')[0].results[0].name, 'Gold');
    assert.equal(load(), first);
    assert.equal(requests.length, 3);
    assert(requests[2][0].endsWith('/' + manifest.file));
});

test('retries after a payload failure and refreshes the manifest', async () => {
    const requested = [];
    let fail = true;
    const load = createSearchLoader({
        fetchImpl(url) {
            requested.push(url.pathname);
            if (url.pathname.endsWith('/manifest.json')) return response(manifest);
            if (fail) return { ok: false, status: 404 };
            return response(index);
        },
        loadModules: () => modules
    });
    await assert.rejects(load(), /404/);
    fail = false;
    assert.equal((await load()).search('gold')[0].results[0].id, 'gold');
    assert.equal(requested.length, 4);
    assert.equal(requested[0], requested[2]);
    assert.equal(requested[1], requested[3]);
});

test('retries engine module failures with a new import attempt', async () => {
    const attempts = [];
    const load = createSearchLoader({
        fetchImpl: url => response(url.pathname.endsWith('/manifest.json') ? manifest : index),
        loadModules(attempt) {
            attempts.push(attempt);
            if (attempt === 1) return Promise.reject(new Error('Module unavailable'));
            return modules;
        }
    });
    await assert.rejects(load(), /Module unavailable/);
    await load();
    assert.deepEqual(attempts, [1, 2]);
});

test('rejects invalid manifest paths and unsupported payload versions', async () => {
    const unsafe = createSearchLoader({
        fetchImpl(url) {
            assert(url.pathname.endsWith('/manifest.json'));
            return response({ v: 1, file: '../other.json' });
        },
        loadModules: () => modules
    });
    await assert.rejects(unsafe(), /unsupported search index manifest/i);
    const incompatible = createSearchLoader({
        fetchImpl: url => response(url.pathname.endsWith('/manifest.json') ? manifest : { ...index, v: 2 }),
        loadModules: () => modules
    });
    await assert.rejects(incompatible(), /unsupported search index schema/i);
});

test('default imports load the pinned Fuse module and the actual generated dataset', async () => {
    const load = createSearchLoader({ fetchImpl: url => response(JSON.parse(readFileSync(url, 'utf8'))) });
    const search = await load();
    assert.equal(search.search('coper sword')[0].results[0].id, 'copper_sword');
});

import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { createSearchLoader } from '../shell/search/searchLoader.js';

const fetchFile = url => ({ ok: true, json: () => JSON.parse(readFileSync(url, 'utf8')) });
const manifestUrl = new URL('../generated/search/manifest.json', import.meta.url);
const { file } = fetchFile(manifestUrl).json();
const { records } = fetchFile(new URL(file, manifestUrl)).json();
const queries = [
    'copper sword', 'медный меч', 'copp', 'opper', 'coper sword', 'coper меч',
    'чорной пятницы', 'atk', 'оз', 'boar', 'кабан', 'ледяной кабан',
    'оловянная жил', 'animated armor', 'act 1 zone 1', ''
];

function elapsed(run) {
    const start = performance.now();
    run();
    return performance.now() - start;
}

function percentile(samples, fraction) {
    return samples[Math.ceil(samples.length * fraction) - 1].toFixed(2) + ' ms';
}

const load = createSearchLoader({ fetchImpl: fetchFile });
const start = performance.now();
const engine = await load();
const initialization = performance.now() - start;
const firstQuery = elapsed(() => engine.search(queries[0]));
const samples = [];
for (let sample = 0; sample < 30; sample++) {
    for (const query of queries) samples.push(elapsed(() => engine.search(query)));
}
samples.sort((left, right) => left - right);

console.log(records.length + ' records, Node ' + process.version + ', ' + samples.length + ' queries');
console.log('Initialization (local file reads, imports, and index construction): ' + initialization.toFixed(2) + ' ms');
console.log('First query: ' + firstQuery.toFixed(2) + ' ms');
console.log('Repeated queries: p50 ' + percentile(samples, 0.5) + ', p95 ' + percentile(samples, 0.95));

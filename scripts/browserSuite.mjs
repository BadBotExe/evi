import { globSync, statSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { resolve } from 'node:path';
import { describe } from 'node:test';
import { pathToFileURL } from 'node:url';

const files = globSync('**/*.browser.test.mjs', { exclude: ['node_modules', '.git'] });
if (!files.length) throw new Error('No browser tests found');

// Register the larger files first to keep navigation-heavy scenarios off the tail of the run.
const sorted = files.map(file => ({ file, size: statSync(file).size })).sort((a, b) => b.size - a.size);

describe('Browser scenarios', { concurrency: Math.min(4, availableParallelism()) }, async () => {
    for (const { file } of sorted) await import(pathToFileURL(resolve(file)).href);
});

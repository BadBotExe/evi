import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { localBrowserNetworkArgs } from './browserTestAssets.js';
import { browserExecutable } from './browserTestBinary.js';

export const browserTestEndpoints = 'EVI_TEST_BROWSER_ENDPOINTS';
let nextBrowser = 0;

export async function until(probe, description, retries = 120) {
    for (let attempt = 0; attempt < retries; attempt++) {
        const value = await probe();
        if (value) return value;
        await delay(50);
    }
    throw new Error('Timed out waiting for ' + description);
}

export function encodeProtocol(value) {
    if (typeof value === 'string') {
        return '"' + value.replace(/[\u0000-\u001f"\\]/g, character =>
            '\\u' + character.charCodeAt(0).toString(16).padStart(4, '0')) + '"';
    }
    if (Array.isArray(value)) return '[' + value.map(encodeProtocol).join(',') + ']';
    if (value && typeof value === 'object') {
        return '{' + Object.entries(value).map(([key, data]) => encodeProtocol(key) + ':' + encodeProtocol(data)).join(',') + '}';
    }
    return String(value);
}

async function connect(endpoint) {
    const socket = new WebSocket(endpoint);
    await new Promise((resolve, reject) => {
        socket.addEventListener('open', resolve, { once: true });
        socket.addEventListener('error', () => reject(new Error('Cannot connect to test browser')), { once: true });
    });
    const pending = new Map();
    const diagnostics = [];
    let nextId = 0;
    socket.addEventListener('message', event => {
        const message = JSON.parse(event.data);
        if (message.method === 'Runtime.exceptionThrown') {
            const { exception, text } = message.params.exceptionDetails;
            diagnostics.push(exception?.description ?? text);
        }
        if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
            diagnostics.push(message.params.entry.text + ' ' + (message.params.entry.url ?? ''));
        }
        const request = pending.get(message.id);
        if (request) {
            pending.delete(message.id);
            if (message.error) request.reject(new Error(message.error.message));
            else request.resolve(message.result);
        }
    });
    socket.addEventListener('close', () => {
        for (const request of pending.values()) request.reject(new Error('Browser connection closed'));
        pending.clear();
    });
    const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
        const id = ++nextId;
        socket.send(encodeProtocol(sessionId ? { id, method, params, sessionId } : { id, method, params }));
        pending.set(id, { resolve, reject });
    });
    return { send, diagnostics, close: () => socket.close() };
}

export async function launchBrowser() {
    const executable = await browserExecutable();
    assert.ok(executable, 'Install Edge or Chromium, or set EVI_BROWSER to a Chromium executable');
    const profile = await mkdtemp(join(tmpdir(), 'evi-test-browser-'));
    const child = spawn(executable, [
        '--headless=new', '--no-sandbox', '--no-first-run', '--no-default-browser-check',
        '--disable-background-networking', '--disable-component-update', '--disable-extensions',
        '--disable-background-timer-throttling',
        '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
        ...localBrowserNetworkArgs, '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'
    ], { stdio: 'ignore', windowsHide: true });
    let launchError;
    const exited = new Promise(resolve => {
        child.once('exit', resolve);
        child.once('error', error => { launchError = error; resolve(); });
    });
    async function close() {
        if (child.exitCode === null && !launchError) child.kill();
        await exited;
        await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    }
    try {
        const endpoint = await until(async () => {
            if (launchError) throw launchError;
            if (child.exitCode !== null) throw new Error('Test browser exited during startup');
            try {
                const [port, path] = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).trim().split(/\r?\n/);
                return port && path ? 'ws://127.0.0.1:' + port + path : null;
            } catch (error) {
                if (error.code !== 'ENOENT' && error.code !== 'EBUSY') throw error;
                return null;
            }
        }, 'DevTools port');
        return { endpoint, close };
    } catch (error) {
        await close();
        throw error;
    }
}

export async function startBrowser(t) {
    const endpoints = process.env[browserTestEndpoints]?.split(',');
    const inheritedEndpoint = endpoints?.[nextBrowser++ % endpoints.length];
    const browser = inheritedEndpoint ? null : await launchBrowser();
    let connection;
    let contextId;
    t.after(async () => {
        try {
            if (contextId) await connection.send('Target.disposeBrowserContext', { browserContextId: contextId });
        } finally {
            connection?.close();
            await browser?.close();
        }
    });
    connection = await connect(inheritedEndpoint ?? browser.endpoint);
    ({ browserContextId: contextId } = await connection.send('Target.createBrowserContext', { disposeOnDetach: true }));
    const { targetId } = await connection.send('Target.createTarget', { url: 'about:blank', browserContextId: contextId });
    const { sessionId } = await connection.send('Target.attachToTarget', { targetId, flatten: true });
    return Object.assign((method, params) => connection.send(method, params, sessionId), { diagnostics: connection.diagnostics });
}

export async function evaluate(send, expression) {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result.value;
}

export async function runBrowserHarness(t, url, width, height) {
    const send = await startBrowser(t);
    await send('Runtime.enable');
    await send('Log.enable');
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url });
    const result = await until(async () => {
        const outcome = await evaluate(send, 'document.body?.dataset.result');
        return outcome && outcome !== 'pending' ? outcome : null;
    }, 'browser harness result', 400);
    assert.equal(result, 'passed', [result, ...send.diagnostics].join('\n'));
}

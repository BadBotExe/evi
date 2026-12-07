import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const cacheDir = join(homedir(), '.cache', 'evi-browser-tests');
const buildId = '158.0.8127.107';
const browser = 'chrome-headless-shell';

async function headlessShellPath() {
    const { computeExecutablePath, detectBrowserPlatform } = await import('@puppeteer/browsers');
    const platform = detectBrowserPlatform();
    return platform ? computeExecutablePath({ browser, buildId, cacheDir, platform }) : null;
}

export async function browserExecutable() {
    const windows = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA]
        .filter(Boolean).flatMap(dir => [
            join(dir, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
            join(dir, 'Google', 'Chrome', 'Application', 'chrome.exe')
        ]);
    const headlessShell = await headlessShellPath();
    return [process.env.EVI_BROWSER, headlessShell, ...windows, '/usr/bin/chromium', '/usr/bin/chromium-browser',
        '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
        .filter(Boolean).find(file => existsSync(file));
}

async function installTestBrowser() {
    if (process.env.NODE_ENV === 'production' || process.env.EVI_BROWSER) return;
    const executable = await headlessShellPath();
    if (!executable || existsSync(executable)) return;
    const { install } = await import('@puppeteer/browsers');
    await install({ browser, buildId, cacheDir });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    await installTestBrowser();
}

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repository = new URL('../../', import.meta.url);
export const publicationRoot = new URL('dist/', repository);

export function readPublishedJson(url) {
  const relativePath = path.relative(fileURLToPath(repository), fileURLToPath(url));
  return JSON.parse(fs.readFileSync(path.join(fileURLToPath(publicationRoot), relativePath), 'utf8'));
}

function toPosix(value) {
  return String(value).split(path.sep).join('/');
}

export function loadBuildConfig(repoRoot = process.cwd()) {
  const configPath = process.env.EVI_BUILD_CONFIG || path.join(repoRoot, 'scripts', 'build-config.json');
  const content = fs.readFileSync(configPath, 'utf8');
  return JSON.parse(content);
}

export function loadCacheStampBuildConfig(repoRoot = process.cwd()) {
  const config = loadBuildConfig(repoRoot);
  const cacheStamp = config?.cacheStamp ?? {};

  return {
    repoRoot,
    managedRoots: (cacheStamp.roots ?? []).map(relativePath => path.join(repoRoot, relativePath)),
    managedFiles: (cacheStamp.files ?? []).map(relativePath => path.join(repoRoot, relativePath)),
    excludedFiles: new Set((cacheStamp.excludeFiles ?? []).map(relativePath => toPosix(relativePath))),
    excludedSuffixes: [...(cacheStamp.excludeSuffixes ?? [])],
  };
}

export function loadImageAtlasBuildConfig(repoRoot = process.cwd()) {
  const config = loadBuildConfig(repoRoot);
  const imageAtlases = config?.imageAtlases ?? {};
  const manifestPath = path.join(repoRoot, imageAtlases.manifestPath ?? '');

  return {
    repoRoot,
    manifestPath,
    manifestDir: path.dirname(manifestPath),
    targets: (imageAtlases.targets ?? []).map(target => ({
      id: target.id,
      imagesDir: path.join(repoRoot, target.imagesDir),
    })),
  };
}

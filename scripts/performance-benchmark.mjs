import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

const distDirectory = path.resolve(process.argv[2] || 'dist');

async function collectFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...await collectFiles(entryPath));
    } else {
      files.push(entryPath);
    }
  }

  return files;
}

function formatBytes(bytes) {
  return `${bytes} bytes (${(bytes / 1024).toFixed(2)} KiB)`;
}

async function measure(files) {
  const uniqueFiles = [...new Set(files)];
  const sizes = await Promise.all(uniqueFiles.map(async (file) => {
    const content = await readFile(file);
    return {
      file: path.relative(distDirectory, file),
      bytes: content.length,
      gzipBytes: gzipSync(content, { level: 9 }).length,
    };
  }));

  return {
    bytes: sizes.reduce((total, item) => total + item.bytes, 0),
    gzipBytes: sizes.reduce((total, item) => total + item.gzipBytes, 0),
    files: sizes.sort((a, b) => b.bytes - a.bytes),
  };
}

function resolveAsset(dist, reference) {
  const pathname = new URL(reference, 'https://performance.invalid').pathname;
  const assetsMarker = '/assets/';
  const assetsIndex = pathname.indexOf(assetsMarker);
  if (assetsIndex === -1) return null;
  return path.join(dist, pathname.slice(assetsIndex + 1));
}

const allFiles = await collectFiles(distDirectory);
const htmlPath = path.join(distDirectory, 'index.html');
const html = await readFile(htmlPath, 'utf8');
const entryReferences = [
  ...html.matchAll(/<script[^>]+src=["']([^"']+)["']/g),
  ...html.matchAll(/<link[^>]+href=["']([^"']+\.css)["']/g),
].map((match) => resolveAsset(distDirectory, match[1])).filter(Boolean);

const javascriptFiles = allFiles.filter((file) => file.endsWith('.js'));
const entryJavaScript = entryReferences.filter((file) => file.endsWith('.js'));
const entryStylesheets = entryReferences.filter((file) => file.endsWith('.css'));
const allJavaScript = await measure(javascriptFiles);
const entryJavaScriptMeasure = await measure(entryJavaScript);
const entryStylesheetMeasure = await measure(entryStylesheets);
const indexMeasure = await measure([htmlPath]);

console.log(JSON.stringify({
  dist: distDirectory,
  index: {
    bytes: indexMeasure.bytes,
    gzipBytes: indexMeasure.gzipBytes,
  },
  initial: {
    javascript: {
      bytes: entryJavaScriptMeasure.bytes,
      gzipBytes: entryJavaScriptMeasure.gzipBytes,
      files: entryJavaScriptMeasure.files,
    },
    stylesheet: {
      bytes: entryStylesheetMeasure.bytes,
      gzipBytes: entryStylesheetMeasure.gzipBytes,
      files: entryStylesheetMeasure.files,
    },
  },
  allJavaScript: {
    bytes: allJavaScript.bytes,
    gzipBytes: allJavaScript.gzipBytes,
    files: allJavaScript.files,
  },
  dynamicJavaScript: {
    bytes: allJavaScript.bytes - entryJavaScriptMeasure.bytes,
    gzipBytes: allJavaScript.gzipBytes - entryJavaScriptMeasure.gzipBytes,
  },
  largestJavaScript: allJavaScript.files.slice(0, 5).map((item) => ({
    file: item.file,
    bytes: formatBytes(item.bytes),
    gzipBytes: formatBytes(item.gzipBytes),
  })),
}, null, 2));

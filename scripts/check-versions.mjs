import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const json = (path) => JSON.parse(read(path));
const tomlPackage = (text) => {
  const section = text.match(/^\[package\]\s*\n([\s\S]*?)(?=^\[|(?![\s\S]))/m)?.[1] ?? '';
  return {
    name: section.match(/^name\s*=\s*"([^"]+)"/m)?.[1],
    version: section.match(/^version\s*=\s*"([^"]+)"/m)?.[1],
  };
};

const cargo = tomlPackage(read('src-tauri/Cargo.toml'));
const lockBlock = read('src-tauri/Cargo.lock')
  .split(/^\[\[package\]\]\s*$/m)
  .find((block) => new RegExp(`^name\\s*=\\s*"${cargo.name}"`, 'm').test(block));
const packageLock = json('package-lock.json');

const found = {
  'src-tauri/tauri.conf.json': json('src-tauri/tauri.conf.json').version,
  'src-tauri/Cargo.toml': cargo.version,
  'package.json': json('package.json').version,
  'src-tauri/Cargo.lock': lockBlock?.match(/^version\s*=\s*"([^"]+)"/m)?.[1],
  'package-lock.json (root)': packageLock.version,
  'package-lock.json (packages[""])': packageLock.packages?.['']?.version,
};

const expected = process.argv[2];
if (expected) found['expected (argument)'] = expected;

const values = new Set(Object.values(found));
if (values.size === 1 && !values.has(undefined)) {
  console.log(`OK: all versions are ${[...values][0]}`);
} else {
  for (const [file, version] of Object.entries(found)) console.error(`${file}: ${version ?? '(not found)'}`);
  console.error('Version mismatch');
  process.exit(1);
}

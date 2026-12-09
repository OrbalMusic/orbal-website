import { readFile, writeFile } from 'node:fs/promises';

const defaults = JSON.parse(await readFile(new URL('../dist/settings.json', import.meta.url), 'utf8'));
if (defaults.version !== 1 || !defaults.effects || !defaults.scroll || !defaults.finish) {
  throw new Error('Use a v1 Landing Motion export for dist/settings.json.');
}
await writeFile(new URL('../dist/settings-defaults.js', import.meta.url), 'export default ' + JSON.stringify(defaults, null, 2) + ';\n');

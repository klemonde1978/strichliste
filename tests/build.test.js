import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildArtifact } from '../tools/build-artifact.mjs';

test('Artifact-Build: eine Seite ohne import/export, mit allen Modulen und Schriften', async () => {
  const out = mkdtempSync(join(tmpdir(), 'strichliste-'));
  await buildArtifact(out);
  const page = readFileSync(join(out, 'index.html'), 'utf8');
  assert.match(page, /<title>Strichliste<\/title>/);
  assert.match(page, /claude:viewport-fit-sides/);
  assert.doesNotMatch(page, /^\s*import\s/m);
  assert.doesNotMatch(page, /^\s*export\s/m);
  assert.doesNotMatch(page, /src="src\//);
  for (const m of ['src/drinks.js', 'src/store.js', 'src/ui/settings.js', 'src/app.js']) assert.ok(page.includes(`__m['${m}']`), m);
  assert.ok(existsSync(join(out, 'fonts/inter-latin.woff2')));
});

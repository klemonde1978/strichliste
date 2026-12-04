// Verpackt die App in eine einzelne Seite (für den Claude-Artifact-Testlink).
// Aufruf: node tools/build-artifact.mjs [Zielordner]   (Standard: dist/artifact)
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
// Reihenfolge: jedes Modul nach seinen Abhängigkeiten.
const MODULES = ['src/drinks.js', 'src/stats.js', 'src/store.js', 'src/ui/dom.js', 'src/ui/icons.js', 'src/ui/actions.js',
  'src/ui/styles.js', 'src/ui/picker.js', 'src/ui/today.js', 'src/ui/history.js', 'src/ui/year.js', 'src/ui/settings.js', 'src/app.js'];

function transform(path, code) {
  const names = [];
  const resolve = (spec) => posix.normalize(posix.join(posix.dirname(path), spec));
  code = code
    .replace(/^import \* as (\w+) from '([^']+)';$/gm, (_, n, s) => `const ${n} = __m['${resolve(s)}'];`)
    .replace(/^import \{([^}]+)\} from '([^']+)';$/gm, (_, list, s) => `const {${list.replace(/ as /g, ': ')}} = __m['${resolve(s)}'];`)
    .replace(/^export (async function|function|const|let|class) ([\w$]+)/gm, (_, kind, n) => { names.push(n); return `${kind} ${n}`; })
    .replace(/^export \{([^}]+)\};$/gm, (_, list) => { names.push(...list.split(',').map((x) => x.trim())); return ''; });
  if (/^\s*(import|export)\s/m.test(code)) throw new Error(`Nicht umgewandelt in ${path}`);
  return `__m['${path}'] = (() => {\n${code}\nreturn { ${names.join(', ')} };\n})();`;
}

export async function buildArtifact(out = join(ROOT, 'dist/artifact')) {
  const read = (p) => readFileSync(join(ROOT, p), 'utf8');
  const index = read('index.html');
  const body = index.slice(index.indexOf('<body>') + 6, index.indexOf('</body>')).trim();
  const bundle = `window.STRICHLISTE_EMBEDDED = true;\nconst __m = {};\n${MODULES.map((m) => transform(m, read(m))).join('\n')}`;
  const page = `<title>Strichliste</title>
<meta name="claude:viewport-fit-sides" content="cover">
<style>
${read('styles.css')}
</style>
${body}
<script type="module">
${bundle.replace(/<\/script/gi, '<\\/script')}
</script>
`;
  mkdirSync(join(out, 'fonts'), { recursive: true });
  writeFileSync(join(out, 'index.html'), page);
  for (const f of ['inter-latin.woff2', 'spacegrotesk-latin.woff2']) copyFileSync(join(ROOT, 'fonts', f), join(out, 'fonts', f));
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  console.log('gebaut:', await buildArtifact(process.argv[2]));
}

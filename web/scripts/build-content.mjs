// Extracts the static body markup AND the page logic from the original
// design-canvas (.dc.html) exports, rewrites asset/page paths for Next.js, and
// pulls the team photo out of the image-slot state file.
//
// Each .dc.html holds a `<script data-dc-script>class Component extends DCLogic{…}</script>`
// block that wires up all interactivity using plain DOM APIs. Rather than
// hand-porting it, we extract it verbatim into an ES module (in public/scripts/)
// that exports `createComponent()`; the client-side <DCRuntime> imports that
// module at runtime and drives the componentDidMount/componentWillUnmount
// lifecycle. The shared dashboard engine (dash-anim.js) is copied to public/ so
// the scripts' `import('/dash-anim.js')` resolves natively in the browser.
//
// Run from the web/ directory: `node scripts/build-content.mjs`
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, '..');
const srcRoot = path.resolve(webRoot, '..'); // the original "Astrello - V1" dir
const contentDir = path.join(webRoot, 'app', '_content');
const publicDir = path.join(webRoot, 'public');
const scriptsDir = path.join(publicDir, 'scripts');

fs.mkdirSync(contentDir, { recursive: true });
fs.mkdirSync(path.join(publicDir, 'assets'), { recursive: true });
fs.mkdirSync(scriptsDir, { recursive: true });

// --- 1. Copy assets into public/ ---
function copyDir(from, to) {
  if (!fs.existsSync(from)) return;
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const s = path.join(from, entry.name);
    const d = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}
copyDir(path.join(srcRoot, 'assets'), path.join(publicDir, 'assets'));

// Shared dashboard animation engine, imported at runtime by the page scripts.
fs.copyFileSync(path.join(srcRoot, 'dash-anim.js'), path.join(publicDir, 'dash-anim.js'));

// --- 2. Extract the team photo (base64 webp) from the image-slot state ---
try {
  const state = JSON.parse(fs.readFileSync(path.join(srcRoot, '.image-slots.state.json'), 'utf8'));
  const entry = state['team-photo'] || state['ast-team-photo'];
  if (entry && typeof entry.u === 'string' && entry.u.startsWith('data:')) {
    const b64 = entry.u.split(',')[1];
    fs.writeFileSync(path.join(publicDir, 'assets', 'team-photo.webp'), Buffer.from(b64, 'base64'));
    console.log('Wrote team-photo.webp');
  }
} catch (e) {
  console.warn('Could not extract team photo:', e.message);
}

// --- helpers ---
function readSrc(file) {
  return fs.readFileSync(path.join(srcRoot, file), 'utf8');
}

function getStyleBlock(html) {
  const m = html.match(/<style>([\s\S]*?)<\/style>/);
  return m ? m[1] : '';
}

// Rewrite relative asset paths (`assets/…`) to absolute (`/assets/…`) and
// cross-page links (`*.dc.html`) to the Next.js routes. Shared by the markup
// fragment and the extracted script so logo/href strings resolve either place.
function rewriteLinks(s) {
  return s
    .replace(/(["'(])assets\//g, '$1/assets/')
    .replace(/href="About\.dc\.html(#[^"]*)?"/g, (_, hash) => `href="/about${hash || ''}"`)
    .replace(/href="Product\.dc\.html(#[^"]*)?"/g, (_, hash) => `href="/product${hash || ''}"`)
    .replace(/href="Astrello\.dc\.html(#[^"]*)?"/g, (_, hash) => `href="/${hash ? hash : ''}"`);
}

// --- 3a. Extract + rewrite the body fragment of each page ---
function extractFragment(file, { inlineStyle = false } = {}) {
  const html = readSrc(file);
  const start = html.indexOf('</helmet>');
  const end = html.indexOf('</x-dc>');
  let frag = html.slice(start + '</helmet>'.length, end).trim();

  // Scope the page's own stylesheet to that route by inlining it ahead of the
  // markup (later DOM source order lets it override the global stylesheet).
  if (inlineStyle) {
    frag = `<style>\n${getStyleBlock(html)}\n</style>\n` + frag;
  }

  // Replace the team-photo image-slot import with a real <img>.
  frag = frag.replace(
    /<x-import[^>]*id="(?:team-photo|ast-team-photo)"[^>]*>(?:<\/x-import>)?/g,
    '<img src="/assets/team-photo.webp" alt="The Astrello care team" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;">'
  );

  return rewriteLinks(frag);
}

// --- 3b. Extract the page logic script into a runnable ES module ---
function extractScript(file) {
  const html = readSrc(file);
  const m = html.match(/<script[^>]*data-dc-script[^>]*>([\s\S]*?)<\/script>/);
  if (!m) throw new Error(`No data-dc-script block found in ${file}`);
  let body = m[1].trim();

  // The design canvas resolves `./dash-anim.js` relative to the project; in the
  // browser it lives at the site root.
  body = body.replace(/import\((['"])\.\/dash-anim\.js\1\)/g, "import('/dash-anim.js')");
  body = rewriteLinks(body);

  return (
    `// AUTO-GENERATED from ${file} by scripts/build-content.mjs — do not edit.\n` +
    `// Faithful copy of the design-canvas page logic, run client-side by <DCRuntime>.\n` +
    `export function createComponent() {\n` +
    `  class DCLogic {}\n\n` +
    body
      .split('\n')
      .map((l) => (l ? '  ' + l : l))
      .join('\n') +
    `\n\n  return new Component();\n}\n`
  );
}

const PAGES = [
  { name: 'home', file: 'Astrello.dc.html', inlineStyle: false },
  { name: 'about', file: 'About.dc.html', inlineStyle: true },
  { name: 'product', file: 'Product.dc.html', inlineStyle: true },
];

for (const p of PAGES) {
  fs.writeFileSync(path.join(contentDir, `${p.name}.html`), extractFragment(p.file, { inlineStyle: p.inlineStyle }));
  fs.writeFileSync(path.join(scriptsDir, `${p.name}.js`), extractScript(p.file));
}
console.log('Wrote fragments and scripts for:', PAGES.map((p) => p.name).join(', '));

// Home's stylesheet is the canonical/global one (superset of shared rules).
fs.writeFileSync(path.join(webRoot, 'app', 'design.css'), getStyleBlock(readSrc('Astrello.dc.html')).trim() + '\n');
console.log('Wrote design.css');

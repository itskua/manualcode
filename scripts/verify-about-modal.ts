import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert';
import { spawn } from 'node:child_process';
import { JSDOM } from 'jsdom';

const root = process.cwd();

console.log('=== Step 1: Verifying AboutModal component code & invariants ===');

const aboutModalPath = path.join(root, 'src/lib/layout/AboutModal.svelte');
assert(fs.existsSync(aboutModalPath), 'AboutModal.svelte must exist');
const aboutModalSrc = fs.readFileSync(aboutModalPath, 'utf-8');

// Invariant 1: Accessibility attributes
assert(aboutModalSrc.includes('role="dialog"'), 'Must have role="dialog"');
assert(aboutModalSrc.includes('aria-modal="true"'), 'Must have aria-modal="true"');
assert(aboutModalSrc.includes('aria-labelledby="about-modal-title"'), 'Must have aria-labelledby');

// Invariant 2: Escape key & backdrop click handling
assert(aboutModalSrc.includes("e.key === 'Escape'"), 'Must handle Escape key');
assert(aboutModalSrc.includes('handleClose()'), 'Must have close handler');

// Invariant 3: Explanation of what is ManualCode
assert(aboutModalSrc.includes('local-first'), 'Must explain local-first architecture');
assert(aboutModalSrc.includes('IndexedDB'), 'Must explain IndexedDB local persistence');
assert(aboutModalSrc.includes('Private'), 'Must emphasize privacy');

// Invariant 4: Supported languages & preprocessors
assert(aboutModalSrc.includes('HTML5'), 'Must mention HTML5');
assert(aboutModalSrc.includes('Pug'), 'Must mention Pug');
assert(aboutModalSrc.includes('SCSS'), 'Must mention SCSS');
assert(aboutModalSrc.includes('Less'), 'Must mention Less');
assert(aboutModalSrc.includes('TypeScript'), 'Must mention TypeScript');
assert(aboutModalSrc.includes('JSX') && aboutModalSrc.includes('TSX'), 'Must mention JSX/TSX');
assert(aboutModalSrc.includes('Sucrase'), 'Must mention Sucrase');
assert(aboutModalSrc.includes('Markdown') && aboutModalSrc.includes('KaTeX'), 'Must mention Markdown & KaTeX');

// Invariant 5: Persistence toggle
assert(aboutModalSrc.includes('mc-about-seen'), 'Must check and save mc-about-seen preference');

console.log('✓ AboutModal.svelte code invariants passed.');

console.log('\n=== Step 2: Verifying HeaderBar & Page Integration ===');

const headerBarSrc = fs.readFileSync(path.join(root, 'src/lib/layout/HeaderBar.svelte'), 'utf-8');
assert(headerBarSrc.includes('onabout?: () => void'), 'HeaderBar must declare onabout prop');
assert(headerBarSrc.includes('title="About ManualCode'), 'HeaderBar must have about button');

const pageSrc = fs.readFileSync(path.join(root, 'src/routes/+page.svelte'), 'utf-8');
assert(pageSrc.includes("import AboutModal from '$lib/layout/AboutModal.svelte'"), 'Page must import AboutModal');
assert(pageSrc.includes('let aboutOpen = $state('), 'Page must have aboutOpen state');
assert(pageSrc.includes('localStorage.getItem(\'mc-about-seen\') !== \'true\''), 'Page must auto-open on first visit');
const commandsSrc = fs.readFileSync(path.join(root, 'src/lib/workbench/commands.ts'), 'utf-8');
assert(commandsSrc.includes("id: 'about'"), 'Workbench commands must register about command in CommandPalette');
assert(pageSrc.includes('<AboutModal open={aboutOpen}'), 'Page must render AboutModal component');

console.log('✓ HeaderBar and +page.svelte integration verified.');

console.log('\n=== Step 3: Verifying live server and SSR output ===');
async function testLiveServer() {
  const testPort = 4135;
  const server = spawn('node', ['./build/index.js'], {
    cwd: root,
    env: { ...process.env, PORT: String(testPort) },
    stdio: 'pipe',
  });

  let started = false;
  server.stdout?.on('data', (d) => {
    if (d.toString().includes('Listening on')) started = true;
  });

  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 200));
    if (started) break;
  }

  try {
    const res = await fetch(`http://localhost:${testPort}/`);
    assert.strictEqual(res.status, 200, 'Server must return 200 OK');
    const html = await res.text();
    const dom = new JSDOM(html);
    const doc = dom.window.document;

    // SSR renders opening workbench splash state before client-side IndexedDB hydration
    assert(html.includes('MANUAL') && html.includes('CODE'), 'SSR must render ManualCode branding');
    assert(html.includes('Opening workbench'), 'SSR renders client-hydration loading state');

    console.log('✓ Live server 200 OK and SSR initial hydration shell verified.');
  } finally {
    server.kill();
  }
}

testLiveServer()
  .then(() => {
    console.log('\n=== ALL ABOUT MODAL VERIFICATIONS PASSED SUCCESSFULLY ===\n');
  })
  .catch((err) => {
    console.error('Verification failed:', err);
    process.exit(1);
  });

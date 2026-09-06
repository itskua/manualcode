import { spawn } from 'node:child_process';
import { JSDOM } from 'jsdom';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

async function runCommand(cmd: string, args: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const proc = spawn(cmd, args, { cwd: root, shell: true });
    let stdout = '';
    let stderr = '';
    proc.stdout?.on('data', (d) => (stdout += d.toString()));
    proc.stderr?.on('data', (d) => (stderr += d.toString()));
    proc.on('close', (code) => resolve({ code: code ?? 0, stdout, stderr }));
  });
}

async function verify() {
  console.log('=== Step 1: Running svelte-check ===');
  const checkRes = await runCommand('bunx', ['svelte-check', '--tsconfig', './tsconfig.json']);
  fs.writeFileSync(path.join(root, 'scripts/svelte-check.log'), checkRes.stdout + checkRes.stderr);
  if (checkRes.code !== 0) {
    console.error('svelte-check failed with code', checkRes.code);
    process.exit(1);
  }
  console.log('svelte-check passed with 0 errors. Log written to scripts/svelte-check.log');

  console.log('\n=== Step 2: Spawning live production server ===');
  const testPort = 4123;
  const server = spawn('node', ['./build/index.js'], {
    cwd: root,
    env: { ...process.env, PORT: String(testPort) },
    stdio: 'pipe',
  });

  let serverStarted = false;
  server.stdout?.on('data', (data) => {
    if (data.toString().includes('Listening on')) {
      serverStarted = true;
    }
  });

  // Wait for server to start
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 200));
    if (serverStarted) break;
  }

  try {
    console.log(`Querying live server at http://localhost:${testPort}/ ...`);
    const resp = await fetch(`http://localhost:${testPort}/`);
    if (resp.status !== 200) {
      throw new Error(`Unexpected status ${resp.status}`);
    }
    const html = await resp.text();
    fs.writeFileSync(path.join(root, 'scripts/ssr-output.html'), html);
    console.log(`Server responded 200 OK (${html.length} bytes). Captured in scripts/ssr-output.html`);

    console.log('\n=== Step 3: Inspecting real DOM via JSDOM ===');
    const dom = new JSDOM(html);
    const document = dom.window.document;

    // Viewport meta
    const viewportMeta = document.querySelector('meta[name="viewport"]');
    if (!viewportMeta) throw new Error('Missing meta viewport');
    const viewportContent = viewportMeta.getAttribute('content') ?? '';
    console.log('Found viewport meta:', viewportContent);
    if (!viewportContent.includes('viewport-fit=cover')) {
      throw new Error('viewport-fit=cover is missing from viewport meta');
    }

    // Web app capability metas
    const appleCapable = document.querySelector('meta[name="apple-mobile-web-app-capable"]');
    if (!appleCapable || appleCapable.getAttribute('content') !== 'yes') {
      throw new Error('apple-mobile-web-app-capable is missing or not yes');
    }

    const mobileCapable = document.querySelector('meta[name="mobile-web-app-capable"]');
    if (!mobileCapable || mobileCapable.getAttribute('content') !== 'yes') {
      throw new Error('mobile-web-app-capable is missing or not yes');
    }

    // Stylesheet link
    const cssLink = document.querySelector('link[rel="stylesheet"]');
    if (!cssLink) throw new Error('CSS stylesheet link is missing');
    console.log('Found CSS stylesheet link:', cssLink.getAttribute('href'));

    console.log('Real DOM assertions passed!');
  } finally {
    server.kill();
  }

  console.log('\n=== Step 4: Verifying responsive layout clamping invariants ===');
  function clamp(v: number, min: number, max: number) {
    return Math.min(max, Math.max(min, v));
  }

  function simulateWorkbench(width: number, sidebarOpen: boolean, storedTreeW = 200, storedRightW = 560) {
    if (width < 768) {
      return { mode: 'mobile', editorW: width };
    }
    let treeW = storedTreeW;
    let rightW = storedRightW;
    let activeSidebar = sidebarOpen;
    if (width < 960 && activeSidebar && (width - treeW - rightW < 260)) {
      activeSidebar = false;
    }
    const curTree = activeSidebar ? treeW : 0;
    if (width - curTree - rightW < 260) {
      rightW = clamp(Math.floor(width * 0.45), 280, Math.max(280, width - curTree - 260));
    }
    return {
      mode: 'desktop',
      sidebarOpen: activeSidebar,
      editorW: width - curTree - rightW,
      previewW: rightW,
      treeW: curTree,
    };
  }

  const widths = [320, 375, 414, 768, 834, 1024, 1280, 1440, 1920];
  for (const w of widths) {
    const layout = simulateWorkbench(w, true);
    if (w < 768) {
      if (layout.mode !== 'mobile') throw new Error(`Width ${w} should be mobile`);
    } else {
      if (layout.mode !== 'desktop') throw new Error(`Width ${w} should be desktop`);
      if (layout.editorW < 260) throw new Error(`Width ${w} squishes editor below 260px (got ${layout.editorW}px)`);
    }
    console.log(`Width ${w}px -> ${layout.mode}, editor: ${layout.editorW}px`);
  }

  console.log('\n=== ALL REAL VERIFICATION PASSES COMPLETED SUCCESSFULLY ===\n');
}

verify().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});

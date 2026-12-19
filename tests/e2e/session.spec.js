import { test, expect } from '@playwright/test';
const counter =
  'FUNCTION_BLOCK "Counter"\nVAR_OUTPUT\n n : DINT;\nEND_VAR\nBEGIN\n #n := #n + 1;\nEND_FUNCTION_BLOCK';
test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => {
    throw e;
  });
  await page.goto('/');
  await page.locator('#code').fill(counter);
  await page.click('#buildBtn');
});
test('reselection, validation, breakpoint and stale data', async ({ page: p }) => {
  await p.click('#scanBtn');
  await p.click('#gutter [data-line="6"]');
  await p.click('#toggleSidebar');
  await p.click('.user-project-button.active');
  await p.click('#compileBtn');
  await expect(p.locator('#scanMetric')).toHaveText('1');
  await expect(p.locator('#breakpointCount')).toContainText('1 punkt');
  await p.fill('#code', counter.replace('+ 1', '+'));
  await p.click('#compileBtn');
  await expect(p.locator('#variables')).toHaveJSProperty('inert', true);
  await expect(p.locator('#staleInfo')).toBeVisible();
});
test('reload and keyboard scan', async ({ page: p }) => {
  await p.waitForTimeout(1000);
  await p.reload();
  await expect(p.locator('#code')).toHaveValue(counter);
  await p.keyboard.press('Shift+F10');
  await expect(p.locator('#scanMetric')).toHaveText('1');
});
test('10 ms wall clock and reset', async ({ page: p }) => {
  await p.selectOption('#dtSelect', '10');
  const cycles = await p.evaluate(async () => {
    document.querySelector('#runBtn').click();
    await new Promise((resolve) => setTimeout(resolve, 2000));
    document.querySelector('#runBtn').click();
    return window.SCLLab.machine.scans;
  });
  expect(cycles).toBeGreaterThan(175);
  expect(cycles).toBeLessThan(220);
  await p.click('#resetBtn');
  await expect(p.locator('#scanMetric')).toHaveText('0');
});
test('tabs retain breakpoints, diagnostics use current document', async ({ page: p }) => {
  await p.click('#toggleSidebar');
  await p.click('#gutter [data-line="6"]');
  await p.click('#newUdtBtn');
  await expect(p.locator('.docTab')).toHaveCount(2);
  await p.locator('.docTab button').first().click();
  await expect(p.locator('#breakpointCount')).toContainText('1 punkt');
  await p.fill('#code', counter.replace('+ 1', '+'));
  await expect(p.locator('#compileStatus')).toContainText('Błąd');
  await p.click('[data-panel="issues"]');
  await expect(p.locator('#issuesPanel')).toContainText('6:');
  await p.keyboard.press('Control+Shift+f');
  await p.fill('.quick[open] input', 'Counter');
  await expect(p.locator('.quick section button')).toHaveCount(1);
});
test('laptop layout and theme', async ({ page: p }) => {
  await p.click('#toggleSidebar');
  await p.click('#toggleBottom');
  await p.click('#uiTheme');
  for (const width of [1366, 1280, 1024]) {
    await p.setViewportSize({ width, height: 768 });
    expect((await p.locator('#code').boundingBox()).height).toBeGreaterThan(360);
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});
test('worker scenario assertions and local scenario storage', async ({ page: p }) => {
  await p.click('[data-panel="tests"]');
  const json = '[{"cycles":3,"expect":{"#n":3}}]';
  await p.fill('#scenario', json);
  await p.click('#exercise');
  await expect(p.locator('#testResult')).toContainText('OK · cykle 3');
  await expect(p.locator('#scanMetric')).toHaveText('0');
  await p.click('#saveTest');
  await expect(p.locator('#toast')).toContainText('Zapisano test');
  await p.fill('#scenario', '[]');
  await p.click('#loadTest');
  await expect(p.locator('#scenario')).toHaveValue(json);
});
test('conditional breakpoint and force', async ({ page: p }) => {
  await p.click('#gutter [data-line="6"]', { button: 'right' });
  await p.fill('#conditionInput', '#n = 2');
  await p.press('#conditionInput', 'Enter');
  await p.click('#runBtn');
  await expect(p.locator('#scanMetric')).toHaveText('2');
  await expect(p.locator('#livePill')).toContainText('PAUZA');
  await p.click('#variables [data-force]');
  await p.click('#scanBtn');
  expect(await p.evaluate(() => window.SCLLab.machine.locals.n)).toBe(2);
  await p.click('#release');
  await p.click('#scanBtn');
  expect(await p.evaluate(() => window.SCLLab.machine.locals.n)).toBe(3);
});
test('worker accepts live edits, pause preserves last confirmed scan', async ({ page: p }) => {
  await p.fill('#code', 'VAR_INPUT x: BOOL; END_VAR VAR_OUTPUT y:BOOL; END_VAR BEGIN #y:=#x;');
  await p.click('#runBtn');
  await expect.poll(() => p.evaluate(() => window.SCLLab.machine.scans)).toBeGreaterThan(1);
  await p.locator('#variables [data-toggle]').first().click();
  await expect.poll(() => p.evaluate(() => window.SCLLab.machine.locals.y)).toBe(true);
  await p.click('#runBtn');
  const n = await p.evaluate(() => window.SCLLab.machine.scans);
  await p.waitForTimeout(120);
  expect(await p.evaluate(() => window.SCLLab.machine.scans)).toBe(n);
});
test('Monaco staging, formatting, apply and discard', async ({ page: p }) => {
  await p.click('.more summary');
  await p.click('#monacoBtn');
  await expect(p.locator('.monacoShell .monaco-editor').first()).toBeVisible();
  await p.keyboard.press('Control+a');
  await p.keyboard.insertText('BEGIN\n// praca');
  await p.click('.monacoShell header button:first-of-type');
  await p.locator('.monacoShell header button').last().click();
  await expect(p.locator('#code')).toHaveValue(/praca/);
  await p.click('.more summary');
  await p.click('#monacoBtn');
  await expect(p.locator('.monacoShell .monaco-editor').first()).toBeVisible();
  await p.keyboard.press('Control+a');
  await p.keyboard.insertText('discard');
  await p.locator('.monacoShell header button').nth(1).click();
  await expect(p.locator('#code')).toHaveValue(/praca/);
});
test('import linked blocks, export project and restore', async ({ page: p }) => {
  const xml =
    '<Document><Source><![CDATA[FUNCTION "Add" : DINT VAR_INPUT i:DINT; END_VAR BEGIN #Add := #i+1; END_FUNCTION]]></Source></Document>';
  await p.setInputFiles('#fileInput', [
    {
      name: 'Main.scl',
      mimeType: 'text/plain',
      buffer: Buffer.from('VAR n:DINT; END_VAR BEGIN #n:="Add"(i:=#n);'),
    },
    { name: 'Add.xml', mimeType: 'text/xml', buffer: Buffer.from(xml) },
  ]);
  await expect(p.locator('.docTab.chosen')).toContainText('Main.scl');
  await p.click('#scanBtn');
  expect(await p.evaluate(() => window.SCLLab.machine.locals.n)).toBe(1);
  const pending = p.waitForEvent('download');
  await p.click('#downloadProject');
  const path = await (await pending).path();
  const { readFile } = await import('node:fs/promises');
  const buffer = await readFile(path);
  expect(Object.keys(JSON.parse(buffer).drafts)).toHaveLength(3);
  await p.fill('#code', 'BEGIN');
  await p.setInputFiles('#fileInput', { name: 'backup.json', mimeType: 'application/json', buffer });
  await expect(p.locator('#code')).toHaveValue(/"Add"/);
  await p.click('#scanBtn');
  expect(await p.evaluate(() => window.SCLLab.machine.locals.n)).toBe(1);
});
test('offline after application cache is ready', async ({ page: p, context }) => {
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await p.reload();
  await expect(p.locator('#runBtn')).toBeVisible();
  await p.click('#scanBtn');
  await expect(p.locator('#scanMetric')).toHaveText('1');
  await context.setOffline(false);
});
test('wide panel, split view and sample', async ({ page: p }) => {
  await p.click('#toggleSidebar');
  await p.click('#testCodeBtn');
  await expect(p.locator('.docTab.chosen')).toContainText('FB_TestSCL');
  await p.click('.bottom-panel .maximize');
  expect((await p.locator('.bottom-panel').boundingBox()).height).toBeGreaterThan(590);
  await p.keyboard.press('Escape');
  await p.click('[title="Drugi widok pliku"]');
  await expect(p.locator('.splitView')).toBeVisible();
});
test('demo line, project copy, restore and editable inputs', async ({ page: p }) => {
  await p.click('#toggleSidebar');
  await p.click('#localProjects');
  await p.fill('.vault input', 'Counter');
  await p.click('.vault form button');
  await expect(p.locator('.vault section button')).toContainText('Counter');
  await p.keyboard.press('Escape');
  await p.click('#demoLine');
  await p.click('#exercise');
  await expect(p.locator('#testResult')).toContainText('asercje 3');
  await p.click('#localProjects');
  await p.click('.vault section button');
  await expect(p.locator('#code')).toHaveValue(counter);
});
test('single scan pulse while background worker is running', async ({ page: p }) => {
  await p.fill(
    '#code',
    'VAR_INPUT x: BOOL; END_VAR VAR_OUTPUT y:DINT; END_VAR BEGIN IF #x THEN #y:=#y+1; END_IF;',
  );
  await p.click('#runBtn');
  await p.click('[data-panel="io"]');
  await p.click('[data-pulse]');
  await p.waitForTimeout(300);
  await p.click('#runBtn');
  expect(await p.evaluate(() => window.SCLLab.machine.locals.y)).toBe(1);
  await expect(p.locator('#livePill')).toContainText('PAUZA');
  await p.click('#stopBtn');
  await expect(p.locator('#livePill')).toContainText('STOP');
});
test('trace cursors and watch groups', async ({ page: p }) => {
  await p.click('#variables [data-watch]');
  await p.click('[data-panel="trace"]');
  for (let i = 0; i < 5; i++) await p.click('#scanBtn');
  await p.click('#traceCanvas', { position: { x: 50, y: 20 } });
  await p.click('#traceCanvas', { position: { x: 430, y: 20 } });
  await expect(p.locator('#cursorDelta')).toContainText('Δt');
  await p.selectOption('#watchTable', { index: 1 });
  await expect(p.locator('#watchCount')).toHaveText('0');
  await p.selectOption('#watchTable', { index: 0 });
  await expect(p.locator('#watchCount')).toHaveText('1');
});
test('large source, malformed XML and file deletion recovery', async ({ page: p }) => {
  const big = counter.replace('#n := #n + 1;', '#n := #n + 1;\n'.repeat(2500));
  await p.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await p.evaluate((text) => navigator.clipboard.writeText(text), big);
  await p.focus('#code');
  await p.keyboard.press('Control+a');
  await p.keyboard.press('Control+v');
  await expect(p.locator('#code')).toHaveValue(big);

  await expect.poll(() => p.locator('#gutter [data-line]').count()).toBeLessThan(150);
  await p.click('#buildBtn');
  await p.click('#scanBtn');
  expect(await p.evaluate(() => window.SCLLab.machine.locals.n)).toBe(2500);
  await p.setInputFiles('#fileInput', {
    name: 'bad.xml',
    mimeType: 'text/xml',
    buffer: Buffer.from('<Document><Network/></Document>'),
  });
  await expect(p.locator('#toast')).toContainText('Brak źródeł');
  await expect(p.locator('#code')).toHaveValue(big);
  await p.click('#toggleSidebar');
  await p.click('[data-delete-project]');
  await p.click('[data-restore-project]');
  await expect(p.locator('[data-project]')).toHaveCount(2);
});

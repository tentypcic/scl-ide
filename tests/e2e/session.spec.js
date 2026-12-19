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
test('tabs retain breakpoints, diagnostics use current document',async({page:p})=>{
 await p.click('#toggleSidebar');
 await p.click('#gutter [data-line="6"]');
 await p.click('#newUdtBtn');
 await expect(p.locator('.docTab')).toHaveCount(2);
 await p.locator('.docTab button').first().click();
 await expect(p.locator('#breakpointCount')).toContainText('1 punkt');
 await p.fill('#code',counter.replace('+ 1','+'));
 await expect(p.locator('#compileStatus')).toContainText('Błąd');
 await p.click('[data-panel="issues"]');
 await expect(p.locator('#issuesPanel')).toContainText('6:');
 await p.keyboard.press('Control+Shift+f');
 await p.fill('.quick input','Counter');
 await expect(p.locator('.quick section button')).toHaveCount(1);
});
test('laptop layout and theme',async({page:p})=>{
 await p.click('#toggleSidebar');await p.click('#toggleBottom');await p.click('#uiTheme');
 for(const width of [1366,1280,1024]){
 await p.setViewportSize({width,height:768});
 expect((await p.locator('#code').boundingBox()).height).toBeGreaterThan(360);
 expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
 }
});

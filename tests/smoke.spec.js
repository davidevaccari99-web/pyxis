// Prove automatiche: aprono l'app come un iPhone e usano le funzioni principali.
const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => { throw e; });
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test('cattura al volo e smistamento inbox', async ({ page }) => {
  await page.getByRole('button', { name: /Scrivi al volo/ }).click();
  await page.getByLabel('Cosa ti è venuto in mente?').fill('comprare lampadina bagno');
  await page.getByRole('button', { name: 'Salva', exact: true }).click();
  await expect(page.getByText('1 cosa da smistare')).toBeVisible();
  await page.getByRole('button', { name: 'Smista', exact: true }).click();
  await page.getByRole('button', { name: '✅ Da fare' }).click();
  await page.getByRole('tab', { name: 'Elenco' }).click();
  await expect(page.getByText('comprare lampadina bagno')).toBeVisible();
});

test('cosa ricorrente avanza alla prossima data', async ({ page }) => {
  await page.getByRole('button', { name: /Da fare/ }).last().click();
  await page.getByLabel('Nuova cosa da fare').fill('Annaffiare piante');
  await page.getByLabel('Ripeti').selectOption('1w');
  await page.getByRole('button', { name: 'Aggiungi' }).click();
  await page.getByRole('button', { name: /Segna come fatto: Annaffiare/ }).click();
  await expect(page.getByText(/Prossima volta/)).toBeVisible();
  const due = await page.evaluate(() => JSON.parse(localStorage.getItem('pyxis.v1')).tasks[0].due);
  const exp = await page.evaluate(() => addDays(todayISO(), 7));
  expect(due).toBe(exp);
});

test('piano pasti genera la spesa per reparto', async ({ page }) => {
  await page.getByRole('button', { name: /Cucina/ }).click();
  await page.getByRole('button', { name: /Riempi i posti vuoti/ }).click();
  await page.getByRole('button', { name: /Metti nella spesa/ }).click();
  await expect(page.getByRole('heading', { name: 'Frutta e verdura' })).toBeVisible();
  const n = await page.evaluate(() => JSON.parse(localStorage.getItem('pyxis.v1')).shopping.length);
  expect(n).toBeGreaterThan(5);
});

test('allenamento: suggerisce di aumentare il peso e segna il record', async ({ page }) => {
  await page.getByRole('button', { name: /Allena/ }).click();
  await page.getByRole('button', { name: 'Palestra A · Spinta', exact: true }).click();
  const w = page.getByLabel('Peso serie 1').first();
  for (let j = 1; j <= 4; j++) { await page.getByLabel(`Peso serie ${j}`).first().fill('80'); await page.getByLabel(`Ripetizioni serie ${j}`).first().fill('6'); }
  await page.getByRole('button', { name: /Salva allenamento/ }).click();
  await expect(page.getByText(/Ultimi allenamenti/)).toBeVisible();
  await page.getByRole('button', { name: 'Palestra A · Spinta', exact: true }).click();
  await expect(page.getByText(/sali a 82,5 kg/)).toBeVisible();
  await expect(w).toHaveValue('80');
  for (let j = 1; j <= 2; j++) { await page.getByLabel(`Peso serie ${j}`).first().fill('82,5'); await page.getByLabel(`Ripetizioni serie ${j}`).first().fill('6'); }
  await page.getByRole('button', { name: /Salva allenamento/ }).click();
  await expect(page.getByText(/Nuovo record: Panca piana/)).toBeVisible();
  await page.getByRole('tab', { name: 'Progressi' }).click();
  await expect(page.getByText(/82,5 kg × 6/)).toBeVisible();
});

test('backup: esporta e reimporta', async ({ page }) => {
  await page.getByRole('button', { name: /Scrivi al volo/ }).click();
  await page.getByLabel('Cosa ti è venuto in mente?').fill('idea test');
  await page.getByRole('button', { name: 'Salva', exact: true }).click();
  await page.getByRole('button', { name: /Impostazioni/ }).click();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '💾 Esporta backup' }).click()]);
  const file = await dl.path();
  await page.evaluate(() => { localStorage.clear(); });
  await page.reload();
  await page.getByRole('button', { name: /Impostazioni/ }).click();
  page.once('dialog', (d) => d.accept());
  await page.locator('input[type=file]').setInputFiles(file);
  await expect(page.getByText('1 cosa da smistare')).toBeVisible();
});

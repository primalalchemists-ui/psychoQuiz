import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { categories, categorySlides, shuffle, testQuestions } from '../lib/bank';
import { questions } from '../lib/questions';
import { oralQuestions } from '../lib/oral';

test('bank, tabela pokrycia i losowanie są spójne', () => {
  const all = [...questions, ...oralQuestions];
  expect(new Set(all.map(q => q.id)).size).toBe(all.length);
  expect(oralQuestions).toHaveLength(40);
  const rows = readFileSync('docs/pokrycie.md', 'utf8').split(/\r?\n/).filter(line => /^\| \d+ \|/.test(line));
  expect(rows).toHaveLength(57);
  const coverage = rows.map((row, i) => {
    const [, slide, , ids] = row.split('|').map(cell => cell.trim());
    expect(Number(slide)).toBe(i + 1);
    const references = ids === '—' ? [] : ids.split(', ');
    for (const id of references) expect(all.find(q => q.id === id)?.slides).toContain(i + 1);
    if (![1, 2, 25].includes(i + 1)) expect(references.some(id => id.startsWith('q'))).toBe(true);
    return references;
  });
  for (const q of all) {
    expect(q.prompt.length).toBeGreaterThan(0);
    for (const slide of q.slides) expect(coverage[slide - 1]).toContain(q.id);
  }
  for (const q of questions) {
    expect(q.options).toHaveLength(4);
    expect(new Set(q.options).size).toBe(4);
    expect(q.options.every(Boolean)).toBe(true);
    expect(q.explanation.length).toBeGreaterThan(0);
    for (const slide of q.slides) expect(categorySlides[q.category]).toContain(slide);
    for (const random of [() => 0, () => .5, () => .99]) {
      const order = shuffle([0, 1, 2, 3], random);
      expect(new Set(order).size).toBe(4);
      expect(order.map(i => q.options[i])[order.indexOf(0)]).toBe(q.options[0]);
    }
  }
  for (const q of oralQuestions) {
    expect(q.model.length).toBeGreaterThan(0);
    expect(q.checklist.length).toBeGreaterThanOrEqual(3);
  }
  for (const length of [10, 20, 40]) {
    const sample = testQuestions(questions, length);
    expect(new Set(sample.map(q => q.id)).size).toBe(length);
    expect(new Set(sample.map(q => q.category)).size).toBe(categories.length);
  }
});

test('nauka, zapis po odświeżeniu i powtórka błędu', async ({ page }) => {
  await page.goto('/');
  expect(await page.locator('body').evaluate(body => body.scrollWidth)).toBeLessThanOrEqual(await page.locator('body').evaluate(body => body.clientWidth));
  await page.getByRole('button', { name: 'Powtórz błędy' }).click();
  await expect(page.getByText('Kolejka jest pusta')).toBeVisible();
  await page.getByRole('button', { name: 'Wybierz kategorię' }).click();
  await page.getByRole('button', { name: categories[0] }).click();
  const prompt = await page.getByRole('heading', { level: 1 }).innerText();
  const item = questions.find(q => q.prompt === prompt)!;
  await page.getByRole('button', { name: item.options[1], exact: false }).click();
  await expect(page.getByText('Błędna odpowiedź', { exact: true })).toBeVisible();
  await expect(page.getByText('Slajd ' + item.slides[0], { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('1 / ' + questions.length + ' rozwiązanych')).toBeVisible();
  await page.getByRole('button', { name: 'Powtórz błędy' }).click();
  await page.getByRole('button', { name: 'Pytania krótkie' }).click();
  await page.getByRole('button', { name: item.options[0], exact: false }).click();
  await expect(page.getByText('Poprawna odpowiedź', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Zobacz podsumowanie' }).click();
  await page.getByRole('button', { name: 'Wróć do kolejki' }).click();
  await expect(page.getByText('Kolejka jest pusta')).toBeVisible();
});

test('ustna samoocena i usuwanie z kolejki po odświeżeniu', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Wylosuj jak na zaliczeniu' }).click();
  const prompt = await page.getByRole('heading', { level: 1 }).innerText();
  await expect(page.getByText('Modelowa wypowiedź')).toHaveCount(0);
  await page.getByRole('button', { name: 'Odsłoń odpowiedź' }).click();
  await page.getByRole('checkbox').first().check();
  await page.getByRole('button', { name: 'Do powtórki' }).click();
  await expect(page.getByText('Dodano do powtórki.')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Powtórz błędy' }).click();
  await page.getByRole('button', { name: 'Pytania ustne' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(prompt);
  await page.getByRole('button', { name: 'Odsłoń odpowiedź' }).click();
  await page.getByRole('button', { name: 'Umiem', exact: true }).click();
  await page.getByRole('button', { name: 'Wróć do kolejki' }).click();
  await expect(page.getByText('Kolejka jest pusta')).toBeVisible();
});

test('test ujawnia wynik i objaśnienia po ostatniej odpowiedzi', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Sprawdź się' }).click();
  await page.getByRole('button', { name: '10 pytań' }).click();
  const seen = new Set<string>();
  for (let i = 0; i < 10; i++) {
    const prompt = await page.getByRole('heading', { level: 1 }).innerText();
    expect(seen.has(prompt)).toBe(false);
    seen.add(prompt);
    const q = questions.find(q => q.prompt === prompt)!;
    await page.getByRole('button', { name: q.options[i === 0 ? 1 : 0], exact: false }).click();
    await expect(page.getByText('Odpowiedź zapisana.')).toBeVisible();
    await expect(page.getByText(q.explanation)).toHaveCount(0);
    await page.getByRole('button', { name: i === 9 ? 'Zobacz podsumowanie' : 'Następne pytanie' }).click();
  }
  await expect(page.getByText('9 / 10', { exact: true })).toBeVisible();
  for (const category of categories) await expect(page.getByText(category, { exact: true })).toBeVisible();
  await page.locator('summary').first().click();
  await expect(page.getByText('Błędna odpowiedź', { exact: true })).toBeVisible();
});

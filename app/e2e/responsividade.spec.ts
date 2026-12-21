import { expect, test } from "@playwright/test";

const viewports = [
  { width: 320, height: 740 },
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
];

for (const viewport of viewports) {
  test(`dashboard sem rolagem horizontal em ${viewport.width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize(viewport);
    await page.goto("/dashboard");
    await expect(page.locator("body")).toBeVisible();

    const dimensoes = await page.evaluate(() => ({
      larguraDocumento: document.documentElement.scrollWidth,
      larguraViewport: document.documentElement.clientWidth,
    }));
    expect(dimensoes.larguraDocumento, "A página não deve ultrapassar a largura da tela").toBeLessThanOrEqual(dimensoes.larguraViewport + 1);

    await page.screenshot({
      path: testInfo.outputPath(`dashboard-${viewport.width}px.png`),
      fullPage: true,
    });
  });
}

test("formulários de receita e despesa não criam rolagem horizontal em telas pequenas", async ({ page }) => {
  for (const width of [320, 360, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    for (const route of ["/receitas", "/despesas"]) {
      await page.goto(route);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `Overflow horizontal em ${route} com viewport de ${width}px`).toBeLessThanOrEqual(1);
    }
  }
});

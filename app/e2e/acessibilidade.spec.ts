import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const routes = ["/dashboard", "/receitas", "/despesas"];

for (const route of routes) {
  test(`auditoria axe-core em ${route}`, async ({ page }) => {
    await page.goto(route);
    await page.locator("body").waitFor();

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();

    const relevantes = results.violations.filter((item) =>
      item.impact === "critical" || item.impact === "serious"
    );
    expect(
      relevantes,
      relevantes.map((item) => `${item.id}: ${item.help} (${item.nodes.length} ocorrências)`).join("\\n")
    ).toEqual([]);
  });
}

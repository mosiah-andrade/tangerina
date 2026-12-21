import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const routes = ["/dashboard", "/receitas", "/despesas"];

for (const route of routes) {
  test(`auditoria axe-core em ${route}`, async ({ page }) => {
    await page.goto(route);

    // Aguarda a conclusão da hidratação dos dados e o fim da tela de abertura.
    await expect(page.getByTestId("page-ready")).toBeVisible();
    await expect(
      page.getByRole("status", { name: "Tangerina Financeiro está iniciando" }),
    ).toBeHidden();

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

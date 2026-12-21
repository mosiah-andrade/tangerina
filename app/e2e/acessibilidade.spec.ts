import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const routes = ["/dashboard", "/receitas", "/despesas"];


test("dashboard apresenta títulos e conceitos financeiros em linguagem direta", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page.getByTestId("page-ready")).toBeVisible({ timeout: 15000 });

  await expect(page.getByRole("heading", { level: 1, name: "Resumo financeiro" })).toBeVisible();
  await expect(page.getByText("Patrimônio total", { exact: true })).toBeVisible();
  await expect(page.getByText("Resumo do período", { exact: true })).toBeVisible();
  await expect(page.getByText("Ações rápidas", { exact: true })).toBeVisible();
  await expect(page.getByText("Valor reservado em caixinhas", { exact: true })).toBeVisible();
  await expect(page.getByText("Saldo disponível para organizar", { exact: true })).toBeVisible();
  await expect(page.getByText("Bom dia, vamos florescer?", { exact: true })).toHaveCount(0);
});


test("dashboard permite ocultar e revelar o patrimônio total", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page.getByTestId("page-ready")).toBeVisible({ timeout: 15000 });

  const valor = page.locator(".balance-value").first();
  const valorOriginal = await valor.textContent();
  const ocultar = page.getByRole("button", { name: "Ocultar valor" });

  await expect(valor).toContainText("R$");
  await ocultar.click();
  await expect(valor).toHaveText("R$ ••••••");
  await expect(page.getByRole("button", { name: "Mostrar valor" })).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "Mostrar valor" }).click();
  await expect(valor).toHaveText(valorOriginal ?? "");
});

test("seletor de contexto informa o contexto ativo e as opções disponíveis", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page.getByTestId("page-ready")).toBeVisible({ timeout: 15000 });

  const trigger = page.getByRole("button", { name: "Selecionar contexto financeiro" });
  await trigger.click();

  const menu = page.getByRole("group", { name: "Contexto financeiro" });
  await expect(menu).toBeVisible();
  await expect(menu.getByText("Pessoal", { exact: true })).toBeVisible();
  await expect(menu.getByRole("button", { name: /Empresarial/ })).toBeDisabled();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
});

for (const route of routes) {
  test(`auditoria axe-core em ${route}`, async ({ page }) => {
    await page.goto(route);

    // Aguarda a conclusão da hidratação dos dados e o fim da tela de abertura.
    await expect(page.getByTestId("page-ready")).toBeVisible({ timeout: 15000 });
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

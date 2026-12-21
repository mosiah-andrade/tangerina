import { expect, test } from "@playwright/test";

test.describe("Menu Registrar", () => {
  test("abre, fecha com Escape e devolve o foco ao acionador", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page.getByTestId("page-ready")).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole("status", { name: "Tangerina Financeiro está iniciando" })).toBeHidden();

    const trigger = page.getByRole("button", { name: "Registrar movimentação" });
    await expect(trigger).toBeVisible();
    await trigger.click();

    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("region", { name: "Escolha o que deseja registrar" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Escolha o que deseja registrar" }).getByRole("link", { name: /Receita/ })).toBeVisible();
    await expect(page.getByRole("region", { name: "Escolha o que deseja registrar" }).getByRole("link", { name: /Despesa/ })).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page.getByRole("region", { name: "Escolha o que deseja registrar" })).toHaveCount(0);
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toBeFocused();
  });

  test("o botão de fechar também devolve o foco ao acionador", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page.getByTestId("page-ready")).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole("status", { name: "Tangerina Financeiro está iniciando" })).toBeHidden();
    const trigger = page.getByRole("button", { name: "Registrar movimentação" });
    await trigger.click();
    await page.getByRole("button", { name: "Fechar opções de registro" }).click();
    await expect(trigger).toBeFocused();
  });
});

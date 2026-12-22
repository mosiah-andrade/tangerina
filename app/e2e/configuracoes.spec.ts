import { expect, test } from "@playwright/test";

test("configurações permitem ajustar e persistir preferências locais", async ({ page }) => {
  await page.goto("/mais");
  const link = page.getByRole("link", { name: /Configurações/ });
  await expect(link).toBeVisible();
  await link.click();

  await expect(page.getByRole("heading", { level: 1, name: "Configurações" })).toBeVisible();
  const contraste = page.getByRole("switch", { name: "Ativar alto contraste" });
  const texto = page.getByRole("switch", { name: "Ativar texto ampliado" });
  const movimento = page.getByRole("switch", { name: "Reduzir animações" });

  await expect(contraste).toHaveAttribute("aria-checked", "false");
  await contraste.click();
  await texto.click();
  await movimento.click();

  await expect(page.locator("html")).toHaveAttribute("data-contrast", "high");
  await expect(page.locator("html")).toHaveAttribute("data-text-size", "large");
  await expect(page.locator("html")).toHaveAttribute("data-motion", "reduced");

  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Configurações" })).toBeVisible();
  await expect(page.getByRole("switch", { name: "Ativar alto contraste" })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("switch", { name: "Ativar texto ampliado" })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("switch", { name: "Reduzir animações" })).toHaveAttribute("aria-checked", "true");

  await page.getByRole("switch", { name: "Ativar alto contraste" }).click();
  await page.getByRole("switch", { name: "Ativar texto ampliado" }).click();
  await page.getByRole("switch", { name: "Reduzir animações" }).click();
});

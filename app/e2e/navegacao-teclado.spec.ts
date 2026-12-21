import { expect, test } from "@playwright/test";

test.describe("Navegação por teclado", () => {
  test("mantém foco visível e permite avançar e retornar com Tab", async ({ page }) => {
    await page.goto("/dashboard");
    await page.keyboard.press("Tab");

    const primeiroFoco = page.locator(":focus");
    await expect(primeiroFoco).toBeVisible();
    const primeiroFocoHtml = await primeiroFoco.evaluate((el) => el.outerHTML);
    await expect(primeiroFoco).not.toHaveAttribute("disabled", "");

    await page.keyboard.press("Tab");
    const segundoFoco = page.locator(":focus");
    await expect(segundoFoco).toBeVisible();
    await expect(segundoFoco).not.toHaveJSProperty("disabled", true);

    await page.keyboard.press("Shift+Tab");
    await expect(page.locator(":focus")).toHaveJSProperty("outerHTML", primeiroFocoHtml);
  });
});

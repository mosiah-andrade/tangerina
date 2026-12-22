import { expect, test } from "@playwright/test";

test("configurações permitem ajustar e persistir preferências locais", async ({
  page,
}) => {
  await page.goto("/mais");
  const link = page.getByRole("link", { name: /Configurações/ });
  await expect(link).toBeVisible();
  await link.click();

  await expect(
    page.getByRole("heading", { level: 1, name: "Configurações" }),
  ).toBeVisible();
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
  await expect(
    page.getByRole("heading", { level: 1, name: "Configurações" }),
  ).toBeVisible();
  await expect(
    page.getByRole("switch", { name: "Ativar alto contraste" }),
  ).toHaveAttribute("aria-checked", "true");
  await expect(
    page.getByRole("switch", { name: "Ativar texto ampliado" }),
  ).toHaveAttribute("aria-checked", "true");
  await expect(
    page.getByRole("switch", { name: "Reduzir animações" }),
  ).toHaveAttribute("aria-checked", "true");

  await page.getByRole("switch", { name: "Ativar alto contraste" }).click();
  await page.getByRole("switch", { name: "Ativar texto ampliado" }).click();
  await page.getByRole("switch", { name: "Reduzir animações" }).click();
});

test("configurações explicam riscos de privacidade e uso em dispositivo compartilhado", async ({
  page,
}) => {
  await page.goto("/configuracoes");
  await expect(
    page.getByText(/não sincroniza seus dados entre dispositivos/i),
  ).toBeVisible();
  await expect(
    page.getByText(/outras pessoas com acesso ao seu perfil do navegador/i),
  ).toBeVisible();
  await expect(
    page.getByText(/não oferece bloqueio por PIN ou senha/i),
  ).toBeVisible();
});

test("páginas abertas em Mais retornam ao menu pelo botão padronizado", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const pages = [
    { label: /Histórico de movimentações/, heading: /Movimentações/ },
    { label: /^Relatórios/, heading: /Seus relatórios/ },
    { label: /^Contas bancárias/, heading: /Contas bancárias/ },
    { label: /^Contas a pagar/, heading: /Contas a pagar/ },
    { label: /^Configurações/, heading: /Configurações/ },
  ];

  for (const item of pages) {
    await page.goto("/mais");
    await expect(page.locator(".app-startup")).toBeHidden();
    await page.getByRole("link", { name: item.label }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: item.heading }),
    ).toBeVisible();
    await expect(page.locator(".app-startup")).toBeHidden();
    const voltar = page.getByRole("button", {
      name: "Voltar à página anterior",
    });
    await expect(voltar).toBeVisible();
    await expect(voltar).toHaveCSS("border-radius", "50%");
    await expect(voltar).toHaveCSS("width", "46px");
    await expect(voltar.locator("span")).toHaveCSS("display", "none");
    await voltar.click();
    await expect(page).toHaveURL(/\/mais$/);
  }
});

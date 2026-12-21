import { expect, test } from "@playwright/test";

async function aguardarFormularioPronto(page: import("@playwright/test").Page) {
  await expect(page.getByTestId("page-ready")).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole("status", { name: "Tangerina Financeiro está iniciando" })).toBeHidden();
}

test.describe("Formulário de receita", () => {
  test.use({ timezoneId: "America/Recife" });

  test("usa a data local do dispositivo, inclusive antes da meia-noite UTC", async ({ page }) => {
    await page.clock.install({ time: new Date("2026-12-22T02:30:00.000Z") });
    await page.goto("/receitas");
    await aguardarFormularioPronto(page);
    await expect(page.getByLabel(/Data da receita/i)).toHaveValue("2026-12-21");
  });

  test("expõe rótulos associados e campos obrigatórios", async ({ page }) => {
    await page.goto("/receitas");
    await aguardarFormularioPronto(page);
    const form = page.locator("form.receita-form");
    await expect(form).toBeVisible();

    for (const name of ["Descrição", "Valor recebido", "Conta que recebeu", "Data da receita"]) {
      const field = form.getByLabel(new RegExp(name, "i"));
      await expect(field).toBeVisible();
      await expect(field).toHaveAttribute("required", "");
    }
    await expect(form.getByLabel(/Valor recebido/i)).toHaveAttribute("aria-describedby", "receita-valor-ajuda");
    await expect(form.getByLabel(/Descrição/i)).not.toHaveAttribute("autofocus");
    await expect(form.getByLabel(/Conta que recebeu/i)).toHaveAttribute("aria-describedby", "receita-conta-ajuda");
  });

  test("exige conta bancária ativa antes de registrar uma receita", async ({ page }) => {
    await page.goto("/receitas");
    await aguardarFormularioPronto(page);
    await page.getByLabel(/Descrição/i).fill("Teste automatizado");
    await page.getByLabel(/Valor recebido/i).fill("0");
    const submit = page.getByRole("button", { name: /Continuar para revisão/i });
    await submit.click();
    await expect(page.locator(".modal-form-error[role=\"alert\"]")).toContainText(/cadastre uma conta bancária ativa/i);
    await expect(page.getByLabel(/Descrição/i)).toHaveValue("Teste automatizado");
    await expect(page.getByLabel(/Valor recebido/i)).toHaveValue("0");
    await expect(page.locator("#receita-erro")).toBeFocused();
    await expect(page.getByLabel(/Conta que recebeu/i)).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByLabel(/Conta que recebeu/i)).toHaveAttribute("aria-errormessage", "receita-erro");
  });
});

test.describe("Formulário de despesa", () => {
  test("expõe rótulos associados e campos obrigatórios", async ({ page }) => {
    await page.goto("/despesas");
    await aguardarFormularioPronto(page);
    const form = page.locator("form.receita-form");
    await expect(form).toBeVisible();

    for (const name of ["Descrição", "Categoria", "Valor gasto", "Conta ou carteira de origem", "Data da despesa"]) {
      const field = form.getByLabel(new RegExp(name, "i"));
      await expect(field).toBeVisible();
      await expect(field).toHaveAttribute("required", "");
    }
    await expect(form.getByLabel(/Valor gasto/i)).toHaveAttribute("aria-describedby", "despesa-valor-ajuda");
    await expect(form.getByLabel(/Descrição/i)).not.toHaveAttribute("autofocus");
  });

  test("associa erros de descrição e categoria aos respectivos campos", async ({ page }) => {
    await page.goto("/despesas");
    await aguardarFormularioPronto(page);
    const form = page.locator("form.receita-form");
    await form.evaluate((element: HTMLFormElement) => { element.noValidate = true; });

    await page.getByLabel(/Categoria/i).fill("Testes");
    await page.getByLabel(/Valor gasto/i).fill("10,00");
    await page.getByRole("button", { name: /Continuar para confirmação/i }).click();
    await expect(page.locator("#despesa-erro")).toContainText(/informe uma descrição/i);
    await expect(page.getByLabel(/Descrição/i)).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByLabel(/Descrição/i)).toHaveAttribute("aria-describedby", "despesa-erro");

    await page.getByLabel(/Descrição/i).fill("Teste automatizado");
    await page.getByLabel(/Categoria/i).fill("");
    await page.getByRole("button", { name: /Continuar para confirmação/i }).click();
    await expect(page.locator("#despesa-erro")).toContainText(/informe uma categoria/i);
    await expect(page.getByLabel(/Categoria/i)).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByLabel(/Categoria/i)).toHaveAttribute("aria-describedby", "despesa-erro");
    await expect(page.getByLabel(/Valor gasto/i)).toHaveAttribute("aria-invalid", "false");
  });

  test("associa o erro de origem ao seletor de conta ou carteira", async ({ page }) => {
    await page.goto("/despesas");
    await aguardarFormularioPronto(page);
    const form = page.locator("form.receita-form");
    await form.evaluate((element: HTMLFormElement) => { element.noValidate = true; });
    const origem = page.getByLabel(/Conta ou carteira de origem/i);
    if (await origem.isEnabled()) await origem.selectOption("");
    await page.getByLabel(/Descrição/i).fill("Teste automatizado");
    await page.getByLabel(/Categoria/i).fill("Testes");
    await page.getByLabel(/Valor gasto/i).fill("10,00");
    await page.getByRole("button", { name: /Continuar para confirmação/i }).click();
    await expect(page.locator("#despesa-erro")).toContainText(/origem do pagamento|cadastre uma conta/i);
    await expect(origem).toHaveAttribute("aria-invalid", "true");
    await expect(origem).toHaveAttribute("aria-describedby", "despesa-erro");
    await expect(page.getByLabel(/Valor gasto/i)).toHaveAttribute("aria-invalid", "false");
  });

  test("apresenta erro quando a despesa não possui valor positivo", async ({ page }) => {
    await page.goto("/despesas");
    await aguardarFormularioPronto(page);
    await page.getByLabel(/Descrição/i).fill("Teste automatizado");
    await page.getByLabel(/Categoria/i).fill("Testes");
    await page.getByLabel(/Valor gasto/i).fill("0");
    await page.getByRole("button", { name: /Continuar para confirmação/i }).click();
    await expect(page.locator(".modal-form-error[role=\"alert\"]")).toContainText(/valor maior que zero/i);
    await expect(page.getByLabel(/Descrição/i)).toHaveValue("Teste automatizado");
    await expect(page.getByLabel(/Categoria/i)).toHaveValue("Testes");
    await expect(page.getByLabel(/Valor gasto/i)).toHaveValue("0,00");
    await expect(page.locator("#despesa-erro")).toBeFocused();
    await expect(page.getByLabel(/Valor gasto/i)).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByLabel(/Valor gasto/i)).toHaveAttribute("aria-errormessage", "despesa-erro");
  });
});

import { expect, test } from "@playwright/test";

async function aguardarPagina(page: import("@playwright/test").Page) {
  await expect(page.locator("main").first()).toBeVisible({ timeout: 15000 });
  await expect(
    page.getByRole("status", { name: "Tangerina Financeiro está iniciando" }),
  ).toBeHidden({ timeout: 10000 });
}

test.describe("Fluxo financeiro integrado do MVP", () => {
  test("configura conta, recebe, distribui, gasta, transfere, concilia e restaura backup", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const conta = "Conta E2E T53";
    const reserva = "Reserva E2E T53";
    const objetivos = "Objetivos E2E T53";

    // 1. Configurar a conta bancária de origem.
    await page.goto("/contas");
    await aguardarPagina(page);
    await page.getByRole("button", { name: "Adicionar conta" }).click();
    const cadastroConta = page.getByRole("dialog", { name: "Nova conta" });
    await expect(cadastroConta).toBeVisible();
    await cadastroConta.getByLabel("Nome da conta").fill(conta);
    await cadastroConta.getByLabel("Saldo inicial").fill("0,00");
    await cadastroConta.getByRole("button", { name: "Criar conta" }).click();
    await expect(cadastroConta).toBeHidden();
    await expect(
      page.getByRole("link", { name: new RegExp(conta) }),
    ).toBeVisible();

    // Preparar dois destinos para a distribuição e transferência.
    await page.goto("/caixinhas");
    await aguardarPagina(page);
    for (const nome of [reserva, objetivos]) {
      await page.getByRole("button", { name: "Adicionar caixinha" }).click();
      const cadastro = page.getByRole("dialog", { name: "Nova caixinha" });
      await expect(cadastro).toBeVisible();
      await cadastro.getByLabel("Nome", { exact: true }).fill(nome);
      await cadastro.getByLabel("Saldo inicial").fill("0,00");
      await cadastro.getByRole("button", { name: "Salvar caixinha" }).click();
      await expect(cadastro).toBeHidden();
      await expect(
        page.locator(".caixinha-card__main").filter({ hasText: nome }),
      ).toBeVisible();
    }

    // 2–3. Receber receita e distribuir manualmente entre as caixinhas.
    await page.goto("/receitas");
    await aguardarPagina(page);
    await page.getByLabel("Descrição").fill("Receita integrada T53");
    await page.getByLabel("Valor recebido").fill("1.000,00");
    await page.getByLabel("Conta que recebeu").selectOption({ label: conta });
    await page.getByRole("button", { name: /Continuar para revisão/i }).click();

    await expect(
      page.getByRole("heading", { name: /Revise a distribuição/i }),
    ).toBeVisible();
    await page
      .getByLabel(`Valor da regra Sem regra automática para ${reserva}`)
      .fill("500,00");
    await page
      .getByLabel(`Valor da regra Sem regra automática para ${objetivos}`)
      .fill("200,00");
    await page.getByRole("button", { name: "Confirmar distribuição" }).click();
    await expect(
      page.getByRole("heading", { name: "Confirmar receita" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Confirmar e registrar" }).click();
    await expect(
      page.getByRole("heading", { name: "Receita confirmada" }),
    ).toBeVisible();

    // 4. Registrar despesa e alocá-la na primeira caixinha.
    await page.goto("/despesas");
    await aguardarPagina(page);
    await page.getByLabel("Descrição").fill("Despesa integrada T53");
    await page.getByLabel("Categoria").fill("Alimentação");
    await page.getByLabel("Valor gasto").fill("100,00");
    await page
      .getByLabel("Conta ou carteira de origem")
      .selectOption({ label: `${conta} (Conta bancária)` });
    await page
      .getByRole("button", { name: /Continuar para confirmação/i })
      .click();

    await expect(
      page.getByRole("heading", { name: /Revise a distribuição/i }),
    ).toBeVisible();
    await page
      .getByRole("textbox", { name: `Valor da despesa em ${reserva}` })
      .fill("100,00");
    await page
      .getByRole("button", { name: /Continuar para confirmação/i })
      .click();
    await expect(
      page.getByRole("heading", { name: "Confirmar despesa" }),
    ).toBeVisible();
    await page.getByRole("button", { name: /Confirmar/ }).click();
    await expect(
      page.getByRole("heading", { name: "Despesa confirmada" }),
    ).toBeVisible();

    // 5. Transferir parte do saldo virtual entre caixinhas.
    await page.goto("/transferencias");
    await aguardarPagina(page);
    await page.getByRole("button", { name: "Nova transferência" }).click();
    const transferencia = page.getByRole("dialog", {
      name: "Transferir entre caixinhas",
    });
    await expect(transferencia).toBeVisible();
    await transferencia.getByLabel("1. De qual caixinha?").selectOption({
      value: (await transferencia
        .locator("option")
        .filter({ hasText: reserva })
        .first()
        .getAttribute("value"))!,
    });
    await transferencia.getByLabel("2. Para qual caixinha?").selectOption({
      value: (await transferencia
        .locator("option")
        .filter({ hasText: objetivos })
        .first()
        .getAttribute("value"))!,
    });
    await transferencia.getByLabel("Valor da transferência").fill("50,00");
    await transferencia
      .getByRole("button", { name: "Confirmar transferência" })
      .click();
    await expect(transferencia).toBeHidden();
    await expect(
      page
        .getByRole("row")
        .filter({ hasText: reserva })
        .filter({ hasText: objetivos }),
    ).toBeVisible();

    // 6. Conciliar o saldo bancário (R$ 900,00 após receita de R$ 1.000,00 e despesa de R$ 100,00).
    await page.goto("/contas");
    await aguardarPagina(page);
    const cartaoConta = page
      .locator(".conta-card-wrap")
      .filter({ hasText: conta });
    await expect(cartaoConta).toContainText("R$ 900,00");
    await cartaoConta.getByRole("button", { name: "Conciliar" }).click();
    const conciliacao = page.getByRole("dialog", {
      name: `Conciliar ${conta}`,
    });
    await expect(conciliacao).toBeVisible();
    await expect(conciliacao.getByText("Nenhuma diferença")).toBeVisible();
    await conciliacao
      .getByRole("button", { name: "Confirmar conferência" })
      .click();
    await expect(conciliacao.getByRole("status")).toContainText(
      "já corresponde ao saldo informado",
    );
    await conciliacao.getByRole("button", { name: "Concluir" }).click();

    // 7. Exportar e importar o backup, validando que os dados continuam presentes.
    await page.goto("/mais");
    await aguardarPagina(page);
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Exportar dados" }).click();
    const download = await downloadPromise;
    const backup = await download.createReadStream();
    expect(backup).toBeTruthy();
    const chunks: Buffer[] = [];
    for await (const chunk of backup!) chunks.push(Buffer.from(chunk));
    const buffer = Buffer.concat(chunks);

    await page
      .locator('input[type="file"][accept=".json,application/json"]')
      .setInputFiles({
        name: download.suggestedFilename(),
        mimeType: "application/json",
        buffer,
      });
    await expect(
      page.getByText("Prévia do backup", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Estrutura, versão e referências verificadas."),
    ).toBeVisible();

    page.once("dialog", (dialog) => void dialog.accept());
    const recarregamento = page.waitForEvent(
      "framenavigated",
      (frame) => frame === page.mainFrame(),
    );
    await page
      .getByRole("button", { name: "Restaurar e substituir dados" })
      .click();
    await recarregamento;
    await page.waitForLoadState("load");
    await expect(page).toHaveURL(/\/mais(?:\?|$)/, { timeout: 15000 });

    await page.goto("/contas");
    await aguardarPagina(page);
    await expect(
      page.locator(".conta-card-wrap").filter({ hasText: conta }),
    ).toContainText("R$ 900,00");

    await page.goto("/caixinhas");
    await aguardarPagina(page);
    await expect(
      page.locator(".caixinha-card__main").filter({ hasText: reserva }),
    ).toContainText("R$ 350,00");
    await expect(
      page.locator(".caixinha-card__main").filter({ hasText: objetivos }),
    ).toContainText("R$ 250,00");
  });
});

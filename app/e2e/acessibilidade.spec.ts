import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const routes = ["/dashboard", "/receitas", "/despesas", "/caixinhas", "/contas", "/contas-a-pagar", "/relatorios", "/transferencias"];



test("cadastro de conta a pagar inicia foco no diálogo, sem saltar para o campo", async ({ page }) => {
  await page.goto("/contas-a-pagar");
  const abrir = page.getByRole("button", { name: "Nova conta" });
  await expect(abrir).toBeVisible({ timeout: 15000 });
  await abrir.click();

  const dialogo = page.getByRole("dialog", { name: "Nova conta a pagar" });
  const descricao = dialogo.getByPlaceholder("Ex.: Conta de energia");
  await expect(dialogo).toBeVisible();
  await expect(dialogo).toBeFocused();
  await expect(descricao).not.toBeFocused();

  await page.keyboard.press("Escape");
  await expect(dialogo).toBeHidden();
  await expect(abrir).toBeFocused();
});

test("detalhes e auditoria de contas a pagar gerenciam o foco corretamente", async ({ page }) => {
  await page.goto("/contas-a-pagar");

  const novaConta = page.getByRole("button", { name: "Nova conta" });
  await expect(novaConta).toBeVisible({ timeout: 15000 });
  await novaConta.click();

  const cadastro = page.getByRole("dialog", { name: "Nova conta a pagar" });
  await expect(cadastro).toBeVisible();
  await expect(cadastro).toBeFocused();
  await cadastro.getByPlaceholder("Ex.: Conta de energia").fill("Conta para teste de foco");
  await cadastro.getByLabel("Categoria").fill("Moradia");
  await cadastro.getByLabel("Valor").fill("125,00");
  await cadastro.getByRole("button", { name: "Cadastrar conta" }).click();
  await expect(cadastro).toBeHidden();

  const cartaoVisual = page.locator(".conta-pagar-card").filter({ hasText: "Conta para teste de foco" });
  await expect(cartaoVisual).toBeVisible({ timeout: 15000 });
  await expect(cartaoVisual).not.toHaveAttribute("role", "button");
  const cartao = page.getByRole("button", { name: "Ver detalhes de Conta para teste de foco" });
  await expect(cartao).toBeVisible();
  await cartao.focus();
  await page.keyboard.press("Enter");

  const detalhes = page.getByRole("dialog", { name: "Conta para teste de foco" });
  await expect(detalhes).toBeVisible();
  await expect(detalhes).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(detalhes).toBeHidden();
  await expect(cartao).toBeFocused();

  const abrirAuditoria = page.getByRole("button", { name: "Auditoria geral" });
  await abrirAuditoria.click();
  const auditoria = page.getByRole("dialog", { name: "Auditoria das contas" });
  await expect(auditoria).toBeVisible();
  await expect(auditoria).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(auditoria).toBeHidden();
  await expect(abrirAuditoria).toBeFocused();
});


test("diálogo modal recupera o foco quando ele tenta sair do contêiner", async ({ page }) => {
  await page.goto("/contas-a-pagar");
  const abrir = page.getByRole("button", { name: "Nova conta" });
  await abrir.click();

  const dialogo = page.getByRole("dialog", { name: "Nova conta a pagar" });
  await expect(dialogo).toBeFocused();

  // Simula foco externo programático, como pode ocorrer ao interagir com outro controle.
  await abrir.focus();
  await expect(dialogo).toBeFocused();
  await expect(abrir).not.toBeFocused();

  await page.keyboard.press("Escape");
  await expect(abrir).toBeFocused();
});

test("diálogo de conta a pagar mantém a navegação Tab dentro dos limites", async ({ page }) => {
  await page.goto("/contas-a-pagar");
  await page.getByRole("button", { name: "Nova conta" }).click();

  const dialogo = page.getByRole("dialog", { name: "Nova conta a pagar" });
  const fechar = dialogo.getByRole("button", { name: "Fechar" });
  const cadastrar = dialogo.getByRole("button", { name: "Cadastrar conta" });

  await expect(dialogo).toBeFocused();
  await cadastrar.focus();
  await page.keyboard.press("Tab");
  await expect(fechar).toBeFocused();

  await page.keyboard.press("Shift+Tab");
  await expect(cadastrar).toBeFocused();
});

test("cadastro de regra mantém foco no diálogo e devolve ao acionador ao fechar", async ({ page }) => {
  await page.goto("/regras-distribuicao");
  const abrir = page.locator(".caixinhas-section-heading").getByRole("button", { name: "Nova regra" });
  await expect(abrir).toBeVisible({ timeout: 15000 });
  await abrir.click();

  const dialogo = page.getByRole("dialog", { name: "Nova regra" });
  await expect(dialogo).toBeVisible();
  await expect(dialogo).toBeFocused();
  await expect(dialogo.getByLabel("Nome da regra")).not.toBeFocused();

  await page.keyboard.press("Escape");
  await expect(dialogo).toBeHidden();
  await expect(abrir).toBeFocused();
});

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


test("dashboard oculta e revela todos os valores monetários", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page.getByTestId("page-ready")).toBeVisible({ timeout: 15000 });

  const valores = page.locator(".balance-value, .dashboard-indicator strong, .summary-card strong, .upcoming-summary-card strong, .upcoming-value");
  const originais = await valores.allTextContents();
  await page.getByRole("button", { name: "Ocultar valor" }).click();
  await expect(page.locator(".balance-value")).toHaveText("R$ ••••••");
  const ocultos = await valores.allTextContents();
  expect(ocultos.length).toBe(originais.length);
  expect(ocultos.every((texto) => texto === "R$ ••••••")).toBe(true);
  await page.getByRole("button", { name: "Mostrar valor" }).click();
  await expect(valores).toHaveText(originais);
});

test("seletor alterna entre contextos com bancos de dados independentes", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page.getByTestId("page-ready")).toBeVisible({ timeout: 15000 });

  const pessoalTrigger = page.getByRole("button", { name: /Contexto financeiro: Pessoal/ });
  await pessoalTrigger.click();
  const menu = page.getByRole("group", { name: "Contexto financeiro" });
  await expect(menu.getByRole("button", { name: /Pessoal/ })).toBeVisible();
  await expect(menu.getByRole("button", { name: /Empresarial/ })).toBeEnabled();

  await menu.getByRole("button", { name: /Empresarial/ }).click();
  const empresarialTrigger = page.getByRole("button", { name: /Contexto financeiro: Empresarial/ });
  await expect(empresarialTrigger).toContainText("Empresarial");
  await expect(page.getByTestId("page-ready")).toBeVisible();

  await empresarialTrigger.click();
  await page.getByRole("group", { name: "Contexto financeiro" })
    .getByRole("button", { name: /Pessoal/ }).click();
  await expect(page.getByRole("button", { name: /Contexto financeiro: Pessoal/ }))
    .toContainText("Pessoal");
});


test("textos auxiliares da entrada e do dashboard mantêm tamanho legível", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".welcome-footer")).toBeVisible();
  await expect(page.locator(".welcome-footer")).toHaveCSS("font-size", "11px");
  await expect(page.locator(".privacy-note")).toHaveCSS("font-size", "11px");

  await page.goto("/dashboard");
  await expect(page.getByTestId("page-ready")).toBeVisible({ timeout: 15000 });
  await expect(page.locator(".dashboard-greeting p")).toHaveCSS("font-size", "11px");
});


test("seletor de contexto fecha com Escape e devolve o foco ao acionador", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page.getByTestId("page-ready")).toBeVisible({ timeout: 15000 });

  const acionador = page.getByRole("button", { name: /Contexto financeiro: Pessoal/ });
  await acionador.click();
  const painel = page.getByRole("group", { name: "Contexto financeiro" });
  const opcaoEmpresarial = painel.getByRole("button", { name: /Empresarial/ });
  await opcaoEmpresarial.focus();
  await page.keyboard.press("Escape");

  await expect(painel).toBeHidden();
  await expect(acionador).toBeFocused();
  await expect(acionador).toHaveAttribute("aria-expanded", "false");
});


test("indicadores dos relatórios explicam o significado dos percentuais em linguagem direta", async ({ page }) => {
  await page.goto("/relatorios");
  await expect(page.getByRole("tab", { name: "Visão geral" })).toBeVisible();

  const indicadores = page.getByRole("region", { name: "Indicadores de saúde financeira" });
  await expect(indicadores.getByText("Receitas usadas em despesas")).toBeVisible();
  await expect(indicadores.getByText("Quanto das receitas foi usado para pagar despesas.")).toBeVisible();
  await expect(indicadores.getByText("Resultado após despesas")).toBeVisible();
  await expect(indicadores.getByText("Quanto das receitas restou depois das despesas. Pode ser negativo.")).toBeVisible();
  await expect(indicadores.getByText("Cobertura das despesas")).toBeVisible();
  await expect(indicadores.getByText("Quantas vezes as receitas cobrem as despesas.")).toBeVisible();
});

test("abas dos relatórios permitem navegação por teclado e identificam seus painéis", async ({ page }) => {
  await page.goto("/relatorios");
  const visaoGeral = page.getByRole("tab", { name: "Visão geral" });
  const despesas = page.getByRole("tab", { name: "Despesas" });
  const historico = page.getByRole("tab", { name: "Histórico e caixinhas" });

  await expect(visaoGeral).toBeVisible({ timeout: 15000 });
  await expect(visaoGeral).toHaveAttribute("aria-controls", "relatorios-panel-visao-geral");
  await expect(page.getByRole("tabpanel", { name: "Visão geral" })).toBeVisible();

  await visaoGeral.focus();
  await page.keyboard.press("ArrowRight");
  await expect(despesas).toBeFocused();
  await expect(despesas).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel", { name: "Despesas" })).toBeVisible();

  await page.keyboard.press("End");
  await expect(historico).toBeFocused();
  await expect(historico).toHaveAttribute("aria-selected", "true");

  await page.keyboard.press("Home");
  await expect(visaoGeral).toBeFocused();
  await expect(visaoGeral).toHaveAttribute("aria-selected", "true");
});

for (const route of routes) {
  test(`auditoria axe-core em ${route}`, async ({ page }) => {
    await page.goto(route);

    // Aguarda o conteúdo da rota e o fim da tela global de abertura.
    // page-ready é um marcador específico do dashboard, não das demais telas.
    await expect(page.locator("main").first()).toBeVisible({ timeout: 15000 });
    await expect(
      page.getByRole("status", { name: "Tangerina Financeiro está iniciando" }),
    ).toBeHidden({ timeout: 10000 });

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


test("controle de ocultar valores possui foco visível no cartão escuro", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page.getByTestId("page-ready")).toBeVisible({ timeout: 15000 });
  const toggle = page.getByRole("button", { name: "Ocultar valor" });
  await toggle.focus();
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveCSS("outline-style", "solid");
  await expect(toggle).toHaveCSS("outline-color", "rgb(255, 255, 255)");
});


test("navegação inferior mantém rótulos legíveis sem sobreposição em telas estreitas", async ({ page }) => {
  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/dashboard");
    await expect(page.getByTestId("page-ready")).toBeVisible({ timeout: 15000 });

    const itens = page.locator(".bottom-nav-inner > a, .bottom-nav-inner > .bottom-nav-primary-action");
    await expect(itens).toHaveCount(5);
    const caixas = await itens.evaluateAll((nodes) => nodes.map((node) => {
      const rect = node.getBoundingClientRect();
      return {
        left: rect.left,
        right: rect.right,
        height: rect.height,
        fontSize: getComputedStyle(node).fontSize,
      };
    }));
    expect(caixas.every((caixa) => caixa.fontSize === "12px")).toBe(true);
    expect(caixas.every((caixa) => caixa.height >= 48)).toBe(true);
    const ordenadas = [...caixas].sort((a, b) => a.left - b.left);
    for (let index = 1; index < ordenadas.length; index += 1) {
      expect(ordenadas[index - 1].right).toBeLessThanOrEqual(ordenadas[index].left + 1);
    }
    expect(await page.locator("body").evaluate((node) => node.scrollWidth))
      .toBeLessThanOrEqual(width);
  }
});

test("opções do menu Registrar preservam altura e alinhamento do texto", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/dashboard");
  await expect(page.getByTestId("page-ready")).toBeVisible({ timeout: 15000 });
  await page.getByRole("button", { name: "Registrar movimentação" }).click();

  const opcoes = page.locator(".bottom-nav-register-option");
  await expect(opcoes).toHaveCount(3);
  for (const opcao of await opcoes.all()) {
    await expect(opcao).toHaveCSS("white-space", "normal");
    await expect(opcao).toHaveCSS("text-align", "left");
    const altura = await opcao.evaluate((node) => node.getBoundingClientRect().height);
    expect(altura).toBeGreaterThanOrEqual(66);
  }
  await expect(page.locator(".bottom-nav-register-option-copy small").first())
    .toHaveCSS("font-size", "11px");
});

test("diálogos de caixinha iniciam foco no contêiner e devolvem ao acionador", async ({ page }) => {
  await page.goto("/caixinhas");
  await expect(page.getByRole("heading", { level: 1, name: "Suas caixinhas" })).toBeVisible();
  const abrirCaixinha = page.getByRole("button", { name: "Adicionar caixinha" });
  await abrirCaixinha.click();

  const formularioCaixinha = page.getByRole("dialog", { name: "Nova caixinha" });
  await expect(formularioCaixinha).toBeVisible();
  await expect(formularioCaixinha).toBeFocused();
  await expect(formularioCaixinha.getByLabel("Nome")).not.toBeFocused();

  await page.keyboard.press("Escape");
  await expect(formularioCaixinha).toBeHidden();
  await expect(abrirCaixinha).toBeFocused();

  await abrirCaixinha.click();
  await formularioCaixinha.getByLabel("Nome").fill("Reserva para teste de acessibilidade");
  await formularioCaixinha.getByRole("button", { name: "Salvar caixinha" }).click();

  const primeiraCaixinha = page.locator(".caixinha-card__main")
    .filter({ hasText: "Reserva para teste de acessibilidade" });
  await expect(primeiraCaixinha).toBeVisible({ timeout: 15000 });

  const abrirTransferencia = page.getByRole("button", { name: "Transferir", exact: true });
  await abrirTransferencia.click();
  const dialogoTransferencia = page.getByRole("dialog", { name: "Transferir entre caixinhas" });
  await expect(dialogoTransferencia).toBeVisible();
  await expect(dialogoTransferencia).toBeFocused();
  await expect(dialogoTransferencia.getByLabel("1. De qual caixinha?")).not.toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialogoTransferencia).toBeHidden();
  await expect(abrirTransferencia).toBeFocused();

  await primeiraCaixinha.click();

  const definirMeta = page.getByRole("button", { name: "Definir meta" });
  await definirMeta.click();
  const dialogoMeta = page.getByRole("dialog", { name: "Definir meta" });
  await expect(dialogoMeta).toBeVisible();
  await expect(dialogoMeta).toBeFocused();
  await expect(dialogoMeta.getByLabel("Nome do objetivo")).not.toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialogoMeta).toBeHidden();
  await expect(definirMeta).toBeFocused();

  await expect(page.getByRole("heading", { name: "Regras de distribuição" })).toBeVisible();
  const abrirRegra = page.getByRole("button", { name: "Adicionar" });
  await abrirRegra.click();
  const dialogoRegra = page.getByRole("dialog", { name: "Nova regra" });
  await expect(dialogoRegra).toBeVisible();
  await expect(dialogoRegra).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialogoRegra).toBeHidden();
  await expect(abrirRegra).toBeFocused();
});

test("retirada de caixinha inicia foco no diálogo e devolve ao acionador", async ({ page }) => {
  await page.goto("/caixinhas");

  const adicionar = page.getByRole("button", { name: "Adicionar caixinha" });
  await expect(adicionar).toBeVisible({ timeout: 15000 });
  await adicionar.click();

  const cadastro = page.getByRole("dialog", { name: "Nova caixinha" });
  await expect(cadastro).toBeVisible();
  await cadastro.getByLabel("Nome").fill("Reserva para teste de retirada");
  await cadastro.getByLabel("Saldo inicial").fill("100,00");
  await cadastro.getByRole("button", { name: "Salvar caixinha" }).click();
  await expect(cadastro).toBeHidden();

  const caixinha = page.locator(".caixinha-card__main")
    .filter({ hasText: "Reserva para teste de retirada" });
  await expect(caixinha).toBeVisible({ timeout: 15000 });
  await caixinha.click();

  const abrirRetirada = page.getByRole("button", { name: "Retirar valor" });
  await expect(abrirRetirada).toBeEnabled();
  await abrirRetirada.click();

  const dialogo = page.getByRole("dialog", { name: "Retirar da caixinha" });
  await expect(dialogo).toBeVisible();
  await expect(dialogo).toBeFocused();
  await expect(dialogo.getByLabel("Valor da retirada")).not.toBeFocused();

  await page.keyboard.press("Escape");
  await expect(dialogo).toBeHidden();
  await expect(abrirRetirada).toBeFocused();
});


test("diálogos de transferência bancária e conciliação iniciam e devolvem o foco corretamente", async ({ page }) => {
  await page.goto("/contas");

  const adicionar = page.getByRole("button", { name: "Adicionar conta" });
  await expect(adicionar).toBeVisible({ timeout: 15000 });

  for (const nome of ["Conta de teste A", "Conta de teste B"]) {
    await adicionar.click();
    const cadastro = page.getByRole("dialog", { name: "Nova conta" });
    await expect(cadastro).toBeVisible();
    await expect(cadastro).toBeFocused();
    await expect(cadastro.getByLabel("Nome da conta")).not.toBeFocused();
    await cadastro.getByLabel("Nome da conta").fill(nome);
    await cadastro.getByRole("button", { name: "Criar conta" }).click();
    await expect(cadastro).toBeHidden();
    await expect(adicionar).toBeFocused();
  }

  const transferir = page.getByRole("button", { name: "Transferir" });
  await expect(transferir).toBeEnabled();
  await transferir.click();

  const dialogoTransferencia = page.getByRole("dialog", { name: "Transferir entre contas" });
  await expect(dialogoTransferencia).toBeVisible();
  await expect(dialogoTransferencia).toBeFocused();
  await expect(dialogoTransferencia.getByLabel("1. Conta de origem")).not.toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialogoTransferencia).toBeHidden();
  await expect(transferir).toBeFocused();

  const conciliar = page.getByRole("button", { name: "Conciliar" }).first();
  await conciliar.click();
  const dialogoConciliacao = page.getByRole("dialog", { name: /^Conciliar / });
  await expect(dialogoConciliacao).toBeVisible();
  await expect(dialogoConciliacao).toBeFocused();
  await expect(dialogoConciliacao.getByLabel("Saldo que aparece no banco")).not.toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialogoConciliacao).toBeHidden();
  await expect(conciliar).toBeFocused();
});

test("central de transferências inicia foco no diálogo e devolve ao acionador", async ({ page }) => {
  await page.goto("/transferencias");

  const abrir = page.getByRole("button", { name: "Nova transferência" });
  await expect(abrir).toBeVisible({ timeout: 15000 });
  await abrir.click();

  const dialogo = page.getByRole("dialog", { name: "Transferir entre caixinhas" });
  await expect(dialogo).toBeVisible();
  await expect(dialogo).toBeFocused();
  await expect(dialogo.getByLabel("1. De qual caixinha?")).not.toBeFocused();

  await page.keyboard.press("Escape");
  await expect(dialogo).toBeHidden();
  await expect(abrir).toBeFocused();
});


test("cadastro de conta bancária inicia foco no diálogo e devolve ao acionador", async ({ page }) => {
  await page.goto("/contas");

  const abrir = page.getByRole("button", { name: "Adicionar conta" });
  await expect(abrir).toBeVisible({ timeout: 15000 });
  await abrir.click();

  const dialogo = page.getByRole("dialog", { name: "Nova conta" });
  await expect(dialogo).toBeVisible();
  await expect(dialogo).toBeFocused();
  await expect(dialogo.getByLabel("Nome da conta")).not.toBeFocused();

  await page.keyboard.press("Escape");
  await expect(dialogo).toBeHidden();
  await expect(abrir).toBeFocused();
});


test("edição e cancelamento de transferência devolvem o foco ao acionador do menu", async ({ page }) => {
  await page.goto("/caixinhas");

  const adicionar = page.getByRole("button", { name: "Adicionar caixinha" });
  await expect(adicionar).toBeVisible({ timeout: 15000 });

  for (const [nome, saldo] of [["Reserva de origem", "100,00"], ["Reserva de destino", "0,00"]]) {
    await adicionar.click();
    const cadastro = page.getByRole("dialog", { name: "Nova caixinha" });
    await expect(cadastro).toBeVisible();
    await cadastro.getByLabel("Nome").fill(nome);
    await cadastro.getByLabel("Saldo inicial").fill(saldo);
    await cadastro.getByRole("button", { name: "Salvar caixinha" }).click();
    await expect(cadastro).toBeHidden();
  }

  await page.goto("/transferencias");
  const nova = page.getByRole("button", { name: "Nova transferência" });
  await expect(nova).toBeVisible({ timeout: 15000 });
  await nova.click();

  const formulario = page.getByRole("dialog", { name: "Transferir entre caixinhas" });
  await expect(formulario).toBeVisible();
  const origem = formulario.getByLabel("1. De qual caixinha?");
  const destino = formulario.getByLabel("2. Para qual caixinha?");
  const origemId = await origem.locator("option").filter({ hasText: "Reserva de origem" }).getAttribute("value");
  const destinoId = await destino.locator("option").filter({ hasText: "Reserva de destino" }).getAttribute("value");
  expect(origemId).toBeTruthy();
  expect(destinoId).toBeTruthy();
  await origem.selectOption(origemId!);
  await destino.selectOption(destinoId!);
  await formulario.getByLabel("Valor da transferência").fill("20,00");
  await formulario.getByRole("button", { name: "Confirmar transferência" }).click();
  await expect(formulario).toBeHidden();

  const acionador = page.getByRole("button", { name: "Ações da transferência" });
  await expect(acionador).toBeVisible();
  await acionador.click();
  await page.getByRole("menuitem", { name: "Cancelar transferência" }).click();

  const confirmacao = page.getByRole("alertdialog", { name: "Cancelar transferência?" });
  await expect(confirmacao).toBeVisible();
  await expect(confirmacao).toBeFocused();

  const voltar = confirmacao.getByRole("button", { name: "Voltar" });
  const continuar = confirmacao.getByRole("button", { name: "Continuar" });
  await page.keyboard.press("Tab");
  await expect(voltar).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(continuar).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(voltar).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(confirmacao).toBeHidden();
  await expect(acionador).toBeFocused();

  // Reduz o saldo do destino após a transferência. O cancelamento passa
  // a exigir uma segunda confirmação porque a reversão deixaria saldo negativo.
  await page.goto(`/caixinhas/${destinoId}`);
  const retirar = page.getByRole("button", { name: "Retirar valor" });
  await expect(retirar).toBeEnabled({ timeout: 15000 });
  await retirar.click();
  const retirada = page.getByRole("dialog", { name: "Retirar da caixinha" });
  await expect(retirada).toBeVisible();
  await retirada.getByLabel("Valor da retirada").fill("15,00");
  await retirada.getByRole("button", { name: "Confirmar retirada" }).click();
  await expect(retirada).toBeHidden();

  await page.goto("/transferencias");
  const acionadorNegativo = page.getByRole("button", { name: "Ações da transferência" });
  await expect(acionadorNegativo).toBeVisible({ timeout: 15000 });
  await acionadorNegativo.click();
  await page.getByRole("menuitem", { name: "Cancelar transferência" }).click();

  const confirmacaoInicial = page.getByRole("alertdialog", { name: "Cancelar transferência?" });
  await expect(confirmacaoInicial).toBeVisible();
  await confirmacaoInicial.getByRole("button", { name: "Continuar" }).click();

  const confirmacaoNegativa = page.getByRole("alertdialog", { name: "O destino ficará com saldo negativo" });
  await expect(confirmacaoNegativa).toBeVisible();
  await expect(confirmacaoNegativa).toBeFocused();
  await expect(confirmacaoNegativa).toContainText("-R$ 15,00");

  const voltarNegativo = confirmacaoNegativa.getByRole("button", { name: "Voltar" });
  const confirmarNegativo = confirmacaoNegativa.getByRole("button", { name: "Confirmar" });
  await page.keyboard.press("Tab");
  await expect(voltarNegativo).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(confirmarNegativo).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(voltarNegativo).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(confirmacaoNegativa).toBeHidden();
  await expect(acionadorNegativo).toBeFocused();

  await acionadorNegativo.click();
  await page.getByRole("menuitem", { name: "Editar transferência" }).click();
  const edicao = page.getByRole("dialog", { name: "Editar transferência" });
  await expect(edicao).toBeVisible();
  await expect(edicao).toBeFocused();
  await expect(edicao.getByText("A origem não pode ser alterada durante a edição. Para usar outra origem, cancele esta transferência e crie uma nova.")).toBeVisible();
  await expect(edicao.getByLabel("1. De qual caixinha?")).toHaveAttribute("aria-describedby", "transferencia-origem-ajuda");
  await page.keyboard.press("Escape");
  await expect(edicao).toBeHidden();
  await expect(acionador).toBeFocused();
});

test("telas principais não criam rolagem horizontal em larguras móveis, tablet e desktop", async ({ page }) => {
  const telas = [
    { rota: "/dashboard", pronto: () => page.getByTestId("page-ready") },
    { rota: "/receitas", pronto: () => page.getByTestId("page-ready") },
    { rota: "/despesas", pronto: () => page.getByTestId("page-ready") },
    { rota: "/caixinhas", pronto: () => page.getByRole("heading", { level: 1, name: "Suas caixinhas" }) },
    { rota: "/relatorios", pronto: () => page.getByRole("tab", { name: "Visão geral" }) },
  ];

  for (const largura of [320, 360, 390, 768, 1024]) {
    await page.setViewportSize({ width: largura, height: 844 });

    for (const tela of telas) {
      await page.goto(tela.rota);
      await expect(tela.pronto()).toBeVisible({ timeout: 15000 });

      const dimensoes = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        documento: document.documentElement.scrollWidth,
        corpo: document.body.scrollWidth,
      }));

      expect(
        dimensoes.documento,
        `${tela.rota} excedeu a largura de ${largura}px: documento=${dimensoes.documento}px`,
      ).toBeLessThanOrEqual(dimensoes.viewport);
      expect(
        dimensoes.corpo,
        `${tela.rota} excedeu a largura de ${largura}px: corpo=${dimensoes.corpo}px`,
      ).toBeLessThanOrEqual(dimensoes.viewport);
    }
  }
});



test("relatórios mantêm textos auxiliares legíveis e controles com área de toque adequada", async ({ page }) => {
  for (const width of [320, 360, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/relatorios");
    const abas = page.locator(".relatorios-abas button");
    await expect(abas.first()).toBeVisible({ timeout: 15000 });
    const medidas = await abas.evaluateAll((nodes) => nodes.map((node) => ({
      fontSize: Number.parseFloat(getComputedStyle(node).fontSize),
      height: node.getBoundingClientRect().height,
    })));
    expect(medidas.every((item) => item.fontSize >= 11 && item.height >= 44)).toBe(true);

    const seletores = page.locator(".relatorios-periodo select, .relatorios-datas input");
    for (const controle of await seletores.all()) {
      await expect(controle).toHaveCSS("min-height", "44px");
    }
    const paginacao = page.locator(".relatorios-paginacao__controles button");
    for (const controle of await paginacao.all()) {
      const altura = await controle.evaluate((node) => node.getBoundingClientRect().height);
      expect(altura).toBeGreaterThanOrEqual(44);
    }
    expect(await page.locator("body").evaluate((node) => node.scrollWidth)).toBeLessThanOrEqual(width);
  }
});


test("patrimônio total anuncia o valor completo quando atualizado", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page.getByTestId("page-ready")).toBeVisible({ timeout: 15000 });

  const patrimonio = page.locator(".balance-value");
  await expect(patrimonio).toHaveAttribute("aria-live", "polite");
  await expect(patrimonio).toHaveAttribute("aria-atomic", "true");
  await expect(patrimonio).toContainText(/R\$/);

  await page.getByRole("button", { name: "Ocultar valor" }).click();
  await expect(patrimonio).toContainText("••••••");
  await expect(patrimonio).toHaveAttribute("aria-atomic", "true");

  await page.getByRole("button", { name: "Mostrar valor" }).click();
  await expect(patrimonio).toContainText(/R\$/);
  await expect(patrimonio).toHaveAttribute("aria-atomic", "true");
});

test("dashboard anuncia o estado do saldo como região de status", async ({ page }) => {
  await page.goto("/dashboard");
  const estadoSaldo = page.getByRole("status").filter({ hasText: /Carregando seus dados|Saldo calculado a partir dos seus dados/ });
  await expect(estadoSaldo).toBeVisible({ timeout: 15000 });
  await expect(estadoSaldo).toHaveAttribute("aria-live", "polite");
  await expect(estadoSaldo).toHaveAttribute("aria-atomic", "true");
  await expect(page.getByTestId("page-ready")).toBeVisible({ timeout: 15000 });
  await expect(estadoSaldo).toContainText("Saldo calculado a partir dos seus dados");
});


test("telas principais permanecem utilizáveis em larguras equivalentes a zoom de 200%", async ({ page }) => {
  const telas = [
    { rota: "/dashboard", pronto: () => page.getByTestId("page-ready") },
    { rota: "/receitas", pronto: () => page.getByTestId("page-ready") },
    { rota: "/despesas", pronto: () => page.getByTestId("page-ready") },
    { rota: "/caixinhas", pronto: () => page.getByRole("heading", { level: 1, name: "Suas caixinhas" }) },
    { rota: "/contas-a-pagar", pronto: () => page.getByRole("button", { name: "Nova conta" }) },
    { rota: "/relatorios", pronto: () => page.getByRole("tab", { name: "Visão geral" }) },
  ];

  // Em um viewport desktop de 1024–1280 CSS px, zoom de 200% reduz
  // a área útil para aproximadamente 512–640 CSS px.
  for (const largura of [512, 640]) {
    await page.setViewportSize({ width: largura, height: 900 });

    for (const tela of telas) {
      await page.goto(tela.rota);
      await expect(tela.pronto()).toBeVisible({ timeout: 15000 });

      const dimensoes = await page.evaluate(() => {
        const principal = document.querySelector("main");
        return {
          viewport: document.documentElement.clientWidth,
          documento: document.documentElement.scrollWidth,
          corpo: document.body.scrollWidth,
          principal: principal ? principal.getBoundingClientRect().width : 0,
          principalScroll: principal ? principal.scrollWidth : 0,
          principalClient: principal ? principal.clientWidth : 0,
        };
      });

      expect(dimensoes.documento, `${tela.rota} criou overflow horizontal com viewport de ${largura}px`).toBeLessThanOrEqual(dimensoes.viewport);
      expect(dimensoes.corpo, `${tela.rota} excedeu a largura disponível no zoom de 200%`).toBeLessThanOrEqual(dimensoes.viewport);
      expect(dimensoes.principal, `${tela.rota} ultrapassou a largura do viewport`).toBeLessThanOrEqual(dimensoes.viewport);
      expect(dimensoes.principalScroll, `${tela.rota} tem conteúdo principal cortado horizontalmente`).toBeLessThanOrEqual(dimensoes.principalClient);
    }
  }
});


test("evolução da caixinha anuncia o recálculo do período como região de status", async ({ page }) => {
  await page.goto("/caixinhas");
  await expect(page.getByRole("heading", { level: 1, name: "Suas caixinhas" })).toBeVisible({ timeout: 15000 });

  const adicionar = page.getByRole("button", { name: "Adicionar caixinha" });
  await adicionar.click();
  const cadastro = page.getByRole("dialog", { name: "Nova caixinha" });
  await expect(cadastro).toBeVisible();
  await cadastro.getByLabel("Nome").fill("Reserva para teste de status da evolução");
  await cadastro.getByRole("button", { name: "Salvar caixinha" }).click();
  await expect(cadastro).toBeHidden();

  const caixinha = page.locator(".caixinha-card__main")
    .filter({ hasText: "Reserva para teste de status da evolução" });
  await expect(caixinha).toBeVisible({ timeout: 15000 });
  await caixinha.click();

  const inicio = page.getByLabel("Data inicial");
  await expect(inicio).toBeVisible();

  const status = page.locator(".caixinha-evolucao [role='status']");
  await expect(status).toHaveAttribute("aria-live", "polite");
  await expect(status).toHaveAttribute("aria-atomic", "true");
  await status.evaluate((element) => {
    const observer = new MutationObserver(() => {
      if (element.textContent?.includes("Calculando evolução")) {
        element.setAttribute("data-loading-announced", "true");
        observer.disconnect();
      }
    });
    observer.observe(element, { childList: true, characterData: true, subtree: true });
  });

  await inicio.fill("2026-01-01");
  await expect(status).toHaveAttribute("data-loading-announced", "true");
  await expect(status).toHaveText("Evolução atualizada.");
  await expect(page.getByRole("heading", { name: "Histórico mensal" })).toBeVisible();
});

test("estado dos dados de demonstração é anunciado como região de status", async ({ page }) => {
  await page.goto("/mais");
  await expect(page.getByRole("heading", { level: 1, name: /Mais opções/ })).toBeVisible({ timeout: 15000 });

  const status = page.locator(".demo-data-controls__status");
  await expect(status).toHaveAttribute("role", "status");
  await expect(status).toHaveAttribute("aria-live", "polite");
  await expect(status).toHaveAttribute("aria-atomic", "true");
  await expect(status).toContainText(/Verificando dados|Dados de demonstração carregados|Nenhum dado de demonstração carregado/);
});

test("resumo da distribuição da despesa é anunciado como região de status", async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem("tangerina.despesa.rascunho", JSON.stringify({
      descricao: "Despesa para teste de acessibilidade",
      categoria: "Outros",
      valorCentavos: 12500,
      dataMovimento: "2026-12-21",
      contaOrigemId: "conta-teste",
      idempotencyKey: "teste-status-distribuicao-despesa",
    }));
  });
  await page.goto("/despesas/revisar");
  await expect(page.getByRole("heading", { name: /Revise a distribuição/ })).toBeVisible({ timeout: 15000 });

  const status = page.locator(".revisao-distribuicao-compacta");
  await expect(status).toHaveAttribute("role", "status");
  await expect(status).toHaveAttribute("aria-live", "polite");
  await expect(status).toHaveAttribute("aria-atomic", "true");
  await expect(status).toContainText("Distribuído:");
  await expect(status).toContainText("Não alocado:");
});


test("erro de valor na revisão da despesa é associado ao campo correspondente", async ({ page }) => {
  await page.goto("/caixinhas");
  const adicionar = page.getByRole("button", { name: "Adicionar caixinha" });
  await expect(adicionar).toBeVisible({ timeout: 15000 });
  await adicionar.click();
  const cadastro = page.getByRole("dialog", { name: "Nova caixinha" });
  await cadastro.getByLabel("Nome").fill("Caixinha para revisão acessível");
  await cadastro.getByLabel("Saldo inicial").fill("100,00");
  await cadastro.getByRole("button", { name: "Salvar caixinha" }).click();
  await expect(cadastro).toBeHidden();

  await page.evaluate(() => {
    sessionStorage.setItem("tangerina.despesa.rascunho", JSON.stringify({
      descricao: "Despesa para validar campo",
      categoria: "Outros",
      valorCentavos: 5000,
      dataMovimento: "2026-12-21",
      contaOrigemId: "conta-nao-utilizada-na-revisao",
      idempotencyKey: "teste-erro-campo-revisao-despesa",
    }));
  });
  await page.goto("/despesas/revisar");
  await expect(page.getByRole("heading", { name: /Revise a distribuição/ })).toBeVisible({ timeout: 15000 });

  const campo = page.getByRole("textbox", { name: "Valor da despesa em Caixinha para revisão acessível" });
  await campo.fill("valor inválido");
  await campo.press("Tab");

  await expect(campo).toHaveAttribute("aria-invalid", "true");
  const descricaoErro = await campo.getAttribute("aria-describedby");
  expect(descricaoErro).toBeTruthy();
  await expect(page.locator(`#${descricaoErro}`)).toHaveText("Informe um valor válido, usando vírgula para os centavos.");
  await expect(page.locator(".field-error")).toContainText("Informe um valor válido");
});

test("falha ao confirmar despesa direciona o foco para a mensagem de erro", async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem("tangerina.despesa.revisao", JSON.stringify({
      descricao: "Despesa com origem indisponível",
      categoria: "Outros",
      valorCentavos: 2500,
      dataMovimento: "2026-12-21",
      contaOrigemId: "conta-inexistente-para-teste",
      alocacoes: [],
      idempotencyKey: "teste-foco-erro-confirmacao-despesa",
    }));
  });
  await page.goto("/despesas/confirmar");
  const confirmar = page.getByRole("button", { name: "Confirmar e registrar" });
  await expect(confirmar).toBeVisible({ timeout: 15000 });
  await expect(confirmar).toBeEnabled();
  await confirmar.click();

  const erro = page.locator(".modal-form-error");
  await expect(erro).toContainText("A origem do pagamento não está disponível.");
  await expect(erro).toBeFocused();
});

test("confirmação bem-sucedida direciona o foco para a mensagem de conclusão", async ({ page }) => {
  await page.goto("/contas");
  const adicionar = page.getByRole("button", { name: "Adicionar conta" });
  await expect(adicionar).toBeVisible({ timeout: 15000 });
  await adicionar.click();
  const cadastro = page.getByRole("dialog", { name: "Nova conta" });
  await cadastro.getByLabel("Nome da conta").fill("Conta para confirmação acessível");
  await cadastro.getByLabel("Saldo inicial").fill("100,00");
  await cadastro.getByRole("button", { name: "Criar conta" }).click();
  await expect(cadastro).toBeHidden();

  const contaHref = await page.locator(".conta-card").filter({ hasText: "Conta para confirmação acessível" }).getAttribute("href");
  expect(contaHref).toBeTruthy();
  const contaOrigemId = contaHref!.split("/")[2];

  await page.evaluate((contaId) => {
    sessionStorage.setItem("tangerina.despesa.revisao", JSON.stringify({
      descricao: "Despesa com conclusão acessível",
      categoria: "Outros",
      valorCentavos: 2500,
      dataMovimento: "2026-12-21",
      contaOrigemId: contaId,
      alocacoes: [],
      idempotencyKey: "teste-foco-sucesso-confirmacao-despesa",
    }));
  }, contaOrigemId);

  await page.goto("/despesas/confirmar");
  const confirmar = page.getByRole("button", { name: "Confirmar e registrar" });
  await expect(confirmar).toBeVisible({ timeout: 15000 });
  await expect(confirmar).toBeEnabled();
  await confirmar.click();

  const conclusao = page.getByRole("region", { name: "Despesa confirmada" });
  await expect(conclusao).toBeVisible();
  await expect(conclusao).toBeFocused();
  await expect(conclusao.getByRole("heading", { name: "Despesa confirmada" })).toBeVisible();
});

# T53 — Testes ponta a ponta do MVP

## Objetivo

Validar o fluxo financeiro principal do Tangerina em uma jornada ponta a ponta, cobrindo persistência e consistência dos valores entre as funcionalidades.

## Cenário automatizado

O teste `app/e2e/fluxo-mvp.spec.ts` executa uma jornada integrada:

1. Cria uma conta bancária com saldo inicial de R$ 0,00.
2. Cria duas caixinhas para acompanhar as alocações.
3. Registra uma receita de R$ 1.000,00 e distribui R$ 500,00 para Reserva e R$ 200,00 para Objetivos.
4. Registra uma despesa de R$ 100,00 na conta bancária e aloca o valor na Reserva.
5. Transfere R$ 50,00 da Reserva para Objetivos.
6. Confere e concilia o saldo bancário esperado de R$ 900,00.
7. Exporta o backup JSON, importa o arquivo e restaura os dados.
8. Confere os valores após a restauração: conta bancária R$ 900,00, Reserva R$ 350,00 e Objetivos R$ 250,00.

A transferência entre caixinhas é tratada como movimentação interna, sem alterar o saldo bancário nem gerar receita/despesa.

## Validação

- Teste integrado focado: aprovado.
- Suíte E2E completa: **62 testes aprovados, 0 falhas** (6,3 minutos).
- A suíte completa inclui os cenários anteriores de regressão e o novo fluxo integrado da T53.

## Critério de conclusão

O fluxo integrado foi executado com sucesso e os saldos foram conferidos também após exportação e restauração do backup. A T53 está validada no escopo de testes ponta a ponta.

## Comando de reprodução

A partir de `app/`:

```bash
npx playwright test e2e/fluxo-mvp.spec.ts
npm run test:e2e
```


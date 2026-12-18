# T47 — Importação e restauração de backup JSON

## Status

**Concluída, validada e integrada à `main` em 18/12/2026.** PR #84, merge squash. Commit de integração: `e3c42baea2484471b7d93e16c9be2b6c4f9b4b1a`.

## Objetivo

Permitir restaurar os dados do Tangerina a partir de um arquivo JSON gerado pela exportação da T46, com validação prévia, prévia do conteúdo e confirmação explícita antes de substituir os dados locais.

## Escopo implementado

### Leitura e validação

- Aceita arquivo JSON de até 50 MB.
- Verifica identificador e versão do formato, aplicação de origem, data de exportação e estrutura do envelope.
- Exige correspondência exata entre `schemaVersion` do backup e a versão atual do banco; não realiza migração automática entre schemas.
- Exige as 11 tabelas conhecidas e rejeita tabelas desconhecidas ou ausentes.
- Valida estrutura dos registros, identificadores, campos obrigatórios, tipos, enums e valores monetários em centavos inteiros.
- Detecta IDs duplicados e chaves idempotentes/ocorrência duplicadas.
- Confere referências entre contas, caixinhas, movimentos, efeitos de saldo, alocações, regras, contas a pagar, metas, aportes e auditorias.

### Prévia e confirmação

A interface apresenta nome do arquivo, data de exportação, versão do schema, total de registros e contagem por tabela. A substituição dos dados locais exige confirmação explícita; o usuário pode cancelar antes da restauração.

### Restauração

- Revalida o backup imediatamente antes da gravação.
- Limpa e grava as 11 tabelas dentro de uma única transação Dexie `rw`.
- Uma falha durante a transação provoca rollback e preserva o estado anterior do IndexedDB.
- Após a restauração bem-sucedida, a página é recarregada para refletir os dados restaurados.

## Arquivos principais

- `app/lib/persistence/backup/importar.ts`: validação do envelope, registros e relações; restauração transacional.
- `app/components/importar-dados.tsx`: seleção, prévia, confirmação e feedback.
- `app/components/mais-opcoes.tsx`: integração da importação em Mais opções.
- `app/app/styles/mais.css`: estilos da interface.
- `app/tests/backup-importar.test.mjs`: testes de validação, relações, duplicidade, restauração e rollback.
- `app/app/styles/startup.css`: fallback CSS que impede a animação de abertura de permanecer bloqueando a interface caso a hidratação atrase ou falhe.

## Validação

- `npm test`: 210 testes aprovados, 0 falhas.
- `npm run typecheck`: aprovado.
- `npm run lint`: 0 erros; 1 aviso conhecido de uso de `<img>` em `app/components/relatorios.tsx:159`.
- `npm run build`: aprovado.
- Teste manual: importação/restauração de backup concluída com sucesso pelo usuário.
- Teste manual: animação da flor apresentou comportamento aparentemente normal após a inclusão do fallback CSS.

Os avisos de Node sobre `MODULE_TYPELESS_PACKAGE_JSON` durante os testes não impediram a execução e não representam falhas de teste.

## Limitações conhecidas

- Backups com versão de schema diferente são rejeitados; não há migração automática.
- O limite atual de arquivo é 50 MB.
- A restauração substitui integralmente os dados locais. Recomenda-se exportar um backup atual antes de confirmar.

## Critérios de aceite

- [x] Arquivo inválido, incompleto ou incompatível é rejeitado sem alterar o banco.
- [x] Duplicidades e referências órfãs são identificadas antes da gravação.
- [x] A prévia apresenta as contagens por tabela.
- [x] Cancelar não altera os dados existentes.
- [x] Confirmar substitui integralmente as 11 tabelas.
- [x] Falha durante a gravação provoca rollback e preserva os dados anteriores.
- [x] Testes, typecheck, lint e build aprovados.
- [x] Importação/restauração validada manualmente.
- [x] Interface e animação verificadas manualmente pelo usuário.

## Integração

PR: https://github.com/mosiah-andrade/tangerina/pull/84

Merge squash em 18/12/2026 para `main`, commit `e3c42baea2484471b7d93e16c9be2b6c4f9b4b1a`.

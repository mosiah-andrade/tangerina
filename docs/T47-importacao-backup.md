# T47 — Importação validada e restauração de backup JSON

## Objetivo

Permitir restaurar os dados do Tangerina a partir de um arquivo JSON gerado pela exportação da T46, com validação prévia, prévia do conteúdo e confirmação explícita antes de substituir os dados locais.

## Escopo implementado na branch

### Leitura e validação

- Aceita arquivo JSON de até 50 MB.
- Verifica o identificador do formato, versão do formato, aplicação de origem, data de exportação e estrutura do envelope.
- Exige correspondência exata entre `schemaVersion` do backup e a versão atual do banco.
- Exige a presença das 11 tabelas conhecidas e rejeita tabelas desconhecidas.
- Verifica estrutura de registros, identificadores, campos obrigatórios, tipos primitivos, enums e valores monetários inteiros.
- Detecta IDs duplicados e chaves idempotentes/ocorrência duplicadas.
- Confere referências entre contas, caixinhas, movimentos, efeitos de saldo, alocações, regras, contas a pagar, metas, aportes e auditorias.

### Prévia e confirmação

A interface apresenta nome do arquivo, data de exportação, versão do schema, total de registros e contagem por tabela. A pessoa usuária precisa confirmar explicitamente a substituição dos dados locais. Há opção de cancelar antes da restauração.

### Restauração

- Revalida o backup no serviço de restauração imediatamente antes de gravar.
- Limpa e grava as tabelas dentro de uma única transação Dexie `rw`.
- Em caso de falha durante a transação, o IndexedDB deve reverter as alterações e preservar o estado anterior.
- Após a restauração bem-sucedida, a página é recarregada para refletir os dados restaurados.

## Arquivos principais

- `app/lib/persistence/backup/importar.ts`: validação do envelope, registros e relações; restauração transacional.
- `app/components/importar-dados.tsx`: seleção, prévia, confirmação e feedback.
- `app/components/mais-opcoes.tsx`: integração da seção de importação em Mais opções.
- `app/app/styles/mais.css`: apresentação visual da interface.
- `app/tests/backup-importar.test.mjs`: testes de validação, relações, duplicidade, restauração e rollback.

## Limitações conhecidas

- Não há migração automática entre versões de schema. Backups com versão diferente são rejeitados com mensagem de incompatibilidade.
- O limite de seleção atual é 50 MB.
- A restauração substitui integralmente os dados locais; recomenda-se exportar um backup atual antes de confirmar.
- A tarefa ainda depende da execução dos testes no Codespaces e da revisão visual/funcional. Não considerar concluída nem integrada até essa validação e o merge.

## Critérios de aceite

- [ ] Arquivo inválido, incompleto ou incompatível é rejeitado sem alterar o banco.
- [ ] Duplicidades e referências órfãs são identificadas antes da gravação.
- [ ] A prévia apresenta as contagens corretas.
- [ ] Cancelar não altera os dados existentes.
- [ ] Confirmar substitui integralmente as 11 tabelas.
- [ ] Falha durante a gravação provoca rollback e preserva os dados anteriores.
- [ ] Testes, typecheck, lint e build aprovados.
- [ ] Interface revisada em desktop e mobile.

## Status

Em desenvolvimento na branch `feat/t47-importacao-backup-json`. A documentação descreve a implementação atual; os critérios de aceite permanecem pendentes até a validação no Codespaces e revisão visual.

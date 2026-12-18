# T46 — Exportação de dados em backup JSON

## Objetivo

Permitir que a pessoa usuária exporte uma cópia local dos dados financeiros do Tangerina, preservando os registros e suas relações para uso em uma futura restauração.

## Formato do arquivo

A exportação gera um arquivo JSON com o envelope versionado:

- `format`: identificador `tangerina-backup`.
- `formatVersion`: versão do formato de backup (atualmente 1).
- `app`: identificação `Tangerina Financeiro`.
- `schemaVersion`: versão do schema Dexie no momento da exportação.
- `exportedAt`: data e hora ISO 8601.
- `data`: conteúdo integral das tabelas persistidas.

São exportadas as 11 tabelas: `contas`, `caixinhas`, `movimentos`, `efeitosSaldo`, `alocacoes`, `regrasDistribuicao`, `contasPagar`, `metas`, `aportesMeta`, `auditorias` e `metadados`.

## Comportamento e privacidade

- A geração e o download acontecem no navegador.
- Não há envio dos dados financeiros para um servidor.
- O arquivo pode conter informações financeiras e deve ser guardado em local seguro.
- IDs e registros históricos são preservados para permitir a reconstrução das relações na restauração.

## Implementação

- `app/lib/persistence/backup/exportar.ts`: contrato, envelope e leitura das tabelas.
- `app/components/exportar-dados.tsx`: ação e interface de exportação.
- `app/tests/backup-exportar.test.mjs`: testes automatizados do formato e da geração.

## Validação e integração

A funcionalidade foi integrada à `main` na T46, PR #82. A correção subsequente da inicialização do IndexedDB nos testes foi integrada pelo PR #83.

A validação funcional reportada no Codespaces incluiu 204 testes aprovados, typecheck e build aprovados; lint sem erros e um aviso conhecido de uso de `<img>` em `app/components/relatorios.tsx`.

## Limites

A T46 implementa somente exportação. Validação e restauração do arquivo são tratadas separadamente pela T47. A versão do formato (`formatVersion`) é independente da versão do schema Dexie (`schemaVersion`).

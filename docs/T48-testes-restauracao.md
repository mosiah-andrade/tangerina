# T48 — Testes de recuperação e restauração de backup

## Objetivo

Verificar que um backup exportado pelo Tangerina consegue reconstruir integralmente o estado financeiro em um IndexedDB limpo ou substituído, sem perda de registros, vínculos ou alteração dos resultados financeiros.

## Cenário automatizado de recuperação

O teste de integração em `app/tests/backup-restauracao-roundtrip.test.mjs`:

1. Inicializa um IndexedDB isolado com registros coerentes nas 11 tabelas do backup.
2. Gera o arquivo lógico usando a rotina real de exportação (`gerarBackup`).
3. Registra as contagens por tabela e os resultados financeiros antes da recuperação.
4. Limpa as tabelas e insere um registro estranho para simular um ambiente local substituído.
5. Valida e restaura o backup usando as rotinas reais de importação.
6. Compara o conteúdo restaurado com o backup original em todas as 11 tabelas.
7. Confere que o registro estranho foi removido e que o saldo da conta, a evolução da caixinha, a meta, o aporte, a auditoria e os metadados mantiveram seus valores e vínculos.

## Critérios de aceite

- [x] A exportação e a restauração de ponta a ponta preservam todas as 11 tabelas.
- [x] As contagens de registros antes e depois são idênticas em cada tabela.
- [x] O conteúdo e os vínculos dos registros permanecem idênticos.
- [x] O saldo calculado da conta permanece igual após a restauração.
- [x] O saldo/evolução da caixinha permanece igual, sem dupla contagem.
- [x] Metas, aportes, auditorias e metadados são recuperados.
- [x] Os testes automatizados, typecheck, lint e build são aprovados.
- [x] A recuperação manual com um backup real é conferida pelo usuário.

## Status

Concluída e validada em 18/12/2026.

- `npm test`: 211 testes aprovados, 0 falhas.
- `npm run typecheck`: aprovado.
- `npm run lint`: 0 erros e 1 warning conhecido em `components/relatorios.tsx:159` (`@next/next/no-img-element`).
- `npm run build`: aprovado.
- Validação manual: restauração com backup real concluída com sucesso pelo usuário; fluxo de seleção, prévia, confirmação e conferência após recarga verificados.

## Limites

O teste automatizado usa IndexedDB simulado (fake-indexeddb) e fixture determinística. A conferência manual continua necessária para validar a experiência real de seleção do arquivo, prévia, confirmação e recarga da aplicação.

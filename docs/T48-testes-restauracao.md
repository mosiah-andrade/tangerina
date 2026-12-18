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

- [ ] A exportação e a restauração de ponta a ponta preservam todas as 11 tabelas.
- [ ] As contagens de registros antes e depois são idênticas em cada tabela.
- [ ] O conteúdo e os vínculos dos registros permanecem idênticos.
- [ ] O saldo calculado da conta permanece igual após a restauração.
- [ ] O saldo/evolução da caixinha permanece igual, sem dupla contagem.
- [ ] Metas, aportes, auditorias e metadados são recuperados.
- [ ] Os testes automatizados, typecheck, lint e build são aprovados.
- [ ] A recuperação manual com um backup real é conferida pelo usuário.

## Status

Em desenvolvimento. A validação automatizada e manual será registrada após execução no Codespaces e conferência de um backup real.

## Limites

O teste automatizado usa IndexedDB simulado (fake-indexeddb) e fixture determinística. A conferência manual continua necessária para validar a experiência real de seleção do arquivo, prévia, confirmação e recarga da aplicação.

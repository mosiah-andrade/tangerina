# T51 — Privacidade e proteção local

- **Status:** CONCLUÍDA E VALIDADA em 22/12/2026
- **Branch:** `feat/t51-configuracoes`

## Objetivo

Explicar com clareza onde os dados financeiros são armazenados, como protegê-los em dispositivos compartilhados, como realizar backups e quais são os limites de segurança da versão atual.

## Medidas e avisos implementados

- Os dados financeiros permanecem no armazenamento local do navegador, por meio do IndexedDB/Dexie.
- O aplicativo não exige conta online e não sincroniza os dados entre dispositivos.
- A página Configurações informa que pessoas com acesso ao perfil do navegador podem acessar os dados do Tangerina em dispositivos compartilhados.
- A interface orienta a utilizar um perfil protegido e bloquear o dispositivo quando não estiver em uso.
- A interface recomenda backups periódicos e armazenamento do arquivo exportado em local seguro.
- A interface informa explicitamente que a versão atual não oferece bloqueio por PIN/senha nem criptografia adicional dos registros no navegador.
- A estimativa de armazenamento é identificada como informação fornecida pelo navegador, podendo incluir outros dados do site.

## Limites de segurança

- O armazenamento local não é um cofre de segurança. Acesso ao perfil do navegador ou ao dispositivo pode permitir acesso aos dados.
- Não há autenticação, controle de acesso por usuário, criptografia de dados em repouso implementada pelo aplicativo nem sincronização remota.
- Limpar os dados do site, perder o dispositivo ou trocar de navegador pode tornar os dados locais indisponíveis.
- O backup JSON contém dados financeiros em formato legível. Deve ser guardado em local privado e protegido; não deve ser enviado a terceiros ou armazenado em local público.
- A proteção do dispositivo, do sistema operacional e do perfil do navegador continua sendo responsabilidade do usuário.

## Validação

- [x] Prettier
- [x] E2E dos avisos de privacidade e dispositivo compartilhado — 1 teste aprovado
- [x] Typecheck e lint
- [x] Build de produção
- [x] Revisão manual do texto na página Configurações — aprovada pelo usuário

## Fora do escopo desta entrega

Bloqueio por PIN/senha, criptografia adicional do banco local, autenticação, sincronização em nuvem e recuperação de conta. Essas funcionalidades exigem decisões próprias de arquitetura e segurança e não devem ser sugeridas como existentes.

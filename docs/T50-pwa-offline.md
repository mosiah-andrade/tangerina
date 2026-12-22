# T50 — Implementar e validar comportamento offline/PWA

- **Projeto:** Tangerina Financeiro
- **Tarefa:** T50 — Implementar e validar comportamento offline/PWA
- **Status:** CONCLUÍDA E VALIDADA EM PRODUÇÃO (22/12/2026)
- **Branch:** `feat/t50-pwa-offline`
- **Base:** `main` após integração da T49

## 1. Objetivo

Permitir que o Tangerina seja instalado como PWA e continue oferecendo as telas e operações financeiras já carregadas quando o dispositivo ficar sem conexão, sem introduzir dependência de servidor para a persistência financeira.

O primeiro acesso e a instalação exigem conexão. A disponibilidade offline depende de o Service Worker ter sido instalado e de cada rota/recurso ter sido armazenado no cache.

## 2. Implementação inicial

- Criado o manifesto Next.js em `app/app/manifest.ts`, com nome, nome curto, idioma, cores de marca, escopo, URL inicial e apresentação standalone.
- Reutilizado o ícone oficial existente em `app/public/favicon.svg` como ícone vetorial do manifesto e favicon da aplicação.
- Criado `app/public/sw.js` com caches versionados e separados para recursos estáticos e páginas.
- Pré-cache de `/`, `/dashboard`, `/offline.html` e `/favicon.svg` durante a instalação. O pré-cache de páginas é tolerante a falhas para não impedir a instalação do Service Worker.
- Navegações usam estratégia network-first: conteúdo atualizado quando há conexão e última cópia disponível quando a rede falha.
- Recursos estáticos locais e arquivos imutáveis de `/_next/static/` usam cache-first.
- Respostas RSC do Next.js são armazenadas em cache network-first para apoiar navegação cliente em rotas já requisitadas.
- Requisições para APIs, otimização de imagens do Next e origens externas não são armazenadas.
- Criada página de fallback `/offline.html` para rotas ainda não disponíveis no cache.
- Criado registro do Service Worker somente em produção, evitando interferência com HMR no desenvolvimento.
- Atualizações ficam aguardando ação explícita: o usuário pode atualizar agora ou adiar. O cache anterior só é removido quando a nova versão é ativada.
- Adicionado teste E2E inicial para manifesto, arquivos PWA e recarga offline da página inicial.

## 3. Segurança dos dados e limites

- O Service Worker armazena respostas da aplicação e recursos estáticos; não copia, limpa ou substitui o IndexedDB.
- A persistência financeira continua sob responsabilidade do IndexedDB/Dexie e dos fluxos de backup já entregues nas T46–T48.
- O cache não substitui backup. O navegador pode remover dados locais por limpeza manual, pressão de armazenamento, política do dispositivo ou desinstalação.
- O primeiro carregamento/instalação requer internet.
- Uma rota que nunca foi carregada pode apresentar a página de fallback offline.
- Google Fonts ainda são solicitadas externamente. Sem conexão, a interface deverá usar as fontes de fallback do sistema; hospedagem local das fontes poderá ser avaliada se a validação visual indicar necessidade.
- O manifesto usa o SVG oficial existente. A instalação e a apresentação do ícone devem ser verificadas em navegadores/dispositivos reais, incluindo eventuais exigências de ícones rasterizados e ícone de tela inicial do iOS.

## 4. Validação concluída

- [x] Prettier nos arquivos adicionados/alterados.
- [x] Teste E2E do manifesto e fallback offline.
- [x] Teste E2E de recarga da página inicial sem conexão após a primeira visita.
- [x] Typecheck, lint e build de produção.
- [x] Validação manual em produção: instalação, primeira abertura, acesso offline, recuperação da conexão e persistência dos dados após recarregar.
- [x] Verificado o acesso offline após o carregamento inicial e o fallback da aplicação sem conexão. A persistência local foi conferida separadamente após recarregar.
- [x] Manifesto, ícones e instalação verificados no navegador de produção utilizado.

## 5. Critério de conclusão

**Critério atendido.** Os testes automatizados e a validação manual em produção foram aprovados. A aplicação foi instalada, o Service Worker foi registrado e ativado, o acesso offline e a recuperação da conexão foram verificados, e os dados locais permaneceram disponíveis após recarregar. Os limites de compatibilidade e o requisito de primeiro acesso conectado permanecem documentados.

## 6. Referências

- [ADR-001 — Stack tecnológica](../decisoes/ADR-001-stack.md)
- [Roadmap do projeto](../../tangerina_roadmap.html)

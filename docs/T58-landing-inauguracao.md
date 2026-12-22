# T58 — Landing page de inauguração

## Objetivo

Criar uma experiência pública de inauguração em vídeo: o visitante inicia a animação por toque/clique e, ao final, recebe uma única chamada para instalar o Tangerina como PWA.

## Experiência

- Rota pública `/inauguracao`, com o vídeo ocupando toda a viewport.
- O vídeo não inicia automaticamente: a tela inicial apresenta uma ação de reprodução.
- O vídeo começa após clique ou toque em qualquer dispositivo.
- O elemento de vídeo usa `object-fit: cover` e enquadramento centralizado. Em telas de celular, as laterais do vídeo são cortadas para preencher a área disponível, sem deformar a imagem.
- **Somente no mobile (até 600px), o vídeo deixa faixas verdes de 60px de altura no topo e na base da tela. No desktop, o vídeo continua ocupando toda a viewport, sem essas faixas.**
- Ao terminar, o vídeo permanece pausado no último frame.
- Somente após o evento `ended` aparece o botão para instalar o PWA.
- Usa `beforeinstallprompt` quando o navegador oferece instalação nativa.
- Em navegadores sem prompt nativo, orienta o visitante a usar “Instalar aplicativo” ou “Adicionar à tela inicial”.
- Layout em tela cheia, com respeito a `prefers-reduced-motion`.

## Arquivo de vídeo

O vídeo está versionado em `app/public/inauguracao/video.mp4` e é servido pelo Next.js na URL pública `/inauguracao/video.mp4`.

## Fora do escopo

- Não há menu de navegação, link para dashboard, apresentação de funcionalidades ou seções institucionais.
- Não há distribuição de APK: o Tangerina é instalado como PWA pelo navegador.

## Arquivos

- `app/app/inauguracao/page.tsx`
- `app/app/styles/inauguracao.css`
- `app/app/globals.css`
- `app/public/inauguracao/video.mp4` (asset público servido em `/inauguracao/video.mp4`)

## Validação automatizada

A execução do GitHub Actions **App CI** no commit de integração `6b0d846aabfe1ff1bda2d4e214b1abf70e7ed0ea` foi concluída com sucesso em 22/12/2026. O job confirmou aprovação de testes unitários, verificação de tipos TypeScript, ESLint e build de produção.

Execução: [GitHub Actions — App CI](https://github.com/mosiah-andrade/tangerina/actions/runs/51115631880).

## Verificação manual

Validação visual e funcional em desktop e celular confirmada pelo usuário em 22/12/2026: tela inicial parada; reprodução iniciada por toque/clique; faixas verdes de 60px somente no mobile; corte lateral sem distorção; último frame congelado ao terminar; CTA de instalação exibida somente depois do término; e carregamento de `/inauguracao/video.mp4`.

Com a validação automatizada aprovada pelo GitHub Actions App CI e a conferência manual confirmada, a T58 está concluída.

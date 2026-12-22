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

O vídeo original está em `app/app/inauguracao/video.mp4`. Para que o Next.js o sirva como arquivo estático, mova-o para:

```text
app/public/inauguracao/video.mp4
```

A página consome o vídeo pela URL pública `/inauguracao/video.mp4`.

## Fora do escopo

- Não há menu de navegação, link para dashboard, apresentação de funcionalidades ou seções institucionais.
- Não há distribuição de APK: o Tangerina é instalado como PWA pelo navegador.

## Arquivos

- `app/app/inauguracao/page.tsx`
- `app/app/styles/inauguracao.css`
- `app/app/globals.css`
- `app/public/inauguracao/video.mp4` (asset a mover para o diretório público)

## Validação pendente

A partir de `app/`:

```bash
npx prettier --write app/inauguracao/page.tsx app/styles/inauguracao.css ../docs/T58-landing-inauguracao.md
npx prettier --check app/inauguracao/page.tsx app/styles/inauguracao.css ../docs/T58-landing-inauguracao.md
npx tsc --noEmit
npm run lint
npm run build
```

Revisar visualmente em desktop e celular: tela inicial parada, reprodução iniciada por toque, faixas verdes de 60px somente no mobile, corte lateral sem distorção, último frame congelado ao terminar e CTA de instalação exibida apenas depois do término. Confirmar também que o navegador consegue carregar `/inauguracao/video.mp4`. Marcar como concluída somente após validação.

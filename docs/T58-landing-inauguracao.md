# T58 — Landing page de inauguração

## Objetivo

Criar uma experiência pública de inauguração em duas etapas: o visitante corta a fita e, em seguida, recebe uma única chamada para instalar o Tangerina como PWA.

## Experiência

- Rota pública `/inauguracao`, com tela inicial de cerimônia.
- Fita dourada inicialmente inteira, atravessando a tela.
- Tesoura interativa acionável por clique ou toque, com rótulo acessível.
- Ao cortar, a fita se divide e as pontas se afastam; brilhos e conteúdo de inauguração aparecem em sequência.
- Após a animação, a única ação principal é instalar o PWA.
- Usa `beforeinstallprompt` quando o navegador oferece instalação nativa.
- Em navegadores sem prompt nativo, direciona para a aplicação e explica brevemente como usar “Instalar aplicativo” ou “Adicionar à tela inicial”.
- Layout responsivo e suporte a `prefers-reduced-motion`.

## Fora do escopo

- Não há menu de navegação, link para dashboard, apresentação de funcionalidades ou seções institucionais.
- Não há distribuição de APK: o Tangerina é instalado como PWA pelo navegador.

## Arquivos

- `app/app/inauguracao/page.tsx`
- `app/app/styles/inauguracao.css`
- `app/app/globals.css`

## Validação pendente

A partir de `app/`:

```bash
npx prettier --write app/inauguracao/page.tsx app/styles/inauguracao.css
npx prettier --check app/inauguracao/page.tsx app/styles/inauguracao.css
npx tsc --noEmit
npm run lint
npm run build
```

Revisar visualmente em desktop e mobile: fita inteira antes do toque, corte acionado pelo usuário, revelação após o corte, CTA de instalação, ausência de overflow horizontal e comportamento com redução de movimento. Marcar como concluída somente após validação.

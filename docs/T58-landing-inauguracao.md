# T58 — Landing page de inauguração

## Objetivo

Criar uma página pública de lançamento para apresentar o Tangerina, celebrar sua inauguração e direcionar visitantes ao aplicativo em produção e à instalação como PWA.

## Entrega

- Rota pública `/inauguracao` na aplicação Next.js.
- Abertura em verde profundo e dourado, alinhada à identidade visual do Tangerina.
- Animação CSS de corte de fita, com tesoura, separação das pontas e pequenos brilhos.
- Apresentação de organização financeira, caixinhas/objetivos e relatórios.
- CTA para abrir o dashboard em `/dashboard`.
- Captura do evento `beforeinstallprompt` para oferecer instalação nativa quando o navegador suportar.
- Instruções manuais para Android/Chrome, iPhone/Safari e desktop quando o prompt nativo não estiver disponível.
- Aviso de transparência sobre armazenamento local e ausência de sincronização automática.
- Layout responsivo e alternativa sem animação para `prefers-reduced-motion: reduce`.

## Decisões e limites

- A página não distribui APK: o Tangerina é uma PWA instalada pelo navegador.
- O prompt de instalação não é suportado por todos os navegadores. Por isso, a página mantém instruções manuais.
- O botão principal abre o dashboard da mesma origem, evitando duplicar URLs de produção.
- A animação é decorativa e não bloqueia o acesso ao aplicativo.
- O conteúdo não promete sincronização em nuvem nem backup automático.

## Arquivos

- `app/app/inauguracao/page.tsx`
- `app/app/styles/inauguracao.css`
- `app/app/globals.css`

## Validação pendente

Executar no Codespaces, a partir de `app/`:

```bash
npx prettier --write app/inauguracao/page.tsx app/styles/inauguracao.css app/globals.css
npx prettier --check app/inauguracao/page.tsx app/styles/inauguracao.css app/globals.css
npx tsc --noEmit
npm run lint
npm run build
```

Depois, validar visualmente em viewport móvel e desktop:

- corte da fita e leitura do conteúdo;
- CTA para `/dashboard`;
- instruções de instalação em navegadores sem `beforeinstallprompt`;
- ausência de overflow horizontal;
- modo de redução de movimento;
- instalação PWA em dispositivo/navegador compatível.

A tarefa só deve ser marcada como concluída após as verificações e a revisão visual.

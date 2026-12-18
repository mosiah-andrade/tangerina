# T49 — Revisão de acessibilidade e responsividade

**Status:** em andamento  
**Branch:** `feat/t49-acessibilidade-responsividade`  
**Data de início:** 18/12/2026

## Objetivo

Revisar a experiência do Tangerina em teclado, leitores de tela, dispositivos com toque e telas pequenas, preservando a identidade visual e os fluxos financeiros existentes.

## Escopo e critérios de aceite

- [ ] Navegação por teclado em todas as áreas e fluxos principais.
- [ ] Indicador de foco visível, consistente e com contraste suficiente.
- [ ] Ordem de tabulação lógica; menus e diálogos não podem prender ou perder o foco.
- [ ] Campos com rótulos acessíveis e instruções/erros associados.
- [ ] Contraste de texto, controles, estados e feedbacks revisado.
- [ ] Alvos de toque adequados em dispositivos móveis.
- [ ] Layout sem cortes ou rolagem horizontal indevida em larguras pequenas.
- [ ] Preferência por movimento reduzido respeitada sem prejudicar a funcionalidade.
- [ ] Validação manual em desktop e mobile.
- [ ] `npm test`, `npm run typecheck`, `npm run lint` e `npm run build` aprovados.

## Auditoria inicial e correções aplicadas

1. O menu de registro da navegação já fechava com Escape, mas não devolvia o foco ao botão que o abriu. Foi adicionado retorno explícito do foco ao botão de acionamento.
2. O indicador global de foco utilizava dourado claro, com contraste insuficiente em superfícies claras. O token de foco foi alterado para o verde institucional escuro.
3. Foram padronizados indicadores `:focus-visible` para controles e links, alvos mínimos de 44 px em dispositivos com ponteiro de toque e respeito global a `prefers-reduced-motion`.

## Próximas verificações

- Revisar semântica, nomes acessíveis e associação de erros nos formulários e modais.
- Inspecionar contraste dos textos secundários, placeholders, bordas e estados de erro/sucesso.
- Percorrer navegação, formulários, menus e diálogos apenas com teclado.
- Conferir as telas principais em larguras de 320, 360, 390, 768, 1024 e desktop.
- Ajustar problemas encontrados e validar novamente no navegador.

## Limites da validação

As correções iniciais são mudanças de base, não representam aprovação integral de acessibilidade. A tarefa só será marcada como concluída após a revisão das telas, testes automatizados e validação manual do usuário.

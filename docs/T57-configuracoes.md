# T57 — Configurações e preferências pessoais

- **Status:** Em implementação — validação automatizada pendente
- **Branch:** `feat/t51-configuracoes`

## Objetivo
Disponibilizar uma página de configurações real, acessível pela seção Mais, com preferências locais e informações transparentes sobre armazenamento e backup.

## Escopo implementado
- Preferências persistidas no navegador: alto contraste, texto ampliado e redução de animações.
- Aplicação imediata das preferências e restauração automática ao reabrir o app no mesmo navegador.
- Estimativa de uso do armazenamento, quando suportada pela API do navegador.
- Explicação de armazenamento local, riscos de limpeza/troca de dispositivo e atalho para exportação/restauração de backup.
- A página não apaga dados financeiros nem altera o banco IndexedDB.

## Limites conhecidos
- Tema escuro ainda não disponível; o tema claro permanece padrão.
- As preferências são específicas do navegador/dispositivo e não são incluídas no backup financeiro.
- A estimativa de armazenamento é fornecida pelo navegador e pode abranger outros dados do site.

## Validação
- [ ] Prettier
- [ ] Teste focado da página e persistência das preferências
- [ ] Typecheck e lint
- [ ] Build de produção
- [ ] Validação manual em desktop e celular


## Ajustes complementares de navegação e layout
- Criado o componente compartilhado `BackNavigation`, com retorno ao menu Mais quando a rota foi aberta por esse menu e retorno ao histórico do navegador nos demais casos; inclui destino alternativo para abertura direta.
- Padronizado o botão de retorno nas páginas Histórico de movimentações, Relatórios, Contas bancárias, Contas a pagar e Configurações.
- Os links de Mais identificam a origem da navegação para que o botão retorne ao menu correto sem depender da navegação inferior.
- Ajustada a largura e o alinhamento horizontal da página Contas a pagar, com espaçamento lateral simétrico e proteção contra overflow dos blocos.
- Adicionado teste E2E cobrindo o retorno ao menu Mais nas cinco páginas.

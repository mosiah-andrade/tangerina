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

## Suíte automatizada E2E (Playwright + axe-core)

Foi adicionada uma suíte em `app/e2e/`:

- `navegacao-teclado.spec.ts`: verifica avanço e retorno com Tab/Shift+Tab e visibilidade do foco.
- `menu-registrar.spec.ts`: verifica abertura, fechamento por Escape e retorno do foco ao acionador; também testa o botão de fechar.
- `formularios.spec.ts`: verifica rótulos associados, obrigatoriedade dos campos e mensagens de validação de receita e despesa.
- `acessibilidade.spec.ts`: executa axe-core nas rotas de dashboard, receita e despesa, reportando violações WCAG 2.0/2.1 A/AA de impacto sério ou crítico.
- `responsividade.spec.ts`: verifica overflow horizontal em 320, 360, 390, 768 e 1440 px e salva screenshots do dashboard em `app/test-results/`.

Configuração: `app/playwright.config.ts`. Os comandos adicionados ao `package.json` são:

```bash
npm run test:e2e
npm run test:e2e:report
```

O Playwright inicia uma instância isolada do Next.js em `http://127.0.0.1:3100`, sem reutilizar servidores existentes. Isso evita executar os testes contra uma instância antiga do app que esteja aberta na porta padrão 3000. Os testes de formulários e navegação aguardam o marcador `page-ready` e o encerramento da tela de abertura antes de interagir. Para apontar para outro ambiente, use `PLAYWRIGHT_BASE_URL` (mantendo a configuração do servidor compatível).

**Validação técnica em 21/12/2026:** a suíte Playwright foi executada no Codespaces e os 19 testes passaram. `npm test`, `npm run typecheck`, `npm run lint` e `npm run build` também foram confirmados como aprovados pelo usuário. As verificações axe-core cobrem apenas problemas detectáveis automaticamente; contraste visual, ordem de leitura, usabilidade real e inspeção das capturas continuam exigindo revisão manual.

## Próximas verificações

- Revisar semântica, nomes acessíveis e associação de erros nos formulários e modais.
- Inspecionar contraste dos textos secundários, placeholders, bordas e estados de erro/sucesso.
- Percorrer navegação, formulários, menus e diálogos apenas com teclado.
- Conferir as telas principais em larguras de 320, 360, 390, 768, 1024 e desktop.
- Ajustar problemas encontrados e validar novamente no navegador.

## Limites da validação

As correções iniciais são mudanças de base, não representam aprovação integral de acessibilidade. A tarefa só será marcada como concluída após a revisão das telas, testes automatizados e validação manual do usuário.

## Correções de contraste — 18/12/2026

A primeira auditoria axe-core na dashboard identificou 21 ocorrências WCAG 2.1 AA de contraste insuficiente em textos secundários, links e rótulos. Foram aplicados ajustes mantendo a identidade visual:

- Escurecido o token dourado de texto `--color-gold-dark` de `#9a771c` para `#755600`, preservando o dourado decorativo principal.
- Escurecido o token de texto secundário `--color-muted` para `#62645d`.
- Atualizadas cores secundárias diretamente declaradas no dashboard, navegação, resumo de contas, formulário/controles e tela de boas-vindas para `#62645d`.
- Os novos tons apresentam contraste superior a 5,2:1 nos fundos claros avaliados, acima do mínimo WCAG AA de 4,5:1 para texto comum.

**Resultado:** a auditoria axe-core foi repetida nas três rotas (`/dashboard`, `/receitas`, `/despesas`) após a prontidão da interface; os três testes passaram na execução final de 21/12/2026.

## Prontidão de página nos testes E2E

A auditoria axe-core não deve analisar o DOM antes da hidratação. Foi adicionado o marcador semântico de teste `data-testid="page-ready"` ao conteúdo principal das três rotas, disponibilizado somente após a leitura dos dados locais terminar (dashboard, receita e despesa). O teste agora aguarda esse marcador e o encerramento da tela de abertura `Tangerina Financeiro está iniciando` antes de executar o axe-core. Assim, evita-se usar apenas a existência do `body` como falsa garantia de prontidão e também não se recorre a esperas fixas.

**Resultado:** auditoria executada no navegador Chromium do Playwright no Codespaces; as três verificações axe-core passaram na execução final de 21/12/2026.

## Redirecionamento do foco: experiência neuroinclusiva para pessoas autistas nível 1

**Diretriz de produto:** o público prioritário desta revisão inclui pessoas autistas nível 1. A conformidade WCAG continua necessária, mas não é suficiente para avaliar a experiência. O trabalho também deve reduzir esforço de interpretação, incerteza e sobrecarga cognitiva, mantendo autonomia e controle.

Este direcionamento não presume que todas as pessoas autistas tenham as mesmas sensibilidades ou preferências. As soluções devem ser previsíveis por padrão, configuráveis quando fizer sentido e validadas com pessoas autistas.

### Princípios e critérios de aceite adicionais

- **Linguagem direta e literal:** substituir metáforas, frases vagas, humor ambíguo e instruções implícitas nos fluxos operacionais. Usar rótulos concretos como “Saldo bancário”, “Registrar despesa” e “Data de vencimento”; explicar termos financeiros quando não forem autoexplicativos.
- **Previsibilidade:** manter posição, aparência, nomenclatura e comportamento consistentes para navegação, botões, formulários, mensagens e confirmações. Informar claramente o que acontecerá antes de ações relevantes.
- **Baixa carga cognitiva:** apresentar uma tarefa principal por etapa; agrupar campos relacionados; evitar excesso de indicadores, instruções simultâneas, elementos decorativos e decisões desnecessárias. Usar divulgação progressiva sem esconder ações essenciais.
- **Feedback explícito:** após salvar, editar, excluir ou importar, informar em linguagem simples o que ocorreu e qual é o próximo passo. Diferenciar claramente estados de carregamento, sucesso, alerta e erro; não depender apenas de cor ou ícone.
- **Prevenção e recuperação de erros:** validar campos perto do local de preenchimento, explicar como corrigir, preservar dados digitados quando houver erro e pedir confirmação antes de operações destrutivas ou de impacto financeiro. Quando possível, oferecer desfazer.
- **Controle sensorial:** evitar animações não essenciais, flashes, movimento automático, sons e mudanças bruscas. Respeitar prefers-reduced-motion; não iniciar áudio. Movimento e efeitos decorativos não devem comunicar informação exclusiva.
- **Organização visual estável:** hierarquia clara, alinhamento consistente, espaçamento suficiente, tipografia legível e telas sem poluição visual. Não usar cores muito saturadas ou contrastes decorativos como único recurso de destaque.
- **Autonomia e ritmo próprio:** não impor contagens regressivas, pressão temporal, mensagens alarmistas ou interrupções desnecessárias. Permitir revisar antes de confirmar ações financeiras.
- **Personalização sem estigma:** avaliar controles opcionais para reduzir animações, simplificar a apresentação e ajustar densidade visual. Não criar um “modo autista” presumindo necessidades universais nem remover recursos essenciais.
- **Orientação contextual:** explicar siglas, conceitos e consequências financeiras no ponto de uso, com textos curtos e exemplos concretos quando ajudarem.

### Revisão prioritária das telas e fluxos

1. **Dashboard:** reduzir competição entre indicadores; explicar cada saldo e período com rótulos literais; destacar o que é informação e o que é ação.
2. **Receitas e despesas:** fluxo sequencial e previsível, rótulos claros, exemplos de formato, validação junto ao campo e revisão antes de salvar.
3. **Transferências e contas a pagar:** explicitar origem, destino, valor e consequência no saldo; evitar termos ambíguos e confirmações genéricas.
4. **Caixinhas e metas:** deixar evidente a diferença entre saldo bancário, valor reservado e valor disponível; mostrar progresso sem linguagem de cobrança ou culpa.
5. **Feedback global:** padronizar mensagens, carregamentos, confirmações e recuperação de erros.

### Validação específica de neuroinclusão

- Fazer revisão heurística tela a tela usando os princípios acima, além dos testes WCAG/axe já existentes.
- Registrar cada problema com tela, situação, impacto cognitivo/sensorial, proposta e teste de regressão.
- Testar tarefas reais sem limite de tempo: consultar saldo, registrar receita/despesa, transferir, localizar vencimentos e criar/acompanhar uma caixinha.
- Buscar avaliação de pessoas autistas do público-alvo, respeitando diferenças individuais e sem tratar uma única avaliação como representativa de todo o espectro.
- Não declarar a interface “acessível ao autismo” apenas por aprovação automatizada. Relatar exatamente o que foi revisado e o que ainda não foi validado com usuários.

### Estado desta frente

A execução final de 21/12/2026 confirmou **19/19 testes E2E aprovados**: linguagem direta no dashboard, axe-core nas três rotas, formulários, menu Registrar, navegação por teclado e responsividade em cinco larguras (320, 360, 390, 768 e 1440 px). A configuração usa servidor Next.js isolado na porta 3100 e espera os marcadores de prontidão antes das interações. O usuário também confirmou aprovação de `npm test`, `npm run typecheck`, `npm run lint` e `npm run build`. Mesmo com os testes técnicos aprovados, eles **não validam por si só previsibilidade, carga cognitiva, linguagem, conforto sensorial ou adequação ao público autista**. Esses pontos continuam pendentes no T49.


## Base científica consultada e critérios de implementação — 21/12/2026

Esta revisão considera estudos de acessibilidade digital para adultos autistas, design participativo e avaliação empírica de interfaces. As recomendações são hipóteses fundamentadas para orientar o produto, não preferências universais.

### Evidências consideradas

1. **Raymaker et al. (2019), *Development of the AASPIRE Web Accessibility Guidelines for Autistic Web Users*, Autism in Adulthood, 1(2), 146–157. DOI: 10.1089/aut.2018.0020.** Diretrizes desenvolvidas com participação de usuários autistas e avaliadas com 170 usuários. Sustentam navegação simples e consistente, rótulos explícitos, interfaces simples, texto acompanhado por ícones/imagens coerentes e redução de elementos visuais/sonoros decorativos.
2. **Maun, Fabri & Trevorrow (2024; publicado online em 2023), *Participatory Methods to Engage Autistic People in the Design of Digital Technology: A Systematic Literature Review*, Journal of Autism and Developmental Disorders, 54, 2960–2971. DOI: 10.1007/s10803-023-06015-5.** Revisão de 18 estudos; destaca parceria com participantes autistas, estrutura e previsibilidade durante o processo, apoio individualizado e respeito às capacidades e necessidades de cada participante.
3. **Rezae et al. (2020), *The evaluation of a mobile user interface for people on the autism spectrum: An eye movement study*, International Journal of Human-Computer Studies, 142, 102462. DOI: 10.1016/j.ijhcs.2020.102462.** Estudo empírico de interface móvel; observou que texto e ícones complementares podem apoiar compreensão, enquanto combinações incoerentes podem confundir. Não justifica substituir rótulos por ícones.
4. **Assistive technology for adults on the autism spectrum: A systematic survey (2024).** Revisão de tecnologias assistivas para adultos; aponta lacunas na coleta de requisitos reais e na padronização da avaliação, reforçando que a literatura não substitui pesquisa com o público que usará o produto.
5. **From access to agency: how assistive and emerging technologies mediate self-determination in autistic adulthood (publicado online em 2025).** Estudo qualitativo com 106 adultos autistas no Chile; destaca escolhas, controle, configurações reversíveis, feedback alinhado a objetivos pessoais e respeito à privacidade e às necessidades sensoriais.

### Decisões de produto derivadas

- Usar linguagem literal, rótulos que descrevam a informação e títulos que antecipem o conteúdo.
- Manter ícones como apoio visual, com texto correspondente e semanticamente coerente.
- Preservar localização e comportamento consistentes dos controles; explicar estados e consequências.
- Reduzir texto ornamental e ruído visual sem esconder informação financeira necessária.
- Oferecer controle e possibilidade de reversão em configurações e ações relevantes.
- Não impor paleta, tamanho de fonte, densidade ou “modo autista” como solução universal.
- Priorizar testes participativos com adultos autistas de diferentes perfis de comunicação, sensoriais e de suporte.

### Primeira implementação — dashboard

- Substituída a saudação metafórica “Bom dia, vamos florescer?” por “Resumo financeiro”.
- Trocados rótulos vagos por descrições mais concretas: “Patrimônio total”, “Resumo do período”, “Ações rápidas”, “Valor reservado em caixinhas” e “Saldo disponível para organizar”.
- Ajustada a tipografia secundária do dashboard para melhorar legibilidade, evitando rótulos de 8–10 px em informações de apoio e controles. Esta é uma decisão geral de legibilidade, não uma preferência comprovada de todas as pessoas autistas.

**Commits:** ddc295cc (linguagem literal) e 08de76ab (legibilidade tipográfica).

**Validação técnica:** 19/19 testes E2E passaram; testes unitários, typecheck, lint e build também foram confirmados como aprovados pelo usuário em 21/12/2026. **Pendente:** revisar visualmente desktop e mobile e conduzir avaliação participativa. As alterações não demonstram, isoladamente, acessibilidade para todo o espectro.

### Referências

- Raymaker et al. (2019): https://doi.org/10.1089/aut.2018.0020
- Maun, Fabri & Trevorrow (2024): https://doi.org/10.1007/s10803-023-06015-5
- Rezae et al. (2020): https://doi.org/10.1016/j.ijhcs.2020.102462
- Assistive technology for adults on the autism spectrum (2024): https://pubmed.ncbi.nlm.nih.gov/38784821/
- From access to agency (2025): https://doi.org/10.1080/17483107.2025.2586641


## Registro da validação final automatizada — 21/12/2026

- `npm run test:e2e`: **19/19 aprovados** (Chromium, 1 worker).
- `npm test`: aprovado pelo usuário.
- `npm run typecheck`: aprovado pelo usuário.
- `npm run lint`: aprovado pelo usuário.
- `npm run build`: aprovado pelo usuário.
- A suíte E2E cobre linguagem direta, axe-core em dashboard/receitas/despesas, rótulos e validações de formulários, menu Registrar e retorno de foco, navegação por teclado e ausência de overflow horizontal em 320/360/390/768/1440 px.

**Ainda não concluído:** inspeção visual manual em desktop/mobile e avaliação participativa com pessoas autistas. A aprovação automatizada não deve ser apresentada como certificação de acessibilidade para pessoas autistas.


## Privacidade monetária e contextos independentes — validação técnica concluída

- O controle de visibilidade do dashboard agora mascara simultaneamente patrimônio, entradas, saídas, saldo bancário, valores reservados, saldo não alocado e valores das contas a pagar exibidos no painel. O mesmo controle restaura todos os valores.
- O seletor permite alternar entre **Pessoal** e **Empresarial**. A escolha fica salva no dispositivo e a aplicação recarrega no contexto selecionado.
- A persistência foi separada em dois bancos IndexedDB: `tangerina-financeiro` (pessoal, preservando os dados existentes) e `tangerina-financeiro-empresarial` (empresarial, inicialmente vazio). Como as telas e operações utilizam `getDatabase()`, cadastros, movimentações, caixinhas, contas a pagar, metas, relatórios e backup/importação passam a operar no banco do contexto ativo, sem misturar os registros.
- Foram atualizados testes E2E para mascaramento integral dos valores do dashboard e alternância do seletor, além de teste de persistência para comprovar que registros com o mesmo identificador permanecem isolados entre os bancos.

**Atenção:** a separação é local ao navegador/dispositivo, como o restante do Tangerina. O contexto empresarial começa sem dados e precisa ser configurado pelo usuário. A validação automatizada no Codespaces foi concluída em 21/12/2026: o teste E2E confirmou mascaramento e restauração dos valores e alternância Pessoal → Empresarial → Pessoal; o teste unitário confirmou isolamento dos bancos. A revisão visual manual e avaliação participativa permanecem pendentes.


## Atualização da validação final — 21/12/2026

Após a correção do seletor acessível no teste de alternância de contexto, o usuário executou novamente a suíte Playwright:

- `npm run test:e2e`: **19/19 aprovados** (Chromium, 1 worker).
- `npm test`: **212/212 aprovados**.
- `npm run typecheck`: aprovado.
- `npm run lint`: aprovado, zero erros e um warning conhecido de `<img>` em `components/relatorios.tsx`.
- `npm run build`: aprovado.

O teste de contexto confirma a alternância nos dois sentidos entre Pessoal e Empresarial; o teste de privacidade confirma que o controle de visibilidade oculta e revela os valores monetários do dashboard. A auditoria axe-core passou em dashboard, receitas e despesas. Os testes responsivos passaram em 320, 360, 390, 768 e 1440 px.

**Situação da T49:** validação automatizada concluída, mas a tarefa permanece em andamento até a inspeção visual manual em desktop/mobile e avaliação participativa com pessoas autistas. Não declarar conformidade integral nem acessibilidade universal com base apenas nos testes automatizados.


## Navegação acessível nas abas de relatórios — 21/12/2026

A navegação das três áreas de relatórios foi ajustada ao padrão de abas acessível:

- `ArrowLeft` e `ArrowRight` movem o foco e ativam a aba adjacente; `Home` e `End` levam à primeira e à última aba.
- Somente a aba selecionada permanece na ordem normal de tabulação (`tabIndex=0`); as demais usam `tabIndex=-1`.
- Cada aba possui `aria-controls`, e cada painel `role="tabpanel"`, `aria-labelledby` e `tabIndex=0`.
- Foi adicionado teste E2E para foco, ativação, associação entre aba e painel e navegação com as quatro teclas.

**Commits:** `7018912` (implementação) e `9b92776` (teste E2E).

**Validação pendente:** executar a suíte E2E, typecheck, lint e build no Codespaces. A correção não está considerada validada até a execução desses comandos.


## Validação das abas de relatórios — 21/12/2026

O usuário executou a bateria de validação após a implementação da navegação acessível nas abas:

- Teste específico das abas dos relatórios: aprovado.
- `npm run test:e2e`: todos os testes aprovados.
- `npm test`: aprovado.
- `npm run typecheck`: aprovado.
- `npm run lint`: aprovado.
- `npm run build`: aprovado.

A navegação por `ArrowLeft`/`ArrowRight`, `Home`/`End`, o gerenciamento de foco, a seleção da aba e a associação entre abas e painéis (`aria-controls`, `aria-labelledby` e `role="tabpanel"`) passaram na validação automatizada. A correção da logo dos relatórios com `next/image` também foi incluída antes desta execução.

**Próxima etapa:** revisar os formulários de receitas e despesas quanto a instruções, associação de mensagens de erro, clareza dos campos e preservação dos dados digitados após falhas. A revisão visual manual em desktop/mobile e a avaliação participativa com pessoas autistas continuam pendentes; portanto, a T49 permanece em andamento.


## Revisão inicial dos formulários de receita e despesa — 21/12/2026

A inspeção do código identificou oportunidades para tornar o feedback de validação mais previsível e acessível. Foram aplicados os seguintes ajustes:

- As mensagens de erro dos dois formulários recebem foco programático quando aparecem, mantendo `role="alert"` e anúncio assertivo para tecnologias assistivas.
- O formulário de receita passou a associar instruções de valor e conta aos respectivos controles por `aria-describedby`.
- Os controles de receita e despesa receberam identificadores estáveis; ícones decorativos do formulário de despesa foram marcados como ocultos para leitores de tela.
- Os testes E2E agora verificam que os dados já digitados permanecem nos campos após uma validação inválida, que o foco vai para a mensagem de erro e que as instruções dos campos estão associadas.

**Validação pendente:** executar a suíte E2E e os comandos gerais após estas alterações. Também falta revisar os fluxos de correção de erro, em especial mensagens para datas/contas indisponíveis e comportamento em leitores de tela. A alteração não substitui testes com pessoas autistas.

## Validação dos formulários — 21/12/2026

Após a revisão inicial dos formulários de receita e despesa, o usuário atualizou a branch e executou novamente as verificações no Codespaces. Resultados confirmados:

- `npm run test:e2e -- --grep "Formulário"`: **5/5 aprovados** (inclui o teste responsivo dos formulários).
- `npm run test:e2e`: **20/20 aprovados**.
- `npm test`: **212/212 aprovados**.
- `npm run typecheck`: aprovado.
- `npm run lint`: aprovado, sem erros.
- `npm run build`: compilação e geração das páginas concluídas.

Os testes dos formulários verificam rótulos associados, campos obrigatórios, exigência de conta bancária ativa para receitas, feedback para despesa sem valor positivo e ausência de rolagem horizontal em telas pequenas. A suíte completa também revalidou axe-core nas rotas de dashboard, receitas e despesas, abas dos relatórios, teclado, menu Registrar, privacidade monetária, alternância entre contextos e responsividade em 320, 360, 390, 768 e 1440 px.

O Node ainda emitiu avisos `MODULE_TYPELESS_PACKAGE_JSON` ao carregar arquivos TypeScript como módulos; eles não causaram falhas e não impediram typecheck, lint ou build.

**Situação:** validação automatizada atualizada e aprovada. Continuam pendentes a inspeção visual manual em desktop/mobile e a avaliação participativa com pessoas autistas. A T49 permanece em andamento.


## Consistência da data inicial dos movimentos — 21/12/2026

A inspeção visual e funcional dos fluxos revelou que o formulário de receita inicializava a data com `toISOString().slice(0, 10)`, que representa a data UTC, enquanto o formulário de despesa já utilizava a data local. Em fusos a oeste de UTC, durante o período entre a meia-noite UTC e a meia-noite local, a receita poderia iniciar com o dia seguinte ao dia civil do usuário.

- O formulário de receita agora usa os mesmos componentes locais de ano, mês e dia usados pelo formulário de despesa.
- Foi adicionado teste E2E com o fuso `America/Recife` e relógio fixado em `2026-12-22T02:30:00Z`; nesse instante, a data local correta ainda é `2026-12-21`.

**Validação pendente:** executar o novo teste específico e a suíte completa no Codespaces, além de typecheck, lint e build. A inspeção visual mobile e a avaliação participativa permanecem pendentes.


## Auditoria estática e correções complementares — 21/12/2026

Revisão adicional diretamente no código da branch, sem depender de capturas de tela:

- O botão de ocultar/revelar patrimônio recebeu indicador de foco branco com contorno externo sobre a superfície verde-escura, para não depender do token verde que se confundia com o fundo.
- Os textos de apoio do dashboard que estavam abaixo de 10 px foram revisados nos pontos de período, legenda do patrimônio e indicadores; textos pequenos restantes de navegação e metadados não foram alterados indiscriminadamente para evitar quebra de layout.
- Removido o autofocus dos campos de descrição de receita e despesa para não abrir o teclado virtual nem deslocar o foco sem solicitação da pessoa.
- Formulários passaram a identificar o campo que causou erro de validação, aplicar aria-invalid e aria-errormessage no controle correspondente e associar a instrução de valor ao erro quando aplicável. Mensagens gerais de carregamento continuam como alertas sem marcar campos incorretamente.
- Adicionados testes E2E para ausência de autofocus, associação de erro ao campo e foco visível no controle de privacidade monetária.

**Validação pendente:** executar no Codespaces a suíte E2E, testes unitários, typecheck, lint e build. A revisão visual real e a avaliação participativa com pessoas autistas continuam pendentes; a T49 permanece em andamento.


## Ajuste de legibilidade da navegação e metadados — 21/12/2026

A revisão estática identificou rótulos de 8 px na navegação inferior e textos auxiliares entre 8 e 10 px em alguns componentes compactos. Para reduzir esforço de leitura sem ampliar indiscriminadamente toda a interface:

- Rótulos da navegação inferior (links e ação Registrar) passam a usar 12 px, altura mínima de 48 px, quebra de linha permitida e alinhamento central.
- Textos auxiliares do menu Registrar, seletor de contexto e resumo de vencimentos passam a usar pelo menos 11 px, com entrelinha explícita.
- O ajuste foi concentrado nos componentes com texto excessivamente pequeno; valores financeiros, títulos e hierarquia visual foram preservados.

**Validação pendente:** executar E2E, testes unitários, typecheck, lint e build no Codespaces após o ajuste. A inspeção visual em larguras pequenas continua necessária para confirmar que os rótulos não se sobrepõem nem causam overflow. O ajuste tipográfico não substitui avaliação com pessoas autistas.


## Correção de escopo dos seletores e regressão responsiva — 21/12/2026

A revisão dos seletores identificou que `.bottom-nav a` também alcançava os links internos do menu Registrar. Isso poderia aplicar a altura e a tipografia da navegação fixa aos cartões de Receita, Despesa e Transferência. A regra foi restringida aos filhos diretos de `.bottom-nav-inner`; as opções do menu receberam explicitamente altura mínima de 66 px, texto alinhado à esquerda e quebra de linha normal.

Foram adicionados testes E2E para conferir os cinco itens da navegação em 320, 360 e 390 px (fonte de 12 px, altura mínima, ausência de sobreposição e de overflow horizontal), além da altura e alinhamento das três opções do menu Registrar.

**Validação pendente:** os novos testes ainda precisam ser executados no Codespaces, junto com E2E completo, testes unitários, typecheck, lint e build. A captura/inspeção visual real continua pendente porque o preview Vercel está protegido por SSO; a avaliação participativa com pessoas autistas também permanece necessária.


## Validação técnica da correção responsiva — 21/12/2026

Validação executada pelo usuário no Codespaces após os commits de correção:

- Teste específico da navegação inferior: **1/1 aprovado**.
- Testes do menu Registrar (incluindo regressões anteriores): **3/3 aprovados**.
- Suíte E2E completa: **24/24 aprovados**.
- Testes unitários: **212/212 aprovados**.
- TypeScript (tsc --noEmit): aprovado.
- ESLint: aprovado, sem erros.
- Build de produção Next.js 16.4.6: aprovado; 22 rotas geradas.

A cobertura responsiva inclui a navegação em 320, 360 e 390 px, sem sobreposição ou overflow horizontal, e a preservação das dimensões/alinhamento das opções do menu Registrar. A responsividade geral do dashboard também possui cobertura E2E em 320, 360, 390, 768 e 1440 px.

O Node exibiu avisos MODULE_TYPELESS_PACKAGE_JSON durante os testes; não houve falhas e os avisos não impediram a execução.

**Status:** validação técnica desta rodada concluída. Permanecem pendentes a inspeção visual manual em dispositivos/tamanhos reais e a avaliação participativa com pessoas autistas. A aprovação automatizada não equivale a certificação de acessibilidade nem comprova adequação universal.

## Teclado no seletor de contexto financeiro — 21/12/2026

A auditoria do fluxo identificou que a tecla Escape era tratada apenas quando o foco permanecia no botão que abre o seletor. Ao navegar para as opções Pessoal ou Empresarial, o evento não era tratado pelo acionador.

A correção moveu o tratamento para o contêiner do seletor: Escape agora fecha o painel independentemente de qual controle interno esteja focado e devolve o foco ao botão que o abriu. Foi adicionado um teste E2E que foca a opção Empresarial, pressiona Escape e verifica fechamento do painel, retorno do foco e atualização de aria-expanded.

**Validação pendente:** executar o novo teste, a suíte E2E completa, testes unitários, typecheck, lint e build no Codespaces. A inspeção visual manual e a avaliação participativa continuam pendentes.

## Legibilidade da tela de entrada e teclado no seletor — 21/12/2026

Na continuidade da auditoria estática, foram identificados dois detalhes adicionais:

- O rodapé institucional da tela de entrada estava em 8 px e a nota de privacidade em 10 px. Ambos foram elevados para 11 px, com entrelinha explícita e espaçamento entre letras ajustado para reduzir risco de quebra em telas estreitas.
- O texto auxiliar “VISÃO GERAL” do dashboard foi elevado para 11 px, mantendo a hierarquia de título e conteúdo.

Além do teste de Escape no seletor de contexto, foi adicionado um teste E2E para conferir os tamanhos calculados desses textos na entrada e no dashboard.

**Validação pendente:** executar os dois novos testes, E2E completo, testes unitários, typecheck, lint e build no Codespaces. Não foi feita inspeção visual nesta etapa; a avaliação visual manual e a avaliação participativa continuam pendentes.

## Validação técnica das correções complementares — 21/12/2026

Validação executada pelo usuário no Codespaces após a correção do seletor de contexto e os ajustes tipográficos:

- Teste do seletor de contexto (Escape, fechamento e retorno de foco): **1/1 aprovado**.
- Teste dos textos auxiliares da entrada e do dashboard: **1/1 aprovado**.
- Suíte E2E completa: **26/26 aprovados**.
- Testes unitários: **212/212 aprovados**.
- TypeScript (tsc --noEmit): aprovado.
- ESLint: aprovado, sem erros.
- Build de produção Next.js 16.4.6: aprovado; 22 rotas geradas.

Os avisos MODULE_TYPELESS_PACKAGE_JSON do Node continuaram aparecendo durante os testes, sem falhas associadas. A mensagem do fake-indexeddb sobre fechamento do banco durante a limpeza também não impediu os testes.

**Status:** validação técnica automatizada concluída para esta rodada. A inspeção visual manual foi deliberadamente deixada para uma etapa posterior, conforme combinado. A avaliação participativa com pessoas autistas também permanece pendente; portanto, T49 continua em andamento e não deve ser marcada como concluída.


## Auditoria técnica complementar — 21/12/2026

A revisão estática do formulário de despesas identificou uma condição de corrida lógica no tratamento dos erros: o bloco `catch` consultava o estado React anterior (`campoComErro`) após a validação já ter solicitado uma atualização. Em erros de descrição, categoria ou conta, isso podia marcar incorretamente o campo Valor como inválido.

Correção aplicada em `app/components/registrar-despesa.tsx`:

- O campo inválido é mantido em uma variável local durante a validação síncrona e aplicado ao estado no `catch`, sem depender de uma atualização assíncrona do React.
- A origem do pagamento agora associa a mensagem de erro por `aria-describedby`, além de `aria-invalid` e `aria-errormessage`.

Foram adicionados testes E2E para erros de descrição, categoria e origem da conta/carteira, incluindo a verificação de que o campo Valor não seja marcado indevidamente. **Validação pendente:** os novos testes e as suítes completas ainda precisam ser executados no Codespaces. Esta correção não altera regras financeiras nem fluxo de confirmação.


## Validação da correção de associação de erros — 21/12/2026

O usuário executou os testes no Codespaces após a correção do formulário de despesas:

- Teste de associação de erros de descrição e categoria: **1/1 aprovado**.
- Teste de associação do erro de origem ao seletor de conta/carteira: **1/1 aprovado**.
- Suíte E2E completa: **28/28 aprovados**.
- Testes unitários: **212/212 aprovados**.
- `npm run typecheck`: aprovado.
- `npm run lint`: aprovado, sem erros.
- `npm run build`: aprovado; 22 rotas geradas.

Os avisos `MODULE_TYPELESS_PACKAGE_JSON` do Node e a mensagem do fake-indexeddb sobre fechamento de conexão apareceram durante os testes, mas não causaram falhas. A validação confirma que os erros de descrição, categoria e origem são associados aos respectivos controles e que o campo Valor não é marcado incorretamente nesses cenários.

**Situação:** validação automatizada atualizada e aprovada. Permanecem pendentes a inspeção visual manual em desktop/mobile e a avaliação participativa com pessoas autistas. A T49 continua em andamento; não declarar acessibilidade plena com base apenas nos testes automatizados.

## Nome acessível no diálogo de regra da caixinha — 21/12/2026

A revisão dos fluxos de caixinhas identificou que o diálogo de criação/edição de regra tinha `role="dialog"` e `aria-modal="true"`, mas não possuía nome acessível associado ao título. Leitores de tela poderiam anunciar apenas “diálogo”, sem identificar sua finalidade.

Correção aplicada em `app/components/caixinha-detalhe.tsx`: o diálogo agora referencia o título “Nova regra” ou “Editar regra” por meio de `aria-labelledby`.

Foi adicionado teste E2E que abre uma caixinha, aciona “Adicionar” e verifica o diálogo pelo nome acessível.

**Validação pendente:** executar o novo teste E2E, a suíte completa, testes unitários, typecheck, lint e build no Codespaces. A inspeção visual manual e a avaliação participativa continuam pendentes.


## Validação completa após correção do diálogo de caixinha — 21/12/2026

O usuário executou novamente todas as verificações no Codespaces após corrigir o teste E2E do diálogo de regra da caixinha:

- Teste do diálogo de regra da caixinha: **1/1 aprovado**.
- Suíte Playwright completa: **29/29 aprovados** (Chromium, 1 worker).
- Testes unitários: **212/212 aprovados**.
- `npm run typecheck`: aprovado.
- `npm run lint`: aprovado, sem erros.
- `npm run build`: aprovado; compilação de produção e geração das 22 rotas concluídas.

A suíte E2E inclui a verificação de nome acessível do diálogo, axe-core nas rotas de dashboard/receitas/despesas, navegação por teclado, formulários e responsividade. Os avisos `MODULE_TYPELESS_PACKAGE_JSON` emitidos pelo Node durante os testes não causaram falhas.

**Situação da T49:** validação técnica automatizada concluída nesta rodada. Permanecem pendentes a inspeção visual manual em desktop/mobile e a avaliação participativa com pessoas autistas. A tarefa continua em andamento; os resultados automatizados não certificam acessibilidade universal nem substituem avaliação com usuários.

## Validação do gerenciamento de foco dos diálogos — 21/12/2026

Após a remoção do foco automático dos campos de cadastro de contas a pagar e retirada de caixinha, foi centralizado o gerenciamento de foco dos diálogos no hook `app/hooks/use-dialog-focus.ts`. A implementação posiciona o foco inicial no contêiner do diálogo, mantém a navegação por Tab/Shift+Tab dentro dele, fecha com Escape quando permitido e devolve o foco ao acionador ao fechar. Durante operações de salvamento, o fechamento por Escape é bloqueado para evitar interromper uma ação em andamento.

O hook foi aplicado aos diálogos de contas a pagar, caixinhas, transferências, contas bancárias e conciliação. Foram adicionados testes E2E para foco inicial, contenção por teclado, Escape e retorno do foco nos fluxos cobertos.

**Validação confirmada pelo usuário em 21/12/2026:** `npm run test:e2e`, `npm test` (212 testes), `npm run typecheck`, `npm run lint` e `npm run build` passaram após a correção de nulabilidade do hook (commit `d5c0d5d`). A validação confirma os comandos executados, mas não substitui a inspeção visual manual nem a avaliação participativa.

**Pendências da T49:** inspeção visual manual em desktop e mobile e avaliação participativa com pessoas autistas. A tarefa permanece em andamento.


## Validação ampliada do gerenciamento de foco — 21/12/2026

Após a correção de tipagem do hook e os ajustes no fluxo de cadastro de regras de distribuição, o usuário executou novamente a validação completa no Codespaces:

- Teste específico de cadastro de regra: **1/1 aprovado**; confirma foco inicial no diálogo, ausência de foco automático no campo e retorno ao acionador após Escape.
- Suíte Playwright completa: **33/33 aprovados** (Chromium, 1 worker).
- Testes unitários: **212/212 aprovados**.
- `npm run typecheck`: aprovado.
- `npm run lint`: aprovado, sem erros.
- `npm run build`: aprovado; compilação de produção e geração das 22 rotas concluídas.

A suíte inclui verificações de foco inicial, contenção por Tab/Shift+Tab, recuperação de foco, fechamento por Escape, diálogos de caixinhas e contas a pagar, formulários, axe-core e responsividade. Os avisos `MODULE_TYPELESS_PACKAGE_JSON` e mensagens de encerramento de conexões do IndexedDB ocorreram sem falhas nos testes.

**Situação da T49:** validação automatizada desta rodada aprovada. Permanecem pendentes a inspeção visual manual em desktop/mobile e a avaliação participativa com pessoas autistas. A tarefa segue em andamento; aprovação automatizada não equivale a certificação nem comprova adequação universal.


## Validação dos diálogos de transferência bancária e conciliação — 21/12/2026

Foi adicionado um teste E2E específico para os fluxos de transferência entre contas bancárias e conciliação. O cenário verifica o cadastro das contas sem deslocamento automático do foco, o foco inicial no contêiner de cada diálogo e a devolução do foco ao respectivo acionador após o fechamento por Escape.

**Validação confirmada pelo usuário no Codespaces em 21/12/2026:**

- Teste focado de transferência bancária e conciliação: **1/1 aprovado**.
- Suíte Playwright completa: **34/34 aprovados**.
- Testes unitários: **212/212 aprovados**.
- `npm run typecheck`: aprovado.
- `npm run lint`: aprovado, sem erros.
- `npm run build`: aprovado; 22 rotas geradas.

Os avisos `MODULE_TYPELESS_PACKAGE_JSON` do Node e as mensagens do IndexedDB durante a limpeza apareceram sem provocar falhas. Esta rodada confirma os comportamentos cobertos pelos testes, mas não substitui inspeção visual manual nem avaliação participativa com pessoas autistas.

**Pendências da T49:** inspeção visual manual em desktop/mobile e avaliação participativa com pessoas autistas. A tarefa permanece em andamento.


## Validação da transferência entre caixinhas — 21/12/2026

O teste E2E existente de diálogos de caixinha foi ampliado para cobrir também a transferência entre caixinhas: foco inicial no contêiner, ausência de foco automático no primeiro campo, fechamento por Escape e retorno do foco ao botão acionador.

O usuário confirmou que todos os comandos de validação passaram no Codespaces após essa alteração: teste focado, suíte E2E completa, testes unitários, typecheck, lint e build. A cobertura passa a incluir esse diálogo no fluxo automatizado de gerenciamento de foco. Esta confirmação não substitui inspeção visual nem avaliação participativa com pessoas autistas.

**Pendências da T49:** inspeção visual manual em desktop/mobile e avaliação participativa com pessoas autistas. A tarefa permanece em andamento.


## Cobertura de foco em detalhes e auditoria de contas a pagar — 21/12/2026

Foi adicionado um teste E2E para os diálogos de detalhes de uma conta a pagar e de auditoria geral. O cenário verifica foco inicial no diálogo, fechamento por Escape e restauração do foco ao acionador em ambos os casos.

**Validação confirmada pelo usuário no Codespaces:** teste específico 1/1; suíte Playwright completa 35/35; testes unitários 212/212; `npm run typecheck`, `npm run lint` e `npm run build` aprovados (22 rotas). O lint terminou sem erros. Avisos de módulo ESM do Node e mensagens de encerramento de conexões IndexedDB apareceram durante os testes, sem falhas.

**Situação:** esta rodada amplia a cobertura automatizada de gerenciamento de foco. Inspeção visual manual em desktop/mobile e avaliação participativa com pessoas autistas continuam pendentes; T49 permanece em andamento.

## Cobertura adicional — foco no cadastro de conta bancária — 21/12/2026

Foi acrescentado um teste E2E em `app/e2e/acessibilidade.spec.ts` para o diálogo **Nova conta**, na rota `/contas`. O cenário verifica que, ao abrir o cadastro, o foco inicial permanece no contêiner do diálogo e não salta diretamente para o campo “Nome da conta”; ao pressionar Escape, o diálogo fecha e o foco retorna ao botão “Adicionar conta”.

**Validação:** o usuário confirmou que todos os comandos solicitados após a atualização passaram: teste E2E específico do cadastro de conta bancária, suíte E2E completa, testes unitários, typecheck, lint e build. As contagens individuais não foram informadas nesta confirmação e, por isso, não são registradas aqui.

**Situação:** a cobertura automatizada dos diálogos foi ampliada. Continuam pendentes a inspeção visual manual em desktop/mobile e a avaliação participativa com pessoas autistas. A T49 permanece em andamento.

## Cobertura de foco na central de transferências — 21/12/2026

Foi adicionado um teste E2E dedicado à rota `/transferencias`, acionando “Nova transferência”. O cenário confirma que o foco inicial fica no contêiner “Transferir entre caixinhas”, não salta para o primeiro campo e, ao pressionar Escape, o diálogo fecha e o foco retorna ao botão acionador.

**Validação confirmada pelo usuário no Codespaces em 21/12/2026:**
- Teste focado da central de transferências: **1/1 aprovado**.
- Suíte E2E completa: **37/37 aprovados**.
- Testes unitários: **212/212 aprovados**.
- `npm run typecheck`, `npm run lint` e `npm run build`: aprovados; build gerou 22 rotas.

Os avisos de reinterpretação ESM do Node e de fechamento de conexões do IndexedDB durante os testes não causaram falhas. A cobertura automatizada não substitui inspeção visual nem avaliação com usuários autistas.

## Validação de diálogos de caixinha — 21/12/2026

Foi adicionado um teste E2E para o fluxo de retirada de valor em uma caixinha. O cenário cria uma caixinha de teste, abre o diálogo “Retirar da caixinha”, confirma que o foco inicial permanece no contêiner (sem saltar diretamente para o campo de valor) e verifica que Escape fecha o diálogo e devolve o foco ao botão “Retirar valor”.

**Validação confirmada pelo usuário no Codespaces em 21/12/2026:**

- Teste focado de retirada: **1/1 aprovado**.
- Suíte Playwright completa: **38/38 aprovados**.
- Testes unitários: **212/212 aprovados**.
- npm run typecheck: aprovado.
- npm run lint: aprovado, sem erros.
- npm run build: aprovado; 22 rotas geradas.

Os avisos MODULE_TYPELESS_PACKAGE_JSON e as mensagens de encerramento de conexões do IndexedDB de teste não causaram falhas. A cobertura de foco de diálogos inclui agora também a retirada manual de caixinha.

**T49 permanece em andamento:** inspeção visual manual em desktop/mobile e avaliação participativa com pessoas autistas continuam pendentes. A aprovação automatizada não equivale a validação de usabilidade neuroinclusiva nem a certificação de acessibilidade universal.

## Contenção de foco no alerta de cancelamento de transferência — 21/12/2026

O teste E2E de edição e cancelamento de transferência foi ampliado para verificar a navegação por teclado no `alertdialog` de confirmação. Além de validar o foco inicial no diálogo e o retorno ao botão acionador após Escape, o cenário percorre os controles com Tab e Shift+Tab e confirma que o foco permanece dentro do alerta, alternando entre “Voltar” e “Continuar”.

**Validação confirmada pelo usuário no Codespaces:** todos os comandos da rodada passaram: teste E2E focado, suíte Playwright completa, `npm test`, `npm run typecheck`, `npm run lint` e `npm run build`. As contagens desta execução não foram informadas; não são inferidas a partir da rodada anterior.

A cobertura automatizada de diálogos agora inclui também a contenção de foco na confirmação de cancelamento de transferência. **T49 permanece em andamento:** inspeção visual manual em desktop/mobile e avaliação participativa com pessoas autistas continuam pendentes. A aprovação automatizada não comprova adequação neuroinclusiva universal.


## Confirmação de cancelamento com saldo negativo — 21/12/2026

A confirmação de cancelamento de transferência possui uma segunda etapa quando a reversão deixaria a caixinha de destino com saldo negativo. Foi ajustado o gerenciamento de foco para devolver o foco ao contêiner do mesmo `alertdialog` ao entrar nessa etapa, sem depender de uma nova abertura do diálogo.

O teste E2E cobre o fluxo completo: cria duas caixinhas, transfere valor, realiza uma retirada parcial no destino e tenta cancelar a transferência. Na segunda confirmação, verifica foco no diálogo, navegação por `Tab` e `Shift+Tab`, contenção do foco, fechamento por Escape e retorno ao acionador.

**Validação confirmada pelo usuário no Codespaces em 21/12/2026:**
- Teste focado de edição e cancelamento de transferência: **1/1 aprovado**.
- Suíte Playwright completa: **39/39 aprovados**.
- Testes unitários: **212/212 aprovados**.
- `npm run typecheck`: aprovado.
- `npm run lint`: aprovado.
- `npm run build`: aprovado; 22 rotas geradas.

Os avisos `MODULE_TYPELESS_PACKAGE_JSON` do Node e as mensagens de encerramento de conexões do IndexedDB ocorreram sem falhas. **T49 permanece em andamento:** inspeção visual manual em desktop/mobile e avaliação participativa com pessoas autistas continuam pendentes. A aprovação automatizada não substitui avaliação de usabilidade nem comprova adequação neuroinclusiva universal.

## Auditoria de overflow horizontal — 21/12/2026

Adicionado teste E2E cobrindo dashboard, receitas, despesas, caixinhas e relatórios em larguras de 320, 360, 390, 768 e 1024 px. O teste compara a largura de rolagem do documento e do corpo com a largura útil do viewport, detectando overflow horizontal.

**Validação confirmada pelo usuário no Codespaces em 21/12/2026:**
- Testes relacionados à rolagem horizontal: **7/7 aprovados** (inclui os testes responsivos já existentes).
- Suíte Playwright completa: **40/40 aprovados**.
- Testes unitários: **212/212 aprovados**.
- `npm run typecheck`: aprovado.
- `npm run lint`: aprovado.
- `npm run build`: aprovado; 22 rotas geradas.

A cobertura automatizada não substitui inspeção visual manual nem avaliação participativa com pessoas autistas. **T49 permanece em andamento**, com essas duas etapas pendentes.



## Auditoria de linguagem dos indicadores financeiros — 21/12/2026

A revisão dos relatórios identificou que os indicadores de saúde financeira apresentavam apenas nomes resumidos e fórmulas matemáticas (“Despesas ÷ receitas”, “Resultado ÷ receitas” e “Receitas ÷ despesas”). Essa apresentação exigia que a pessoa interpretasse a fórmula para entender o significado do percentual ou da razão.

A interface e o documento PDF passaram a usar descrições diretas:
- **Receitas usadas em despesas:** quanto das receitas foi usado para pagar despesas.
- **Resultado após despesas:** quanto das receitas restou depois das despesas; o resultado pode ser negativo.
- **Cobertura das despesas:** quantas vezes as receitas cobrem as despesas.

Os cálculos e os valores não foram alterados; a mudança é exclusivamente explicativa. O kicker redundante “VISÃO GERAL” na seção “Resumo do período” do dashboard foi substituído por “MOVIMENTAÇÕES”, que identifica melhor o conteúdo da seção.

Foi adicionado teste E2E para garantir que os três indicadores exibam seus nomes e explicações. **Validação pendente:** o usuário ainda precisa executar o teste novo e a suíte completa, além de typecheck, lint e build. A inspeção visual manual e a avaliação participativa continuam pendentes.


## Auditoria de instruções na edição de transferências — 21/12/2026

Na edição de uma transferência entre caixinhas, o campo de origem permanece bloqueado para preservar a integridade do registro. A interface não explicava por que o campo estava desabilitado nem como proceder caso a pessoa quisesse usar outra origem.

Foi adicionada uma orientação junto ao campo: a origem não pode ser alterada durante a edição; para usar outra origem, é necessário cancelar a transferência e criar uma nova. A orientação também foi associada ao seletor por `aria-describedby`, para ser anunciada por tecnologias assistivas.

Teste E2E existente de edição/cancelamento ampliado para verificar a presença da orientação e a associação acessível. **Validação confirmada no Codespaces em 21/12/2026:** teste específico 1/1 aprovado; suíte Playwright 41/41; testes unitários 212/212; `npm run typecheck`, `npm run lint` e `npm run build` aprovados (22 rotas). Os avisos `MODULE_TYPELESS_PACKAGE_JSON` e mensagens de encerramento de conexões do IndexedDB ocorreram sem falhas. A correção está validada tecnicamente; inspeção visual manual e avaliação participativa continuam pendentes.


## Validação integrada após orientação na edição de transferências — 21/12/2026

Execução confirmada pelo usuário no Codespaces após atualizar a branch `feat/t49-acessibilidade-responsividade`:

- Teste específico `edição e cancelamento de transferência devolvem o foco ao acionador do menu`: **1/1 aprovado**.
- `npm run test:e2e`: **41/41 aprovados**.
- `npm test`: **212/212 aprovados**.
- `npm run typecheck`: aprovado.
- `npm run lint`: aprovado, sem erros.
- `npm run build`: aprovado; 22 rotas geradas.

A validação cobre a orientação visível do campo de origem bloqueado durante a edição e sua associação por `aria-describedby`, além dos cenários anteriores de foco, teclado, acessibilidade automatizada e responsividade. Os avisos `MODULE_TYPELESS_PACKAGE_JSON` e mensagens do IndexedDB não impediram a aprovação.

**Situação da T49:** validação automatizada atualizada e aprovada. A tarefa permanece em andamento até a inspeção visual manual em desktop/mobile e a avaliação participativa com pessoas autistas. Os testes automatizados não equivalem a certificação de acessibilidade para pessoas autistas.


## Semântica dos cartões de contas a pagar — 21/12/2026

A auditoria identificou cartões de contas a pagar com `role="button"` envolvendo links, botões e elementos expansíveis. Essa combinação cria controles interativos aninhados e pode tornar a navegação por teclado e a interpretação por leitores de tela ambíguas.

A estrutura foi corrigida: os cartões e itens de recorrência agora são artigos sem comportamento interativo próprio; a abertura dos detalhes ocorre por botões explícitos “Ver detalhes”, com nomes acessíveis por conta/ocorrência. Links de pagamento, edição, cancelamento e expansão das ocorrências permanecem controles independentes. Foi atualizado o teste E2E de foco para confirmar que o cartão não se anuncia como botão e que o acionador explícito abre os detalhes pelo teclado.

**Validação confirmada pelo usuário no Codespaces em 21/12/2026:** teste focado de detalhes/auditoria de contas a pagar aprovado; suíte Playwright completa 41/41; testes unitários 212/212; `npm run typecheck`, `npm run lint` e `npm run build` aprovados. A correção semântica está validada tecnicamente. A inspeção visual manual desktop/mobile e a avaliação participativa com pessoas autistas continuam pendentes; a T49 permanece em andamento.


## Auditoria de legibilidade visual dos relatórios — 21/12/2026

A inspeção estática do CSS encontrou textos auxiliares entre 9 e 10 px em vários cartões e gráficos, além de abas com 9 px em telas estreitas e controles de paginação com apenas 30 px. Isso reduzia a legibilidade e deixava alvos de toque abaixo da referência mínima de 44 px usada no restante da interface.

Ajustes aplicados: textos auxiliares dos relatórios elevados para pelo menos 11 px; abas, seletores e campos de período com altura mínima de 44 px; controles de paginação ampliados para 44 × 44 px. Foi adicionado teste E2E em 320, 360, 390, 768 e 1280 px para verificar tipografia, dimensões dos controles e ausência de rolagem horizontal.

**Validação pendente no Codespaces.** Esta é uma auditoria estática de estilos e uma verificação automatizada planejada; ainda não equivale à inspeção visual manual em navegador real nem à avaliação participativa com pessoas autistas. T49 permanece em andamento.


## Validação da legibilidade e dos alvos de toque dos relatórios — 21/12/2026

O usuário confirmou que todos os comandos executados no Codespaces após os ajustes passaram: teste E2E específico de legibilidade/alvos de toque, suíte E2E completa, testes unitários, typecheck, lint e build. As contagens desta execução não foram fornecidas e, portanto, não são registradas aqui.

A validação automatizada cobre as larguras de 320, 360, 390, 768 e 1280 px, verificando tamanho mínimo de texto nas abas, altura dos controles de período e paginação e ausência de rolagem horizontal. Os textos auxiliares dos relatórios permanecem com mínimo de 11 px e os controles ajustados com mínimo de 44 px.

**Situação da T49:** esta rodada técnica está aprovada. A tarefa permanece em andamento até a inspeção visual manual em desktop/mobile e a avaliação participativa com pessoas autistas. A aprovação automatizada não equivale a certificação de acessibilidade nem substitui testes com usuários.


## Anúncios acessíveis de carregamento — 21/12/2026

A auditoria dos estados de carregamento identificou mensagens visíveis sem semântica explícita de região de status. No dashboard, o estado textual do saldo agora usa `role="status"`, `aria-live="polite"` e `aria-atomic="true"`. Na página de contas a pagar, os estados de carregamento dos compromissos e da auditoria também foram identificados como regiões de status, para que tecnologias assistivas possam anunciá-los sem interromper a leitura atual.

Foi adicionado teste E2E que verifica o anúncio acessível do estado do saldo e sua atualização após o carregamento. O usuário confirmou que todos os comandos executados no Codespaces passaram: teste E2E específico, suíte completa, testes unitários, typecheck, lint e build. As contagens desta execução não foram informadas e não são inferidas.

**Situação da T49:** esta rodada está validada tecnicamente. Permanecem pendentes a inspeção visual manual em desktop/mobile, a verificação manual de zoom de 200% e a avaliação participativa com pessoas autistas. A aprovação automatizada não representa certificação nem garante adequação universal.

## Validação de layout em larguras equivalentes a zoom de 200% — 21/12/2026

Foi adicionado e executado o teste E2E `telas principais permanecem utilizáveis em larguras equivalentes a zoom de 200%`. O cenário cobre dashboard, receitas, despesas, caixinhas, contas a pagar e relatórios em viewports de 512 px e 640 px, verificando a largura do documento e do conteúdo principal para detectar overflow horizontal.

**Validação confirmada pelo usuário no Codespaces em 21/12/2026:** o teste específico de zoom equivalente passou; a suíte E2E completa, os testes unitários, `npm run typecheck`, `npm run lint` e `npm run build` também foram confirmados como aprovados. As contagens desta execução não foram informadas e não são inferidas.

**Limite:** viewports estreitos simulam a área útil aproximada que pode resultar do zoom de 200%, mas não substituem a verificação manual com zoom real do navegador, incluindo leitura, foco, operação dos controles e comportamento das páginas. Permanecem pendentes a inspeção visual manual em desktop/mobile, o teste manual com zoom real de 200% e a avaliação participativa com pessoas autistas. A T49 continua em andamento.

## Anúncio acessível do recálculo da evolução da caixinha — 21/12/2026

A auditoria dos estados assíncronos identificou que a mensagem “Calculando evolução…” aparecia visualmente quando o usuário alterava o período, mas não era exposta como região de status. O texto agora usa `role="status"`, `aria-live="polite"` e `aria-atomic="true"`, permitindo que tecnologias assistivas anunciem o recálculo sem interromper a leitura.

Foi adicionado teste E2E que cria uma caixinha, abre sua evolução, altera o período e verifica a região de status, seus atributos ARIA e o retorno ao histórico mensal após o carregamento.

**Commits:** `04c519c` (componente) e `e43fa67` (teste E2E).

**Validação pendente:** o usuário ainda precisa executar o teste focado e as suítes completas no Codespaces. Até essa confirmação, a correção está implementada, mas não é considerada validada. Permanecem pendentes também inspeção visual manual desktop/mobile, zoom real de 200% e avaliação participativa com pessoas autistas.

## Padronização das regiões de status de carregamento — 21/12/2026

A auditoria ampliada dos estados assíncronos encontrou mensagens e contêineres que já usavam `aria-live="polite"`, mas não tinham papel explícito de status ou atualização atômica. Foram padronizados `role="status"`, `aria-live="polite"` e `aria-atomic="true"` nos estados de carregamento de contas bancárias, edição de conta, caixinhas, transferências, movimentações, revisão de distribuição de receitas/despesas e confirmação de receita/despesa. O componente compartilhado `SeedLoading` também passou a anunciar o conteúdo de forma atômica.

A mensagem de recálculo da evolução da caixinha recebeu a mesma semântica e um teste E2E específico para mudança do período.

**Commits principais:** `04c519c`, `e43fa67`, `c3d06f0`, `f916075`, `ac7d0b8`, `ed6cc6a`, `5a94515`, `d031ca7`, `76876b8`, `b1df4dd`, `a54885c` e `bb1dc8e`.

**Validação pendente:** executar o teste focado de evolução da caixinha, suíte E2E, testes unitários, typecheck, lint e build no Codespaces. As alterações de semântica dos estados foram implementadas, mas ainda não devem ser consideradas aprovadas até a execução. A inspeção visual, zoom real de 200% e avaliação participativa também continuam pendentes.


## Validação da região de status da evolução da caixinha — 21/12/2026

A primeira versão do teste dependia de capturar uma mensagem transitória e falhou de forma intermitente. A região foi ajustada para permanecer disponível às tecnologias assistivas, anunciando o início do recálculo e sua conclusão. O teste E2E agora observa a mutação da região viva e confirma tanto o anúncio de carregamento quanto a mensagem final, sem depender de uma captura visual em uma janela de tempo curta.

**Validação confirmada pelo usuário no Codespaces em 21/12/2026:** teste específico 1/1; suíte E2E 45/45; testes unitários 212/212; typecheck, lint e build aprovados (22 rotas). Avisos MODULE_TYPELESS_PACKAGE_JSON e mensagens de encerramento de conexões do IndexedDB não causaram falhas.

A correção e a suíte automatizada desta rodada estão aprovadas. A T49 permanece em andamento até inspeção visual manual em desktop/mobile, verificação com zoom real de 200% e avaliação participativa com pessoas autistas. Testes automatizados não substituem essas avaliações nem representam certificação de acessibilidade.


## Ampliação da auditoria automatizada axe-core — 21/12/2026

A cobertura automatizada de axe-core, que antes verificava dashboard, receitas e despesas, foi ampliada para incluir também caixinhas, contas bancárias, contas a pagar, relatórios e transferências. A auditoria verifica violações WCAG 2.0/2.1 níveis A e AA e falha para impactos críticos ou sérios. Esta ampliação aumenta a cobertura das telas principais, mas não substitui testes de teclado, inspeção visual, tecnologias assistivas ou avaliação participativa.

**Validação pendente:** executar a suíte E2E ampliada no Codespaces. Se forem encontradas violações críticas ou sérias, corrigir antes de considerar esta etapa aprovada.


## Resultado da auditoria axe-core nas oito rotas — 21/12/2026

O usuário executou a auditoria focada nas oito rotas. Dashboard, receitas, caixinhas, contas, contas a pagar, relatórios e transferências passaram na primeira execução. A rota `/despesas` apresentou um erro transitório de encerramento do contexto do Playwright (`ENOENT` ao acessar um artefato temporário de screencast), sem mensagem de violação axe-core. O teste isolado de `/despesas` foi repetido e passou (1/1). A rota `/relatorios` também passou após os ajustes de contraste.

**Resultado:** as oito rotas passaram na auditoria axe-core, considerando a repetição isolada de `/despesas`. A suíte E2E completa não foi repetida nesta rodada para evitar executar novamente os 50 cenários; permanece necessária uma única validação integrada final antes do encerramento da T49. A próxima verificação direcionada é o teste de anúncio do recálculo da evolução da caixinha. Inspeção visual manual desktop/mobile, zoom real de 200% e avaliação participativa com pessoas autistas continuam pendentes.

## Validação dos estados dinâmicos adicionais — 21/12/2026

O estado dos dados de demonstração em **Mais opções** recebeu `role="status"`, `aria-live="polite"` e `aria-atomic="true"`, com teste E2E específico. O usuário confirmou aprovação do teste focado (1/1).

O resumo da distribuição de despesas, que atualiza os valores distribuído e não alocado conforme as caixinhas e valores selecionados, também recebeu a semântica completa de região de status. Foi adicionado teste E2E que valida o papel, o modo de anúncio e a presença dos dois totais. O usuário confirmou que o teste focado passou.

**Commits:** `6c163a0` e `2b97e51` (dados de demonstração); `5cff297` e `e8afa46` (resumo da distribuição de despesas).

**Resultado:** os dois testes direcionados desta rodada foram aprovados. A padronização amplia a cobertura dos anúncios de estados dinâmicos; não foi executada novamente a suíte E2E completa. Permanecem pendentes a validação integrada final, inspeção visual manual desktop/mobile, verificação manual com zoom real de 200% e avaliação participativa com pessoas autistas. A T49 continua em andamento.

## Anúncio atômico do patrimônio total — 21/12/2026

A região dinâmica do patrimônio total no dashboard já utilizava `aria-live="polite"`, mas não tinha `aria-atomic="true"`. A propriedade foi adicionada para que tecnologias assistivas recebam o conteúdo completo quando o valor for atualizado ou ocultado/revelado. Foi criado um teste E2E dedicado para verificar a semântica da região e a presença do valor.

**Commits:** `07de8c1` (interface) e `405a92c` (teste E2E).

**Validação:** usuário confirmou aprovação do teste focado. Esta correção não altera cálculos nem regras de saldo. A suíte E2E integrada final ainda está pendente, assim como inspeção visual manual desktop/mobile, verificação de zoom real de 200% e avaliação participativa com pessoas autistas.


## Validação do anúncio do patrimônio total — 21/12/2026

O teste E2E do patrimônio total foi ampliado para verificar a semântica da região dinâmica e as interações de ocultar e revelar o valor. O usuário confirmou que o teste focado passou. A atualização preserva o comportamento de privacidade e garante que a região com `aria-live="polite"` e `aria-atomic="true"` continue anunciando o conteúdo completo nas duas situações.

**Resultado:** teste focado aprovado pelo usuário. A suíte E2E integrada final continua pendente, assim como inspeção visual manual desktop/mobile, zoom real de 200% e avaliação participativa com pessoas autistas. A T49 permanece em andamento.


## Revisão acessível da revisão e confirmação de despesas — 21/12/2026

A etapa de revisão da despesa agora associa o erro de valor inválido ao campo correspondente por meio de `aria-invalid` e `aria-describedby`, mantendo a orientação de correção junto ao campo. Na confirmação, falhas de registro direcionam o foco para a mensagem de erro; após o registro bem-sucedido, o foco vai para a região de conclusão intitulada “Despesa confirmada”.

Foram adicionados três testes E2E: associação do erro ao campo na revisão, foco na mensagem quando a confirmação falha e foco na mensagem de sucesso após o registro. O primeiro teste também verifica que a mensagem inline está associada ao campo, sem duplicar o alerta global.

**Validação confirmada pelo usuário em 21/12/2026:** os três testes direcionados passaram (3/3). A suíte E2E integrada final continua reservada para uma única execução ao final da T49. Permanecem pendentes inspeção visual manual em desktop/mobile, verificação com zoom real de 200% e avaliação participativa com pessoas autistas.

## Validação integrada final da suíte E2E — 21/12/2026

O usuário confirmou que a execução final de `npm run test:e2e` no Codespaces terminou com **todos os testes aprovados**. A contagem numérica não foi informada e, portanto, não é registrada aqui. Esta confirmação encerra a rodada de validação automatizada integrada planejada para a T49.

**Situação da T49:** validação automatizada integrada aprovada. Permanecem pendentes a inspeção visual manual em desktop e mobile, a verificação com zoom real de 200% no navegador e a avaliação participativa com pessoas autistas. A aprovação dos testes não equivale a certificação de acessibilidade universal nem comprova, isoladamente, adequação a todas as pessoas autistas.

## Validação manual — 21/12/2026

O usuário confirmou que a validação manual da T49 foi aprovada. Esta confirmação é registrada separadamente da suíte automatizada, já aprovada. Não foram especificados nesta confirmação os dispositivos, navegadores, larguras ou critérios individuais verificados; por isso, não são atribuídos resultados detalhados a essas verificações.

**Pendência restante:** avaliação participativa com pessoas autistas. Até essa etapa, a tarefa permanece em andamento e não deve ser descrita como certificação de acessibilidade para pessoas autistas.


## Encerramento da T49 — 21/12/2026

O usuário aprovou o encerramento da T49 após a aprovação da suíte E2E integrada e da validação manual. A avaliação participativa com pessoas autistas **não foi realizada** e fica explicitamente registrada como melhoria futura, não como critério cumprido nem como evidência de validação com o público-alvo.

**Resultado:** T49 concluída no escopo desta entrega, com validações automatizadas e manuais confirmadas pelo usuário. A documentação não declara certificação de acessibilidade universal nem validação participativa. Recomenda-se realizar sessões de avaliação com pessoas autistas em uma etapa futura e incorporar os achados em melhorias posteriores.

# Tangerina Financeiro

Aplicativo de organização financeira pessoal, com foco em uso mobile, controle de contas, receitas e despesas, distribuição de valores entre caixinhas e acompanhamento de movimentações.

**Aplicação em produção:** https://tangerina-bay.vercel.app/

O Tangerina é um aplicativo **local-first**: os dados financeiros ficam no armazenamento do navegador (IndexedDB). Não é necessário criar uma conta para usar a aplicação, e não há sincronização automática entre dispositivos. A disponibilidade offline depende do primeiro acesso conectado e do cache do Service Worker.

## Começar a usar

1. Abra a [aplicação do Tangerina](https://tangerina-bay.vercel.app/) em um navegador compatível.
2. Configure suas contas bancárias e os saldos iniciais.
3. Crie suas caixinhas e distribua os valores de acordo com sua organização financeira.
4. Registre receitas, despesas e transferências conforme acontecerem.
5. Consulte o dashboard, o histórico e os relatórios para acompanhar os resultados.
6. Exporte backups regularmente e guarde os arquivos em local seguro.

Para instalar como aplicativo, use a opção de instalação de PWA oferecida pelo navegador, quando disponível. O primeiro acesso e a instalação precisam de conexão. Consulte o [guia de instalação, uso e limitações](docs/T55-guia-instalacao-uso-limitacoes.md) antes de depender do uso offline ou migrar seus dados.

## Executar localmente

### Pré-requisitos

- Node.js 20.9 ou superior.
- npm.
- Git.

### Instalação

Na raiz do repositório:

```bash
cd app
npm install
npm run dev
```

Abra http://localhost:3000.

Para gerar e executar a versão de produção localmente:

```bash
npm run build
npm run start
```

## Verificações de qualidade

Execute os comandos a partir de `app/`:

| Comando                | Finalidade                         |
| ---------------------- | ---------------------------------- |
| `npm test`             | Testes unitários e de persistência |
| `npm run test:e2e`     | Suíte ponta a ponta com Playwright |
| `npm run typecheck`    | Verificação TypeScript             |
| `npm run lint`         | ESLint                             |
| `npm run format:check` | Verificar formatação com Prettier  |
| `npm run build`        | Build de produção                  |

Para executar um teste E2E específico:

```bash
npx playwright test e2e/fluxo-mvp.spec.ts
```

## Documentação

| Documento                                                                          | Conteúdo                                                                                         |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| [Guia de instalação, uso e limitações](docs/T55-guia-instalacao-uso-limitacoes.md) | Primeiros passos, PWA/offline, armazenamento local, backup, decisões conhecidas e limites do MVP |
| [T1 — Escopo do MVP](docs/requisitos/T1-escopo-mvp.md)                             | Público, escopo funcional e funcionalidades fora do MVP                                          |
| [T2 — Regras financeiras](docs/requisitos/T2-regras-financeiras.md)                | Regras de negócio e integridade dos saldos                                                       |
| [T3 — Critérios de aceitação](docs/requisitos/T3-criterio-aceitacao.md)            | Comportamentos esperados e casos-limite                                                          |
| [T4 — Navegação e fluxos](docs/ux/T4-mapa-navegacao-fluxos.md)                     | Organização das telas e jornadas                                                                 |
| [T5 — Modelo de dados](docs/arquitetura/T5-modelo-dados.md)                        | Entidades, relacionamentos e DER                                                                 |
| [ADR-001 — Stack tecnológica](docs/decisoes/ADR-001-stack.md)                      | Tecnologias e premissas arquiteturais                                                            |
| [T46 — Exportação de backup](docs/T46-exportacao-dados.md)                         | Formato e exportação dos dados                                                                   |
| [T47 — Importação e restauração](docs/T47-importacao-backup.md)                    | Validação, prévia e restauração do backup                                                        |
| [T48 — Testes de restauração](docs/T48-testes-restauracao.md)                      | Cobertura do ciclo de backup e recuperação                                                       |
| [T50 — PWA e offline](docs/T50-pwa-offline.md)                                     | Cache, instalação e comportamento offline                                                        |
| [T51 — Privacidade local](docs/T51-privacidade-protecao-local.md)                  | Proteção dos dados e limites de segurança                                                        |
| [T58 — Landing de inauguração](docs/T58-landing-inauguracao.md)                    | Página pública de lançamento, animação de inauguração e instalação PWA                           |
| [Roadmap](tangerina_roadmap.html)                                                  | Etapas, tarefas e progresso do projeto                                                           |

## Estrutura do repositório

- `app/` — aplicação Next.js.
- `docs/requisitos/` — escopo do MVP, regras financeiras e critérios de aceitação.
- `docs/ux/` — mapa de navegação e fluxos.
- `docs/arquitetura/` — modelo de dados e arquitetura.
- `docs/decisoes/` — decisões técnicas registradas em ADRs.
- `docs/infra/` — configuração e infraestrutura.
- `docs/` — registros das entregas e validações por tarefa.
- `briefing_app_financeiro.md` — briefing funcional.
- `tangerina_roadmap.html` — roadmap e acompanhamento das tarefas.

## Fluxo de contribuição

1. Consulte o roadmap, os requisitos e as decisões existentes antes de iniciar uma tarefa.
2. Crie uma branch específica para a alteração.
3. Preserve as regras financeiras e os limites de privacidade documentados.
4. Execute os testes e verificações pertinentes.
5. Atualize a documentação e o roadmap junto da entrega.
6. Abra um pull request para revisão e integração.

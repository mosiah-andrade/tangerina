# Tangerina Financeiro — Guia de instalação, uso e limitações

- **Tarefa:** T55 — Documentar instalação, uso e limitações
- **Aplicação:** https://tangerina-bay.vercel.app/
- **Última revisão:** 22/12/2026
- **Status deste documento:** documentação de referência da versão atual do MVP

## 1. O que é o Tangerina

O Tangerina é um aplicativo de organização financeira pessoal, com interface adaptada a dispositivos móveis. Permite acompanhar contas bancárias, receitas, despesas, transferências, caixinhas, compromissos financeiros, metas e relatórios.

A aplicação foi concebida como **local-first**. Os dados financeiros são persistidos no navegador do dispositivo por meio de IndexedDB, acessado pela biblioteca Dexie.js. Não é necessário criar uma conta online para utilizar os fluxos locais.

**Atenção:** os dados não são sincronizados automaticamente entre dispositivos. Abrir o Tangerina em outro navegador, perfil ou aparelho não transfere os registros existentes.

## 2. Acessar e instalar

### 2.1. Acesso pela web

1. Conecte o dispositivo à internet.
2. Abra https://tangerina-bay.vercel.app/.
3. Utilize a aplicação no navegador.

O primeiro acesso precisa de conexão para carregar a aplicação e registrar o Service Worker. A instalação como PWA também depende de conexão.

### 2.2. Instalação como PWA

Quando o navegador e o dispositivo oferecerem suporte, utilize a opção de instalar/adicionar o Tangerina à tela inicial ou ao dispositivo. A disponibilidade e o nome dessa opção variam entre navegadores e sistemas operacionais.

Depois da instalação, o aplicativo pode abrir em uma janela própria. A instalação não cria uma conta, não transfere os dados para a nuvem e não substitui a realização de backups.

### 2.3. Atualizações

Quando uma nova versão do Service Worker estiver disponível, a aplicação poderá oferecer a atualização. É possível aplicar a atualização ou adiá-la, conforme a interface apresentada. Para receber correções e recursos novos, mantenha o aplicativo conectado periodicamente e aplique as atualizações disponíveis.

## 3. Primeiros passos e uso diário

### 3.1. Configuração financeira inicial

- Cadastre as contas bancárias que deseja acompanhar.
- Informe os saldos iniciais reais de cada conta.
- Crie caixinhas para representar a destinação do dinheiro.
- Informe os saldos iniciais das caixinhas, respeitando as validações apresentadas.

As caixinhas são alocações virtuais: não representam dinheiro adicional e não devem ser somadas novamente ao saldo bancário consolidado.

### 3.2. Registrar movimentações

Registre receitas, despesas e transferências conforme ocorrerem. Confira descrição, valor, data, conta e caixinha antes de confirmar.

Valores financeiros são tratados em centavos inteiros. Transferências internas entre contas ou caixinhas não devem ser interpretadas como receita ou despesa de consumo. O saldo consolidado representa os saldos bancários, e não a soma de contas com caixinhas.

### 3.3. Acompanhar os resultados

Use o dashboard para consultar a visão geral, o histórico de movimentações para conferir registros e a área de relatórios para acompanhar resultados. As áreas de contas a pagar, metas e caixinhas ajudam a organizar compromissos e objetivos.

A interface pode variar conforme a versão publicada e as funcionalidades disponíveis no roadmap.

### 3.4. Preferências de acessibilidade

Em **Mais → Configurações**, estão disponíveis preferências visuais locais, como alto contraste, texto ampliado e redução de animações. Essas preferências são armazenadas no navegador e não são sincronizadas entre dispositivos.

## 4. Backup e restauração

Backup é responsabilidade do usuário. O cache da PWA não é uma cópia de segurança dos registros financeiros.

### 4.1. Exportar um backup

1. Abra **Mais**.
2. Localize **Backup dos seus dados**.
3. Selecione **Exportar dados**.
4. Aguarde a confirmação e confira a pasta de downloads.
5. Guarde o arquivo JSON em local privado e protegido.

A exportação é feita no próprio dispositivo. O arquivo inclui informações financeiras e registros relacionados, portanto deve ser tratado como dado sensível. Não o publique nem o compartilhe com terceiros.

O backup inclui as 11 tabelas persistidas: contas, caixinhas, movimentos, efeitos de saldo, alocações, regras de distribuição, contas a pagar, metas, aportes de metas, auditorias e metadados.

### 4.2. Restaurar um backup

1. Antes de começar, exporte um backup atual dos dados que deseja preservar.
2. Abra **Mais → Restaurar backup**.
3. Selecione o arquivo JSON exportado pelo Tangerina.
4. Confira a prévia, a data de exportação e as contagens de registros.
5. Confirme somente se deseja substituir todos os dados atuais deste dispositivo.

A restauração substitui integralmente os dados locais pelas informações do arquivo e recarrega a aplicação após a conclusão. Cancelar antes da confirmação não substitui os registros existentes.

### 4.3. Regras e limites do backup

- O arquivo deve ser JSON gerado pelo Tangerina.
- O tamanho máximo aceito na importação é 50 MB.
- A versão do schema do backup deve corresponder à versão do banco da aplicação. Não há migração automática de backups entre versões incompatíveis.
- O arquivo precisa conter a estrutura esperada e as 11 tabelas; registros inválidos, duplicados ou com referências inconsistentes são rejeitados.
- A restauração exige confirmação explícita e substitui os dados existentes no dispositivo.
- A rotina de restauração utiliza transação para evitar deixar o banco parcialmente substituído quando ocorre uma falha.

Mantenha mais de uma cópia de backups importantes e confira periodicamente se os arquivos estão acessíveis. Um arquivo JSON pode conter dados pessoais e financeiros em texto legível.

## 5. Funcionamento offline

O Tangerina utiliza um Service Worker para armazenar recursos estáticos e páginas já acessadas. A estratégia de navegação prioriza a rede e recorre ao cache quando a conexão falha. Recursos estáticos locais são servidos preferencialmente do cache.

- O primeiro acesso e a instalação exigem internet.
- O funcionamento offline depende de o Service Worker ter sido registrado e ativado.
- A página inicial e o dashboard são preparados para cache; outras páginas passam a ter cópia em cache após serem acessadas com conexão.
- Uma rota nunca carregada ou não armazenada pode apresentar a página de fallback offline.
- Recursos externos, como fontes, podem não estar disponíveis sem conexão.
- O cache de páginas e arquivos não substitui o IndexedDB nem o backup.
- O navegador pode remover dados locais por limpeza, pressão de armazenamento ou políticas do dispositivo.

Se o aplicativo não abrir offline, reconecte-se à internet, abra a aplicação e aguarde o carregamento. Acesse as áreas que pretende utilizar offline e teste novamente. Não dependa do modo offline como única forma de preservar informações.

## 6. Privacidade e segurança dos dados

### O que a versão atual faz

- Mantém os dados financeiros no armazenamento local do navegador.
- Permite exportar e restaurar os dados manualmente.
- Não exige autenticação em servidor para os fluxos locais.
- Não sincroniza os registros financeiros entre dispositivos.
- Mantém as preferências visuais no armazenamento local do navegador.

### O que a versão atual não oferece

- Login, conta de usuário ou recuperação de conta.
- Sincronização em nuvem.
- Criptografia adicional dos registros financeiros no IndexedDB implementada pelo aplicativo.
- Bloqueio próprio por PIN ou senha.
- Controle de acesso multiusuário.

Pessoas com acesso ao perfil do navegador ou ao dispositivo podem conseguir acessar os dados locais. Em dispositivos compartilhados, utilize um perfil protegido, bloqueie a tela quando se afastar e não deixe backups expostos.

Limpar os dados do site, perder o dispositivo ou trocar de navegador pode tornar os dados indisponíveis. O armazenamento local não deve ser tratado como um cofre nem como backup.

## 7. Decisões técnicas conhecidas

| Tema                    | Decisão atual                                                         |
| ----------------------- | --------------------------------------------------------------------- |
| Interface               | Next.js, React e TypeScript                                           |
| Estilização             | Tailwind CSS                                                          |
| Persistência financeira | IndexedDB com Dexie.js                                                |
| PWA/offline             | Manifesto e Service Worker com cache local                            |
| Valores monetários      | Inteiros em centavos                                                  |
| Backup                  | Arquivo JSON versionado, exportado e importado manualmente            |
| Consistência            | Operações financeiras relacionadas protegidas por transações e testes |
| Hospedagem de produção  | Vercel em https://tangerina-bay.vercel.app/                           |
| Sincronização           | Não implementada; os dados permanecem no dispositivo                  |

As decisões arquiteturais de origem permanecem registradas em [ADR-001 — Stack tecnológica](decisoes/ADR-001-stack.md). As regras financeiras detalhadas estão em [T2 — Regras de negócio financeiras](requisitos/T2-regras-financeiras.md).

## 8. Funcionalidades fora do MVP

As seguintes capacidades não fazem parte da versão atual e não devem ser presumidas como disponíveis:

- Cadastro/login, recuperação de conta e autenticação de usuários.
- Sincronização ou backup automático em nuvem.
- Compartilhamento de dados entre dispositivos ou usuários.
- Integração com bancos, Open Finance ou importação automática de extratos.
- Notificações push e lembretes enviados pelo servidor.
- Painel administrativo e gestão multiusuário.
- Contabilidade avançada, emissão fiscal ou escrituração especializada.
- Criptografia adicional do banco local e bloqueio do aplicativo por PIN/senha.

Essas funcionalidades exigem decisões de produto, arquitetura, segurança e privacidade próprias. Sua eventual inclusão deve ser registrada no roadmap e validada antes de ser anunciada como recurso disponível.

## 9. Solução de problemas

| Situação                                   | O que fazer                                                                                                         |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| A aplicação não abre offline               | Reconecte-se, abra o Tangerina e aguarde o carregamento para atualizar o cache.                                     |
| Uma página não abre sem internet           | Acesse essa página ao menos uma vez com conexão; páginas não armazenadas podem exibir o fallback offline.           |
| Os dados não aparecem em outro dispositivo | Os dados são locais. Restaure nesse dispositivo um backup JSON compatível.                                          |
| O backup não é aceito                      | Confira se é um JSON exportado pelo Tangerina, se não excede 50 MB e se pertence a uma versão de schema compatível. |
| O navegador foi limpo ou os dados sumiram  | Procure um backup exportado anteriormente. Não há recuperação de conta ou sincronização em nuvem.                   |
| A instalação não aparece                   | Verifique se está usando navegador compatível, com conexão e requisitos de instalação PWA atendidos.                |

## 10. Referências de implementação

- [T46 — Exportação de dados](T46-exportacao-dados.md)
- [T47 — Importação e restauração](T47-importacao-backup.md)
- [T48 — Testes de restauração](T48-testes-restauracao.md)
- [T50 — PWA e comportamento offline](T50-pwa-offline.md)
- [T51 — Privacidade e proteção local](T51-privacidade-protecao-local.md)
- [T53 — Testes ponta a ponta do MVP](T53-e2e-mvp.md)
- [T54 — Revisão de experiência](T54-revisao-experiencia.md)
- [Roadmap do projeto](../tangerina_roadmap.html)

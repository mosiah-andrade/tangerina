import { BACKUP_FORMAT, BACKUP_FORMAT_VERSION, BACKUP_TABLES, type BackupData, type BackupTableName, type TangerinaBackup } from "./exportar.ts";

export interface ValidacaoBackup {
  backup: TangerinaBackup;
  contagens: Record<BackupTableName, number>;
  totalRegistros: number;
}

function objeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

function registrosValidaveis(dados: BackupData, tabela: BackupTableName): Record<string, unknown>[] {
  return dados[tabela] as Record<string, unknown>[];
}

function exigirReferencia(existe: (id: unknown) => boolean, id: unknown, origem: string, campo: string) {
  if (id !== undefined && id !== null && id !== "" && !existe(id)) {
    throw new Error(`Referência inválida em ${origem}.${campo}: registro relacionado não encontrado.`);
  }
}

/** Valida o envelope e as relações antes de qualquer escrita no IndexedDB. */
export function validarBackup(entrada: unknown, schemaVersionAtual: number): ValidacaoBackup {
  if (!objeto(entrada)) throw new Error("Arquivo inválido: o conteúdo precisa ser um objeto JSON.");
  if (entrada.format !== BACKUP_FORMAT) throw new Error("Arquivo incompatível: formato de backup não reconhecido.");
  if (entrada.formatVersion !== BACKUP_FORMAT_VERSION) throw new Error("Versão do formato de backup não suportada.");
  if (entrada.app !== "Tangerina Financeiro") throw new Error("Este backup não pertence ao Tangerina Financeiro.");
  if (!Number.isInteger(entrada.schemaVersion) || entrada.schemaVersion !== schemaVersionAtual) {
    throw new Error(`Versão do banco incompatível. O arquivo usa schema ${String(entrada.schemaVersion)} e este Tangerina usa schema ${schemaVersionAtual}.`);
  }
  if (typeof entrada.exportedAt !== "string" || Number.isNaN(Date.parse(entrada.exportedAt))) {
    throw new Error("Data de exportação ausente ou inválida.");
  }
  if (!objeto(entrada.data)) throw new Error("Estrutura de dados do backup inválida.");

  const chavesData = Object.keys(entrada.data);
  if (chavesData.some((chave) => !BACKUP_TABLES.includes(chave as BackupTableName))) {
    throw new Error("O backup contém tabelas desconhecidas para esta versão do Tangerina.");
  }
  const dados = entrada.data as unknown as BackupData;
  const contagens = {} as Record<BackupTableName, number>;
  const mapas = new Map<string, Set<string>>();

  for (const tabela of BACKUP_TABLES) {
    const registros = dados[tabela];
    if (!Array.isArray(registros)) throw new Error(`Backup incompleto: tabela ${tabela} ausente ou inválida.`);
    contagens[tabela] = registros.length;
    const chaves = new Set<string>();
    const unicas = new Map<string, Set<string>>();
    for (const [indice, registro] of registros.entries()) {
      if (!objeto(registro)) throw new Error(`Registro inválido em ${tabela} (posição ${indice + 1}).`);
      const chave = tabela === "metadados" ? registro.chave : registro.id;
      if (typeof chave !== "string" || !chave.trim()) throw new Error(`Registro sem identificador válido em ${tabela}.`);
      if (chaves.has(chave)) throw new Error(`Registro duplicado em ${tabela}: ${chave}.`);
      chaves.add(chave);
      if (tabela === "movimentos" || tabela === "contasPagar") {
        const campo = tabela === "movimentos" ? "idempotencyKey" : "chaveOcorrencia";
        const valor = registro[campo];
        if (typeof valor !== "string" || !valor.trim()) throw new Error(`Campo ${campo} inválido em ${tabela}.`);
        const vistos = unicas.get(campo) ?? new Set<string>();
        if (vistos.has(valor)) throw new Error(`Chave duplicada em ${tabela}: ${valor}.`);
        vistos.add(valor);
        unicas.set(campo, vistos);
      }
    }
    mapas.set(tabela, chaves);
  }


  const exigirTexto = (registro: Record<string, unknown>, campo: string, tabela: string) => {
    if (typeof registro[campo] !== "string" || !(registro[campo] as string).trim()) {
      throw new Error(`Campo obrigatório ${campo} inválido em ${tabela}.`);
    }
  };
  const exigirInteiro = (registro: Record<string, unknown>, campo: string, tabela: string) => {
    if (typeof registro[campo] !== "number" || !Number.isSafeInteger(registro[campo])) {
      throw new Error(`Campo numérico ${campo} inválido em ${tabela}.`);
    }
  };
  const exigirBooleano = (registro: Record<string, unknown>, campo: string, tabela: string) => {
    if (typeof registro[campo] !== "boolean") throw new Error(`Campo ${campo} inválido em ${tabela}.`);
  };
  const exigirData = (registro: Record<string, unknown>, campo: string, tabela: string) => {
    const valor = registro[campo];
    if (typeof valor !== "string" || Number.isNaN(Date.parse(valor))) {
      throw new Error(`Data ${campo} inválida em ${tabela}.`);
    }
  };
  const exigirEnum = (registro: Record<string, unknown>, campo: string, valores: string[], tabela: string) => {
    if (typeof registro[campo] !== "string" || !valores.includes(registro[campo] as string)) {
      throw new Error(`Valor ${campo} inválido em ${tabela}.`);
    }
  };

  for (const registro of registrosValidaveis(dados, "contas")) {
    exigirTexto(registro, "nome", "contas"); exigirEnum(registro, "tipo", ["bancaria", "carteira_fisica"], "contas");
    exigirInteiro(registro, "saldoInicialCentavos", "contas"); exigirData(registro, "dataSaldoInicial", "contas");
    exigirBooleano(registro, "ativa", "contas"); exigirData(registro, "createdAt", "contas"); exigirData(registro, "updatedAt", "contas");
  }
  for (const registro of registrosValidaveis(dados, "caixinhas")) {
    exigirTexto(registro, "nome", "caixinhas"); exigirInteiro(registro, "saldoInicialCentavos", "caixinhas");
    exigirData(registro, "dataSaldoInicial", "caixinhas"); exigirBooleano(registro, "ativa", "caixinhas");
    exigirData(registro, "createdAt", "caixinhas"); exigirData(registro, "updatedAt", "caixinhas");
  }
  for (const registro of registrosValidaveis(dados, "movimentos")) {
    exigirEnum(registro, "tipo", ["receita", "despesa", "transferencia_contas", "transferencia_caixinhas", "saque_carteira", "ajuste_conciliacao", "retirada_caixinha"], "movimentos");
    exigirEnum(registro, "status", ["rascunho", "confirmado", "cancelado"], "movimentos");
    exigirTexto(registro, "descricao", "movimentos"); exigirInteiro(registro, "valorCentavos", "movimentos");
    exigirData(registro, "dataMovimento", "movimentos"); exigirData(registro, "createdAt", "movimentos");
    exigirData(registro, "updatedAt", "movimentos");
  }
  for (const registro of registrosValidaveis(dados, "efeitosSaldo")) {
    exigirTexto(registro, "movimentoId", "efeitosSaldo"); exigirTexto(registro, "alvoId", "efeitosSaldo");
    exigirEnum(registro, "tipoAlvo", ["conta", "caixinha"], "efeitosSaldo");
    exigirInteiro(registro, "valorCentavosAssinado", "efeitosSaldo");
    exigirEnum(registro, "estado", ["ativo", "revertido"], "efeitosSaldo"); exigirData(registro, "createdAt", "efeitosSaldo");
  }
  for (const registro of registrosValidaveis(dados, "alocacoes")) {
    exigirTexto(registro, "movimentoId", "alocacoes"); exigirTexto(registro, "caixinhaId", "alocacoes");
    exigirEnum(registro, "tipo", ["credito_receita", "debito_despesa", "transferencia_entrada", "transferencia_saida", "retirada_manual", "ajuste"], "alocacoes");
    exigirInteiro(registro, "valorCentavos", "alocacoes"); exigirData(registro, "createdAt", "alocacoes");
  }
  for (const registro of registrosValidaveis(dados, "regrasDistribuicao")) {
    exigirTexto(registro, "nome", "regrasDistribuicao"); exigirTexto(registro, "caixinhaId", "regrasDistribuicao");
    exigirInteiro(registro, "ordem", "regrasDistribuicao"); exigirBooleano(registro, "ativa", "regrasDistribuicao");
    exigirEnum(registro, "tipoCalculo", ["valor_fixo", "percentual_receita_bruta", "percentual_saldo_restante"], "regrasDistribuicao");
    exigirData(registro, "createdAt", "regrasDistribuicao"); exigirData(registro, "updatedAt", "regrasDistribuicao");
    if (registro.tipoCalculo === "valor_fixo") exigirInteiro(registro, "valorFixoCentavos", "regrasDistribuicao");
    else exigirInteiro(registro, "percentual", "regrasDistribuicao");
  }
  for (const registro of registrosValidaveis(dados, "contasPagar")) {
    exigirTexto(registro, "descricao", "contasPagar"); exigirTexto(registro, "categoria", "contasPagar");
    exigirInteiro(registro, "valorCentavos", "contasPagar"); exigirData(registro, "dataVencimento", "contasPagar");
    exigirEnum(registro, "status", ["pendente", "paga", "cancelada"], "contasPagar");
    exigirData(registro, "createdAt", "contasPagar"); exigirData(registro, "updatedAt", "contasPagar");
  }
  for (const registro of registrosValidaveis(dados, "metas")) {
    exigirTexto(registro, "nome", "metas"); exigirInteiro(registro, "valorAlvoCentavos", "metas");
    exigirEnum(registro, "modoProgresso", ["saldo_atual", "aportes_acumulados"], "metas");
    exigirTexto(registro, "caixinhaId", "metas"); exigirBooleano(registro, "ativa", "metas");
    exigirData(registro, "createdAt", "metas"); exigirData(registro, "updatedAt", "metas");
  }
  for (const registro of registrosValidaveis(dados, "aportesMeta")) {
    exigirTexto(registro, "metaId", "aportesMeta"); exigirInteiro(registro, "valorCentavos", "aportesMeta");
    exigirData(registro, "data", "aportesMeta");
  }
  for (const registro of registrosValidaveis(dados, "auditorias")) {
    exigirTexto(registro, "entidadeTipo", "auditorias"); exigirTexto(registro, "entidadeId", "auditorias");
    exigirEnum(registro, "acao", ["criado", "editado", "cancelado", "restaurado", "conciliado"], "auditorias");
    exigirData(registro, "createdAt", "auditorias");
  }
  for (const registro of registrosValidaveis(dados, "metadados")) exigirTexto(registro, "chave", "metadados");

  const ids = (tabela: BackupTableName) => mapas.get(tabela)!;
  const registros = (tabela: BackupTableName) => dados[tabela] as Record<string, unknown>[];
  const tem = (tabela: BackupTableName) => (id: unknown) => typeof id === "string" && ids(tabela).has(id);

  for (const movimento of registros("movimentos")) {
    exigirReferencia(tem("contas"), movimento.contaOrigemId, "movimentos", "contaOrigemId");
    exigirReferencia(tem("contas"), movimento.contaDestinoId, "movimentos", "contaDestinoId");
    exigirReferencia(tem("caixinhas"), movimento.caixinhaId, "movimentos", "caixinhaId");
  }
  for (const efeito of registros("efeitosSaldo")) {
    exigirReferencia(tem("movimentos"), efeito.movimentoId, "efeitosSaldo", "movimentoId");
    const tabelaAlvo = efeito.tipoAlvo === "conta" ? "contas" : "caixinhas";
    if (efeito.tipoAlvo !== "conta" && efeito.tipoAlvo !== "caixinha") throw new Error("Tipo de alvo inválido em efeitosSaldo.");
    exigirReferencia(tem(tabelaAlvo), efeito.alvoId, "efeitosSaldo", "alvoId");
  }
  for (const alocacao of registros("alocacoes")) {
    exigirReferencia(tem("movimentos"), alocacao.movimentoId, "alocacoes", "movimentoId");
    exigirReferencia(tem("caixinhas"), alocacao.caixinhaId, "alocacoes", "caixinhaId");
    exigirReferencia(tem("regrasDistribuicao"), alocacao.regraDistribuicaoId, "alocacoes", "regraDistribuicaoId");
  }
  for (const regra of registros("regrasDistribuicao")) exigirReferencia(tem("caixinhas"), regra.caixinhaId, "regrasDistribuicao", "caixinhaId");
  for (const conta of registros("contasPagar")) {
    exigirReferencia(tem("contasPagar"), conta.contaOrigemRepeticaoId, "contasPagar", "contaOrigemRepeticaoId");
    exigirReferencia(tem("movimentos"), conta.movimentoPagamentoId, "contasPagar", "movimentoPagamentoId");
  }
  for (const meta of registros("metas")) exigirReferencia(tem("caixinhas"), meta.caixinhaId, "metas", "caixinhaId");
  for (const aporte of registros("aportesMeta")) {
    exigirReferencia(tem("metas"), aporte.metaId, "aportesMeta", "metaId");
    exigirReferencia(tem("movimentos"), aporte.movimentoId, "aportesMeta", "movimentoId");
  }
  const entidadesAuditoria: Record<string, BackupTableName> = {
    contas: "contas", caixinhas: "caixinhas", movimentos: "movimentos",
    efeitosSaldo: "efeitosSaldo", alocacoes: "alocacoes",
    regrasDistribuicao: "regrasDistribuicao", contasPagar: "contasPagar",
    metas: "metas", aportesMeta: "aportesMeta",
  };
  for (const auditoria of registros("auditorias")) {
    const tabela = entidadesAuditoria[String(auditoria.entidadeTipo)];
    if (!tabela) throw new Error("Tipo de entidade inválido em auditorias.");
    exigirReferencia(tem(tabela), auditoria.entidadeId, "auditorias", "entidadeId");
  }

  return {
    backup: entrada as unknown as TangerinaBackup,
    contagens,
    totalRegistros: BACKUP_TABLES.reduce((total, tabela) => total + contagens[tabela], 0),
  };
}

/** Substitui o conteúdo completo em uma única transação; qualquer falha provoca rollback. */
export async function restaurarBackup(validacao: ValidacaoBackup): Promise<void> {
  const { getDatabase } = await import("../database.ts");
  const db = getDatabase();
  if (!db.isOpen()) await db.open();
  const backupValidado = validarBackup(validacao.backup, db.verno);
  const tabelas = [
    db.contas,
    db.caixinhas,
    db.movimentos,
    db.efeitosSaldo,
    db.alocacoes,
    db.regrasDistribuicao,
    db.contasPagar,
    db.metas,
    db.aportesMeta,
    db.auditorias,
    db.metadados,
  ] as const;
  await db.transaction(
    "rw",
    db.contas,
    db.caixinhas,
    db.movimentos,
    db.efeitosSaldo,
    db.alocacoes,
    db.regrasDistribuicao,
    db.contasPagar,
    db.metas,
    db.aportesMeta,
    db.auditorias,
    db.metadados,
    async () => {
      for (const tabela of tabelas) await tabela.clear();
      for (const [indice, nome] of BACKUP_TABLES.entries()) {
        const linhas = backupValidado.backup.data[nome] as Record<string, unknown>[];
        if (linhas.length) await tabelas[indice].bulkAdd(linhas as never[]);
      }
    },
  );
}

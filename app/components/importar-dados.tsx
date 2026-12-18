"use client";

import { useState, type ChangeEvent } from "react";
import { FiAlertTriangle, FiCheckCircle, FiFileUp, FiX } from "react-icons/fi";
import { BACKUP_TABLES, type BackupTableName } from "@/lib/persistence/backup/exportar";
import { validarBackup, restaurarBackup, type ValidacaoBackup } from "@/lib/persistence/backup/importar";

const nomesTabelas: Record<BackupTableName, string> = {
  contas: "Contas",
  caixinhas: "Caixinhas",
  movimentos: "Movimentações",
  efeitosSaldo: "Efeitos de saldo",
  alocacoes: "Alocações",
  regrasDistribuicao: "Regras de distribuição",
  contasPagar: "Contas a pagar",
  metas: "Metas",
  aportesMeta: "Aportes de metas",
  auditorias: "Auditorias",
  metadados: "Configurações e metadados",
};

export function ImportarDados() {
  const [validacao, setValidacao] = useState<ValidacaoBackup | null>(null);
  const [nomeArquivo, setNomeArquivo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [importando, setImportando] = useState(false);
  const [sucesso, setSucesso] = useState(false);

  async function selecionarArquivo(evento: ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0];
    setValidacao(null);
    setNomeArquivo("");
    setErro(null);
    setSucesso(false);
    if (!arquivo) return;
    if (arquivo.size > 50 * 1024 * 1024) {
      setErro("O arquivo excede o limite de 50 MB.");
      evento.target.value = "";
      return;
    }
    if (!arquivo.name.toLowerCase().endsWith(".json")) {
      setErro("Selecione um arquivo JSON de backup do Tangerina.");
      evento.target.value = "";
      return;
    }
    try {
      const conteudo = await arquivo.text();
      const dados: unknown = JSON.parse(conteudo);
      const { getDatabase } = await import("@/lib/persistence/database");
      const db = getDatabase();
      if (!db.isOpen()) await db.open();
      const resultado = validarBackup(dados, db.verno);
      setValidacao(resultado);
      setNomeArquivo(arquivo.name);
    } catch (causa) {
      setErro(causa instanceof Error ? causa.message : "Não foi possível ler o arquivo selecionado.");
    } finally {
      evento.target.value = "";
    }
  }

  async function confirmarImportacao() {
    if (!validacao || importando) return;
    const data = new Date(validacao.backup.exportedAt).toLocaleString("pt-BR");
    const mensagem = [
      "Atenção: esta ação substituirá TODOS os dados financeiros deste dispositivo.",
      "",
      `Arquivo: ${nomeArquivo}`,
      `Backup criado em: ${data}`,
      `Registros: ${validacao.totalRegistros}`,
      "",
      "Os dados atuais serão apagados e substituídos pelo conteúdo do backup. Deseja continuar?",
    ].join("\n");
    if (!window.confirm(mensagem)) return;

    setImportando(true);
    setErro(null);
    setSucesso(false);
    try {
      await restaurarBackup(validacao);
      setSucesso(true);
      setValidacao(null);
      setNomeArquivo("");
      window.location.reload();
    } catch (causa) {
      setErro(causa instanceof Error ? causa.message : "Não foi possível restaurar o backup. Os dados atuais foram preservados.");
    } finally {
      setImportando(false);
    }
  }

  function cancelar() {
    setValidacao(null);
    setNomeArquivo("");
    setErro(null);
    setSucesso(false);
  }

  return (
    <section className="backup-import" aria-labelledby="backup-import-title">
      <div className="backup-import__header">
        <span className="backup-import__icon" aria-hidden="true"><FiFileUp size={20} /></span>
        <div>
          <strong id="backup-import-title">Restaurar backup</strong>
          <p>Selecione um arquivo JSON exportado pelo Tangerina (até 50 MB) para conferir os dados antes da restauração.</p>
        </div>
      </div>

      <div className="backup-import__notice">
        <FiAlertTriangle size={17} aria-hidden="true" />
        <p><strong>Atenção:</strong> a restauração substitui todos os dados deste dispositivo. Faça um backup atual antes de continuar.</p>
      </div>

      <label className="button-secondary backup-import__file">
        <FiFileUp size={17} aria-hidden="true" />
        Selecionar arquivo JSON
        <input type="file" accept=".json,application/json" onChange={(evento) => void selecionarArquivo(evento)} disabled={importando} />
      </label>

      {erro && <p className="backup-import__error" role="alert">{erro}</p>}
      {sucesso && <p className="backup-import__success" role="status"><FiCheckCircle size={16} /> Backup restaurado com sucesso.</p>}

      {validacao && (
        <div className="backup-import__preview">
          <div className="backup-import__preview-head">
            <div><strong>Prévia do backup</strong><small>{nomeArquivo}</small></div>
            <button type="button" className="backup-import__cancel" onClick={cancelar} aria-label="Cancelar seleção"><FiX size={18} /></button>
          </div>
          <dl className="backup-import__metadata">
            <div><dt>Exportado em</dt><dd>{new Date(validacao.backup.exportedAt).toLocaleString("pt-BR")}</dd></div>
            <div><dt>Versão do banco</dt><dd>{validacao.backup.schemaVersion}</dd></div>
            <div><dt>Total de registros</dt><dd>{validacao.totalRegistros.toLocaleString("pt-BR")}</dd></div>
          </dl>
          <ul className="backup-import__counts">
            {BACKUP_TABLES.map((tabela) => (
              <li key={tabela}><span>{nomesTabelas[tabela]}</span><strong>{validacao.contagens[tabela].toLocaleString("pt-BR")}</strong></li>
            ))}
          </ul>
          <p className="backup-import__valid"><FiCheckCircle size={15} /> Estrutura, versão e referências verificadas.</p>
          <button type="button" className="button-primary backup-import__submit" onClick={() => void confirmarImportacao()} disabled={importando}>
            {importando ? "Restaurando..." : "Restaurar e substituir dados"}
          </button>
          <button type="button" className="backup-import__cancel-text" onClick={cancelar} disabled={importando}>Cancelar</button>
        </div>
      )}
    </section>
  );
}

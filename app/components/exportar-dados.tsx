"use client";

import { useState } from "react";
import { FiDownload, FiShield, FiCheckCircle } from "react-icons/fi";
import { baixarBackup, gerarBackup } from "@/lib/persistence/backup/exportar";

export function ExportarDados() {
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function exportar() {
    setIsExporting(true);
    setError(null);
    setSuccess(false);
    try {
      const backup = await gerarBackup();
      baixarBackup(backup);
      setSuccess(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível gerar o backup.");
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <section className="backup-export" aria-labelledby="backup-export-title">
      <div className="backup-export__header">
        <span className="backup-export__icon" aria-hidden="true"><FiShield size={20} /></span>
        <div>
          <strong id="backup-export-title">Backup dos seus dados</strong>
          <p>Exporte uma cópia completa das suas informações financeiras em JSON.</p>
        </div>
      </div>

      <div className="backup-export__notice">
        <strong>Seus dados são sensíveis</strong>
        <p>O arquivo inclui contas, saldos, movimentações e histórico. Salve-o em um local seguro e não compartilhe com terceiros. A exportação acontece neste dispositivo; nenhum dado é enviado a servidores.</p>
      </div>

      {error && <p className="backup-export__error" role="alert">{error}</p>}
      {success && <p className="backup-export__success" role="status"><FiCheckCircle size={16} /> Backup gerado. Confira a pasta de downloads.</p>}

      <button className="button-primary backup-export__button" type="button" onClick={() => void exportar()} disabled={isExporting}>
        <FiDownload size={17} aria-hidden="true" />
        {isExporting ? "Preparando backup..." : "Exportar dados"}
      </button>
    </section>
  );
}

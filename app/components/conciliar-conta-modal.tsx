"use client";

import { useMemo, useState } from "react";
import { formatLocalDateISO } from "@/lib/dates";
import { FiCheckCircle, FiRefreshCw, FiX } from "react-icons/fi";
import { parseMoneyToCents } from "@/domain/finance/money";
import { formatMoneyFromCents } from "@/lib/format-money";
import { getDatabase } from "@/lib/persistence/database";
import { conciliarConta } from "@/lib/persistence/conciliacao/conciliar-conta";
import type { ContaComSaldo } from "@/lib/persistence/contas/listar";
import { useDialogFocus } from "@/hooks/use-dialog-focus";

type Props = {
  conta: ContaComSaldo;
  onClose: () => void;
  onConciliada: () => void;
};

export function ConciliarContaModal({ conta, onClose, onConciliada }: Props) {
  const [saldoObservado, setSaldoObservado] = useState(
    formatMoneyFromCents(conta.saldoAtualCentavos).replace(/[^\d,.-]/g, ""),
  );
  const [dataMovimento, setDataMovimento] = useState(formatLocalDateISO);
  const [justificativa, setJustificativa] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [resultado, setResultado] = useState<string | null>(null);

  const dialogRef = useDialogFocus<HTMLElement>(true, () => {
    if (!salvando) onClose();
  });

  const valorCentavos = useMemo(() => {
    try {
      return parseMoneyToCents(saldoObservado.trim());
    } catch {
      return null;
    }
  }, [saldoObservado]);
  const diferenca =
    valorCentavos === null ? null : valorCentavos - conta.saldoAtualCentavos;
  const podeConfirmar =
    valorCentavos !== null &&
    Number.isSafeInteger(valorCentavos) &&
    /^\d{4}-\d{2}-\d{2}$/.test(dataMovimento) &&
    (diferenca === 0 || !!justificativa.trim()) &&
    !salvando;

  async function confirmar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!podeConfirmar || valorCentavos === null || diferenca === null) return;
    setSalvando(true);
    setErro(null);
    try {
      const db = getDatabase();
      await db.open();
      const retorno = await conciliarConta(db, {
        contaId: conta.conta.id,
        saldoObservadoCentavos: valorCentavos,
        dataMovimento,
        justificativa:
          justificativa.trim() || "Saldo conferido sem divergência",
        idempotencyKey: crypto.randomUUID(),
      });
      if (retorno.semDiferenca) {
        setResultado(
          "Tudo certo! O saldo do Tangerina já corresponde ao saldo informado pelo banco. Nenhum ajuste foi criado.",
        );
      } else {
        onConciliada();
        onClose();
      }
    } catch (error) {
      setErro(
        error instanceof Error
          ? error.message
          : "Não foi possível concluir a conciliação.",
      );
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="caixinhas-modal-backdrop" role="presentation">
      <section
        ref={dialogRef}
        tabIndex={-1}
        className="caixinhas-modal contas-conciliacao-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="conciliar-conta-title"
      >
        <button
          className="caixinhas-modal__close"
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          disabled={salvando}
        >
          <FiX />
        </button>
        <p className="caixinhas-modal__eyebrow">CONFERÊNCIA BANCÁRIA</p>
        <h2 id="conciliar-conta-title">Conciliar {conta.conta.nome}</h2>
        <p className="contas-conciliacao-intro">
          Compare o saldo registrado no Tangerina com o valor que aparece no
          aplicativo ou extrato do banco.
        </p>
        <div className="contas-conciliacao-current">
          <span>Saldo atual no Tangerina</span>
          <strong>{formatMoneyFromCents(conta.saldoAtualCentavos)}</strong>
        </div>
        {resultado ? (
          <div className="contas-conciliacao-success" role="status">
            <FiCheckCircle size={22} />
            <p>{resultado}</p>
            <button className="button-primary" type="button" onClick={onClose}>
              Concluir
            </button>
          </div>
        ) : (
          <form onSubmit={confirmar}>
            <label className="field-group">
              <span className="field-label">Saldo que aparece no banco</span>
              <input
                className="text-input"
                inputMode="decimal"
                value={saldoObservado}
                onChange={(event) => setSaldoObservado(event.target.value)}
                required
              />
            </label>
            <label className="field-group">
              <span className="field-label">Data da conferência</span>
              <input
                className="text-input"
                type="date"
                value={dataMovimento}
                onChange={(event) => setDataMovimento(event.target.value)}
                required
              />
            </label>
            {diferenca !== null && (
              <div
                className={
                  diferenca === 0
                    ? "contas-conciliacao-difference is-equal"
                    : "contas-conciliacao-difference"
                }
              >
                <span>
                  {diferenca === 0
                    ? "Nenhuma diferença"
                    : diferenca > 0
                      ? "O banco mostra a mais"
                      : "O banco mostra a menos"}
                </span>
                <strong>{formatMoneyFromCents(Math.abs(diferenca))}</strong>
                {diferenca !== 0 && (
                  <small>
                    Ao confirmar, o Tangerina registrará um ajuste de{" "}
                    {diferenca > 0 ? "entrada" : "saída"} para alinhar o saldo.
                  </small>
                )}
              </div>
            )}
            {diferenca !== 0 && (
              <label className="field-group">
                <span className="field-label">
                  Por que existe essa diferença?
                </span>
                <textarea
                  className="text-input"
                  value={justificativa}
                  onChange={(event) => setJustificativa(event.target.value)}
                  maxLength={240}
                  rows={3}
                  placeholder="Ex.: compra realizada no cartão e ainda não registrada"
                  required
                />
              </label>
            )}
            {erro && (
              <p className="contas-transfer-error" role="alert">
                {erro}
              </p>
            )}
            <div className="caixinhas-modal__actions">
              <button
                className="button-secondary"
                type="button"
                onClick={onClose}
                disabled={salvando}
              >
                Cancelar
              </button>
              <button
                className="button-primary"
                type="submit"
                disabled={!podeConfirmar}
              >
                <FiRefreshCw aria-hidden="true" />{" "}
                {salvando
                  ? "Conferindo..."
                  : diferenca === 0
                    ? "Confirmar conferência"
                    : "Aplicar ajuste"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}

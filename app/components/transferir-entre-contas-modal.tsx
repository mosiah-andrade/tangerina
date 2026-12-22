"use client";

import { useMemo, useState } from "react";
import { formatLocalDateISO } from "@/lib/dates";
import { FiRepeat, FiX } from "react-icons/fi";
import { parseMoneyToCents } from "@/domain/finance/money";
import { useDialogFocus } from "@/hooks/use-dialog-focus";
import { formatMoneyFromCents } from "@/lib/format-money";
import { getDatabase } from "@/lib/persistence/database";
import { transferirEntreContas } from "@/lib/persistence/transferencias/transferir-contas";
import type { ContaComSaldo } from "@/lib/persistence/contas/listar";

type Props = {
  contas: ContaComSaldo[];
  onClose: () => void;
  onTransferida: () => void;
};

export function TransferirEntreContasModal({
  contas,
  onClose,
  onTransferida,
}: Props) {
  const contasAtivas = useMemo(
    () =>
      contas.filter(({ conta }) => conta.ativa && conta.tipo === "bancaria"),
    [contas],
  );
  const [origemId, setOrigemId] = useState("");
  const [destinoId, setDestinoId] = useState("");
  const [valor, setValor] = useState("0,00");
  const [descricao, setDescricao] = useState("Transferência entre contas");
  const [dataMovimento, setDataMovimento] = useState(formatLocalDateISO);
  const [salvando, setSalvando] = useState(false);
  const dialogRef = useDialogFocus<HTMLElement>(true, () => {
    if (!salvando) onClose();
  });
  const [erro, setErro] = useState<string | null>(null);

  const origem = contasAtivas.find(({ conta }) => conta.id === origemId);
  const destino = contasAtivas.find(({ conta }) => conta.id === destinoId);
  let valorCentavos = 0;
  try {
    valorCentavos = parseMoneyToCents(valor.trim());
  } catch {
    valorCentavos = 0;
  }
  const valorValido = Number.isSafeInteger(valorCentavos) && valorCentavos > 0;
  const saldoOrigemDepois = origem
    ? origem.saldoAtualCentavos - valorCentavos
    : 0;
  const saldoDestinoDepois = destino
    ? destino.saldoAtualCentavos + valorCentavos
    : 0;
  const saldoInsuficiente =
    !!origem && valorValido && valorCentavos > origem.saldoAtualCentavos;
  const podeConfirmar =
    !!origem &&
    !!destino &&
    origemId !== destinoId &&
    valorValido &&
    !!descricao.trim() &&
    /^\d{4}-\d{2}-\d{2}$/.test(dataMovimento) &&
    !saldoInsuficiente &&
    !salvando;

  async function confirmar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!podeConfirmar) return;
    setSalvando(true);
    setErro(null);
    try {
      const db = getDatabase();
      await db.open();
      await transferirEntreContas(db, {
        descricao: descricao.trim(),
        valorCentavos,
        dataMovimento,
        contaOrigemId: origemId,
        contaDestinoId: destinoId,
        idempotencyKey: crypto.randomUUID(),
      });
      onTransferida();
      onClose();
    } catch (error) {
      setErro(
        error instanceof Error
          ? error.message
          : "Não foi possível concluir a transferência.",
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
        className="caixinhas-modal contas-transfer-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="transferir-contas-title"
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
        <p className="caixinhas-modal__eyebrow">MOVIMENTAÇÃO BANCÁRIA</p>
        <h2 id="transferir-contas-title">Transferir entre contas</h2>
        <p className="contas-transfer-intro">
          O valor sai de uma conta e entra na outra. Esta operação não altera
          suas caixinhas nem registra receita ou despesa.
        </p>
        {contasAtivas.length < 2 ? (
          <div className="contas-transfer-empty" role="status">
            <strong>Você precisa de pelo menos duas contas ativas.</strong>
            <p>
              Cadastre outra conta bancária para realizar uma transferência.
            </p>
          </div>
        ) : (
          <form onSubmit={confirmar}>
            <label className="field-group">
              <span className="field-label">1. Conta de origem</span>
              <select
                className="text-input"
                value={origemId}
                onChange={(event) => setOrigemId(event.target.value)}
                required
              >
                <option value="">Selecione de onde sai o dinheiro</option>
                {contasAtivas.map(({ conta, saldoAtualCentavos }) => (
                  <option key={conta.id} value={conta.id}>
                    {conta.nome} · {formatMoneyFromCents(saldoAtualCentavos)}
                  </option>
                ))}
              </select>
            </label>
            <label className="field-group">
              <span className="field-label">2. Conta de destino</span>
              <select
                className="text-input"
                value={destinoId}
                onChange={(event) => setDestinoId(event.target.value)}
                required
              >
                <option value="">Selecione para onde vai o dinheiro</option>
                {contasAtivas
                  .filter(({ conta }) => conta.id !== origemId)
                  .map(({ conta, saldoAtualCentavos }) => (
                    <option key={conta.id} value={conta.id}>
                      {conta.nome} · {formatMoneyFromCents(saldoAtualCentavos)}
                    </option>
                  ))}
              </select>
            </label>
            <label className="field-group">
              <span className="field-label">Valor da transferência</span>
              <input
                className="text-input"
                inputMode="decimal"
                value={valor}
                onChange={(event) => setValor(event.target.value)}
                required
              />
              {saldoInsuficiente && origem && (
                <span className="field-hint contas-transfer-error">
                  Saldo insuficiente. Disponível:{" "}
                  {formatMoneyFromCents(origem.saldoAtualCentavos)}.
                </span>
              )}
            </label>
            <label className="field-group">
              <span className="field-label">Descrição</span>
              <input
                className="text-input"
                value={descricao}
                onChange={(event) => setDescricao(event.target.value)}
                maxLength={120}
                required
              />
            </label>
            <label className="field-group">
              <span className="field-label">Data</span>
              <input
                className="text-input"
                type="date"
                value={dataMovimento}
                onChange={(event) => setDataMovimento(event.target.value)}
                required
              />
            </label>
            {origem && destino && valorValido && (
              <section
                className="contas-transfer-preview"
                aria-label="Prévia dos saldos após a transferência"
              >
                <strong>Prévia após a transferência</strong>
                <div>
                  <span>{origem.conta.nome}</span>
                  <b>{formatMoneyFromCents(saldoOrigemDepois)}</b>
                </div>
                <div>
                  <span>{destino.conta.nome}</span>
                  <b>{formatMoneyFromCents(saldoDestinoDepois)}</b>
                </div>
                <p>O saldo bancário consolidado permanece igual.</p>
              </section>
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
                <FiRepeat aria-hidden="true" />
                {salvando ? "Transferindo..." : "Confirmar transferência"}
              </button>
            </div>
          </form>
        )}
        {contasAtivas.length < 2 && (
          <div className="caixinhas-modal__actions">
            <button
              className="button-secondary"
              type="button"
              onClick={onClose}
            >
              Fechar
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

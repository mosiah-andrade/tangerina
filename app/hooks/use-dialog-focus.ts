"use client";

import { useEffect, useRef } from "react";

/**
 * Gerencia o foco de um diálogo modal sem mover o usuário diretamente para
 * um campo do formulário: o contêiner recebe o foco inicial, Tab fica preso
 * ao diálogo e Escape fecha e devolve o foco ao elemento acionador.
 */
export function useDialogFocus<T extends HTMLElement>(
  open: boolean,
  onClose: () => void,
  getReturnFocus?: () => HTMLElement | null,
) {
  const dialogRef = useRef<T>(null);
  const onCloseRef = useRef(onClose);
  const getReturnFocusRef = useRef(getReturnFocus);

  useEffect(() => {
    onCloseRef.current = onClose;
    getReturnFocusRef.current = getReturnFocus;
  }, [onClose, getReturnFocus]);

  useEffect(() => {
    if (!open) return;

    const dialog = dialogRef.current as T | null;
    if (dialog === null) return;
    const activeDialog: T = dialog;

    const previousFocus = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;

    activeDialog.focus({ preventScroll: true });

    function getFocusableElements() {
      return Array.from(
        activeDialog.querySelectorAll<HTMLElement>(
          [
            "a[href]",
            "area[href]",
            "button:not([disabled])",
            "input:not([disabled]):not([type='hidden'])",
            "select:not([disabled])",
            "textarea:not([disabled])",
            "iframe",
            "[contenteditable='true']",
            "[tabindex]:not([tabindex='-1'])",
          ].join(","),
        ),
      ).filter((element) =>
        element.getAttribute("aria-hidden") !== "true" &&
        element.getClientRects().length > 0
      );
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab") return;

      const focusable = getFocusableElements();
      if (focusable.length === 0) {
        event.preventDefault();
        activeDialog.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && (active === first || active === activeDialog || !activeDialog.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !activeDialog.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    }

    function handleFocusIn(event: FocusEvent) {
      if (event.target instanceof Node && !activeDialog.contains(event.target)) {
        activeDialog.focus({ preventScroll: true });
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("focusin", handleFocusIn);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("focusin", handleFocusIn);
      const returnFocus = getReturnFocusRef.current?.() ?? previousFocus;
      if (returnFocus?.isConnected && !returnFocus.hasAttribute("disabled")) {
        returnFocus.focus({ preventScroll: true });
      }
    };
  }, [open]);

  return dialogRef;
}

"use client";

import { useRouter } from "next/navigation";
import { FiArrowLeft } from "react-icons/fi";

type BackNavigationProps = { fallbackHref?: string; label?: string };

export function BackNavigation({
  fallbackHref = "/mais",
  label = "Voltar",
}: BackNavigationProps) {
  const router = useRouter();

  function voltar() {
    if (new URLSearchParams(window.location.search).get("origem") === "mais") {
      router.push("/mais");
      return;
    }
    if (window.history.length > 1) router.back();
    else router.push(fallbackHref);
  }

  return (
    <button
      className="page-back"
      type="button"
      onClick={voltar}
      aria-label="Voltar à página anterior"
    >
      <FiArrowLeft size={17} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}

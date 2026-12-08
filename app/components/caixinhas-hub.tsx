"use client";

import { useState } from "react";
import { Caixinhas } from "@/components/caixinhas";
import { MetasFinanceiras } from "@/components/metas-financeiras";

type Aba = "caixinhas" | "metas";

export function CaixinhasHub() {
  const [aba, setAba] = useState<Aba>("caixinhas");
  const tabs = (
    <nav className="caixinhas-hub-tabs" aria-label="Organização financeira">
      <button type="button" className={aba === "caixinhas" ? "is-active" : ""} aria-pressed={aba === "caixinhas"} onClick={() => setAba("caixinhas")}>Caixinhas</button>
      <button type="button" className={aba === "metas" ? "is-active" : ""} aria-pressed={aba === "metas"} onClick={() => setAba("metas")}>Metas</button>
    </nav>
  );
  return aba === "caixinhas"
    ? <Caixinhas headerAddon={tabs} />
    : <MetasFinanceiras embedded headerAddon={tabs} />;
}

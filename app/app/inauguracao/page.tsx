"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { FiCheck, FiDownload, FiScissors } from "react-icons/fi";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export default function InauguracaoPage() {
  const [cut, setCut] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(
    null,
  );
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const handleInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  async function installApp() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setInstallPrompt(null);
  }

  return (
    <main className={`launch-page ${cut ? "is-cut" : "is-uncut"}`}>
      <header className="launch-nav">
        <div className="launch-brand">
          <Image
            src="/favicon.svg"
            alt=""
            width={38}
            height={38}
            priority
            unoptimized
          />
          <span>Tangerina</span>
        </div>
        <span className="launch-edition">INAUGURAÇÃO · 2026</span>
      </header>

      <section className="launch-stage" aria-label="Inauguração do Tangerina">
        <div className="launch-glow" aria-hidden="true" />
        <div className="launch-content">
          <p className="launch-kicker">
            <span /> Um novo começo
          </p>

          <div className="launch-emblem" aria-hidden="true">
            <Image
              src="/favicon.svg"
              alt=""
              width={68}
              height={68}
              unoptimized
            />
          </div>

          <div className="launch-reveal" aria-live="polite">
            <p className="launch-overline">Com alegria, anunciamos</p>
            <h1>
              O Tangerina
              <br />
              <em>está inaugurado.</em>
            </h1>
            <p className="launch-description">
              Clareza para cuidar do seu dinheiro. Leve sua organização
              financeira com você: instale o Tangerina como aplicativo no seu
              dispositivo.
            </p>
          </div>

          <div className="ribbon-scene">
            <div className="ribbon ribbon--left" aria-hidden="true" />
            <div className="ribbon ribbon--right" aria-hidden="true" />
            <div className="ribbon-knot" aria-hidden="true" />
            <button
              type="button"
              className="ribbon-cut-button"
              onClick={() => setCut(true)}
              disabled={cut}
              aria-label="Cortar a fita e inaugurar o Tangerina"
            >
              <FiScissors aria-hidden="true" />
              <span>{cut ? "Fita cortada" : "Cortar a fita"}</span>
            </button>
            <span className="ribbon-spark ribbon-spark--one" aria-hidden="true">
              ✦
            </span>
            <span className="ribbon-spark ribbon-spark--two" aria-hidden="true">
              ✧
            </span>
          </div>

          <p className="launch-instruction">
            {cut
              ? "A inauguração começou. Agora, leve o Tangerina com você."
              : "A tesoura está em suas mãos. Corte a fita para inaugurar."}
          </p>

          <div className="launch-install">
            {installed ? (
              <p className="launch-installed" role="status">
                <FiCheck aria-hidden="true" /> Tangerina instalado neste
                dispositivo.
              </p>
            ) : installPrompt ? (
              <button className="launch-install-button" onClick={installApp}>
                <FiDownload aria-hidden="true" /> Instalar o PWA
              </button>
            ) : (
              <a className="launch-install-button" href="/">
                <FiDownload aria-hidden="true" /> Baixar / instalar o PWA
              </a>
            )}
            {!installed && (
              <p className="launch-install-help">
                {installPrompt
                  ? "Seu navegador permite a instalação direta."
                  : "Abra o Tangerina e escolha “Instalar aplicativo” ou “Adicionar à tela inicial” no menu do navegador."}
              </p>
            )}
          </div>
        </div>
        <span className="launch-side-note" aria-hidden="true">
          CLAREZA PARA FLORESCER
        </span>
      </section>
      <footer className="launch-footer">
        <Image src="/favicon.svg" alt="" width={25} height={25} unoptimized />
        <span>Feito para organizar. Criado para florescer.</span>
      </footer>
    </main>
  );
}

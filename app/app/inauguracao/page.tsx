"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { FiDownload, FiPlay } from "react-icons/fi";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export default function InauguracaoPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [finished, setFinished] = useState(false);
  const [installPrompt, setInstallPrompt] =
    useState<InstallPromptEvent | null>(null);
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

  async function startVideo() {
    if (!videoRef.current || playing || finished) return;
    try {
      await videoRef.current.play();
      setPlaying(true);
    } catch {
      setPlaying(false);
    }
  }

  async function installApp() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setInstallPrompt(null);
  }

  return (
    <main className="launch-video-page">
      <video
        ref={videoRef}
        className="launch-video"
        src="/inauguracao/video.mp4"
        playsInline
        preload="auto"
        onEnded={() => {
          setPlaying(false);
          setFinished(true);
        }}
        aria-label="Animação de inauguração do Tangerina"
      />

      {!playing && !finished && (
        <button
          type="button"
          className="launch-video-start"
          onClick={startVideo}
          aria-label="Reproduzir vídeo de inauguração"
        >
          <span className="launch-video-play-icon">
            <FiPlay aria-hidden="true" />
          </span>
          <span>Toque para inaugurar</span>
        </button>
      )}

      {finished && (
        <section className="launch-video-finish" aria-live="polite">
          {installed ? (
            <p className="launch-video-installed" role="status">
              Tangerina instalado neste dispositivo.
            </p>
          ) : installPrompt ? (
            <button
              type="button"
              className="launch-video-install"
              onClick={installApp}
            >
              <FiDownload aria-hidden="true" />
              Instalar o Tangerina
            </button>
          ) : (
            <Link className="launch-video-install" href="/">
              <FiDownload aria-hidden="true" />
              Instalar o Tangerina
            </Link>
          )}
          {!installed && !installPrompt && (
            <p>
              No menu do navegador, escolha “Instalar aplicativo” ou
              “Adicionar à tela inicial”.
            </p>
          )}
        </section>
      )}
    </main>
  );
}

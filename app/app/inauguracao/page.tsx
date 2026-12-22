"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  FiArrowDown,
  FiArrowRight,
  FiArrowUpRight,
  FiCheck,
  FiDownload,
  FiLock,
  FiPieChart,
  FiSmartphone,
  FiTarget,
  FiTrendingUp,
} from "react-icons/fi";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export default function InauguracaoPage() {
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
    <main className="launch-page">
      <nav className="launch-nav" aria-label="Navegação da página">
        <Link
          href="/inauguracao"
          className="launch-brand"
          aria-label="Tangerina — início"
        >
          <Image
            src="/favicon.svg"
            alt=""
            width={42}
            height={42}
            priority
            unoptimized
          />
          <span>Tangerina</span>
        </Link>
        <a className="launch-nav-link" href="#experiencia">
          Conheça o Tangerina <FiArrowUpRight aria-hidden="true" />
        </a>
      </nav>

      <section className="launch-hero" aria-labelledby="launch-title">
        <div className="launch-orbit launch-orbit--one" aria-hidden="true" />
        <div className="launch-orbit launch-orbit--two" aria-hidden="true" />
        <div className="launch-hero-inner">
          <p className="launch-kicker">
            <span /> Um novo capítulo começa agora
          </p>
          <div className="launch-emblem" aria-hidden="true">
            <Image
              src="/favicon.svg"
              alt=""
              width={82}
              height={82}
              priority
              unoptimized
            />
          </div>
          <p className="launch-overline">É com alegria que anunciamos</p>
          <h1 id="launch-title">
            O Tangerina
            <br />
            <em>está inaugurado.</em>
          </h1>
          <p className="launch-lead">
            Um jeito mais leve, claro e consciente de cuidar do seu dinheiro.
            Sua organização financeira acaba de ganhar um novo lugar para
            florescer.
          </p>

          <div
            className="ribbon-stage"
            aria-label="Animação de inauguração com corte de fita"
          >
            <span className="ribbon ribbon--left" aria-hidden="true" />
            <span className="ribbon ribbon--right" aria-hidden="true" />
            <span className="ribbon-knot" aria-hidden="true" />
            <span className="ribbon-scissors" aria-hidden="true">
              ✂
            </span>
            <span className="ribbon-spark ribbon-spark--one" aria-hidden="true">
              ✦
            </span>
            <span className="ribbon-spark ribbon-spark--two" aria-hidden="true">
              ✧
            </span>
          </div>
          <p className="launch-caption">Um pequeno gesto. Um grande começo.</p>

          <div className="launch-actions">
            <Link
              href="/dashboard"
              className="launch-button launch-button--primary"
            >
              Entrar no Tangerina <FiArrowRight aria-hidden="true" />
            </Link>
            {installPrompt ? (
              <button
                className="launch-button launch-button--outline"
                onClick={installApp}
              >
                <FiDownload aria-hidden="true" /> Instalar aplicativo
              </button>
            ) : (
              <a
                className="launch-button launch-button--outline"
                href="#instalar"
              >
                <FiSmartphone aria-hidden="true" /> Como instalar
              </a>
            )}
          </div>
          {installed && (
            <p className="launch-installed" role="status">
              <FiCheck aria-hidden="true" /> Tangerina instalado neste
              dispositivo.
            </p>
          )}
          <a className="launch-scroll" href="#experiencia">
            Descubra o que floresce por aqui <FiArrowDown aria-hidden="true" />
          </a>
        </div>
        <span className="launch-side-note" aria-hidden="true">
          CLAREZA PARA FLORESCER · DESDE 2026
        </span>
      </section>

      <section className="launch-intro" id="experiencia">
        <div className="launch-section-heading">
          <p className="launch-kicker">
            <span /> Organização que floresce
          </p>
          <h2>
            Seu dinheiro, com
            <br />
            <em>mais intenção.</em>
          </h2>
          <p>
            O Tangerina reúne o que importa para você entender seus movimentos,
            cuidar dos seus planos e tomar decisões com tranquilidade.
          </p>
        </div>
        <div className="launch-feature-grid">
          <article className="launch-feature launch-feature--large">
            <span className="launch-feature-icon">
              <FiPieChart aria-hidden="true" />
            </span>
            <p className="launch-feature-index">01 / ORGANIZAÇÃO</p>
            <h3>
              Veja o todo.
              <br />
              Entenda cada parte.
            </h3>
            <p>
              Acompanhe contas, receitas, despesas e transferências em uma visão
              mais clara da sua vida financeira.
            </p>
            <div className="launch-mini-bars" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
            </div>
          </article>
          <article className="launch-feature launch-feature--green">
            <span className="launch-feature-icon">
              <FiTarget aria-hidden="true" />
            </span>
            <p className="launch-feature-index">02 / OBJETIVOS</p>
            <h3>
              Pequenos passos.
              <br />
              Planos possíveis.
            </h3>
            <p>
              Crie caixinhas e acompanhe o progresso dos objetivos que fazem
              sentido para você.
            </p>
            <div className="launch-goal" aria-hidden="true">
              <span>
                <i />
              </span>
              <b>Seu próximo objetivo</b>
              <small>Progresso que inspira</small>
            </div>
          </article>
          <article className="launch-feature">
            <span className="launch-feature-icon">
              <FiTrendingUp aria-hidden="true" />
            </span>
            <p className="launch-feature-index">03 / VISÃO</p>
            <h3>
              Decida com
              <br />
              mais confiança.
            </h3>
            <p>
              Consulte históricos e relatórios para reconhecer padrões e
              acompanhar sua evolução.
            </p>
          </article>
        </div>
      </section>

      <section className="launch-install" id="instalar">
        <div className="launch-install-copy">
          <p className="launch-kicker">
            <span /> Sempre por perto
          </p>
          <h2>
            Seu espaço financeiro.
            <br />
            <em>No seu dispositivo.</em>
          </h2>
          <p>
            Você pode usar o Tangerina pelo navegador ou instalá-lo como
            aplicativo (PWA), quando seu dispositivo oferecer essa opção.
          </p>
          <div className="launch-install-actions">
            {installPrompt ? (
              <button
                className="launch-button launch-button--primary"
                onClick={installApp}
              >
                <FiDownload aria-hidden="true" /> Instalar agora
              </button>
            ) : (
              <Link
                href="/dashboard"
                className="launch-button launch-button--primary"
              >
                Abrir aplicativo <FiArrowRight aria-hidden="true" />
              </Link>
            )}
            <a
              className="launch-text-link"
              href="https://tangerina-bay.vercel.app/"
              target="_blank"
              rel="noreferrer"
            >
              Abrir em nova aba <FiArrowUpRight aria-hidden="true" />
            </a>
          </div>
          <ul className="launch-install-steps">
            <li>
              <strong>Android / Chrome</strong>
              <span>
                Abra o Tangerina e use “Instalar aplicativo” ou “Adicionar à
                tela inicial” no menu do navegador.
              </span>
            </li>
            <li>
              <strong>iPhone / Safari</strong>
              <span>
                Toque em Compartilhar e escolha “Adicionar à Tela de Início”.
              </span>
            </li>
            <li>
              <strong>Computador</strong>
              <span>
                No Chrome ou Edge, use o ícone de instalação na barra de
                endereço, quando disponível.
              </span>
            </li>
          </ul>
        </div>
        <div className="launch-device-card">
          <div className="launch-device-top">
            <span />
            <span />
            <span />
          </div>
          <div className="launch-device-content">
            <Image
              src="/favicon.svg"
              alt=""
              width={54}
              height={54}
              unoptimized
            />
            <strong>Tangerina</strong>
            <span>Clareza para florescer.</span>
            <div className="launch-device-line" />
            <div className="launch-device-row">
              <i />
              <i />
              <i />
            </div>
            <div className="launch-device-row launch-device-row--short">
              <i />
              <i />
            </div>
          </div>
          <span className="launch-device-stamp">
            <FiSmartphone aria-hidden="true" /> PWA
          </span>
        </div>
      </section>

      <section className="launch-privacy">
        <FiLock aria-hidden="true" />
        <div>
          <strong>Seus dados ficam no seu dispositivo.</strong>
          <p>
            O Tangerina é local-first: as informações financeiras são
            armazenadas no navegador. Não há sincronização automática entre
            dispositivos. Faça backups regularmente.
          </p>
        </div>
      </section>

      <footer className="launch-footer">
        <Link href="/inauguracao" className="launch-brand">
          <Image src="/favicon.svg" alt="" width={34} height={34} unoptimized />
          <span>Tangerina</span>
        </Link>
        <p>Feito para organizar. Criado para florescer.</p>
        <Link href="/dashboard">
          Entrar no aplicativo <FiArrowUpRight aria-hidden="true" />
        </Link>
      </footer>
    </main>
  );
}

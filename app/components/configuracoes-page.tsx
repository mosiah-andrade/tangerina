"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  FiCheck,
  FiEye,
  FiHardDrive,
  FiMoon,
  FiShield,
  FiType,
} from "react-icons/fi";
import { BackNavigation } from "@/components/back-navigation";
import { AppBrand } from "@/components/app-brand";
import { BottomNavigation } from "@/components/bottom-navigation";

type Preferences = {
  highContrast: boolean;
  largeText: boolean;
  reduceMotion: boolean;
};

const STORAGE_KEY = "tangerina:preferences:v1";
const DEFAULT_PREFERENCES: Preferences = {
  highContrast: false,
  largeText: false,
  reduceMotion: false,
};

const DEFAULT_SNAPSHOT = JSON.stringify(DEFAULT_PREFERENCES);
let fallbackSnapshot = DEFAULT_SNAPSHOT;

function getPreferencesSnapshot(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? fallbackSnapshot;
  } catch {
    return fallbackSnapshot;
  }
}

function subscribePreferences(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener("tangerina:preferences-change", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("tangerina:preferences-change", onChange);
  };
}

function savePreferencesSnapshot(preferences: Preferences) {
  fallbackSnapshot = JSON.stringify(preferences);
  try {
    localStorage.setItem(STORAGE_KEY, fallbackSnapshot);
  } catch {
    // A preferência continua disponível durante esta sessão.
  }
  window.dispatchEvent(new Event("tangerina:preferences-change"));
}

function applyPreferences(preferences: Preferences) {
  const root = document.documentElement;
  root.dataset.contrast = preferences.highContrast ? "high" : "normal";
  root.dataset.textSize = preferences.largeText ? "large" : "normal";
  root.dataset.motion = preferences.reduceMotion ? "reduced" : "normal";
}

export function ConfiguracoesPage() {
  const snapshot = useSyncExternalStore(
    subscribePreferences,
    getPreferencesSnapshot,
    () => DEFAULT_SNAPSHOT,
  );
  const preferences = useMemo(() => {
    try {
      const parsed = JSON.parse(snapshot) as Partial<Preferences>;
      return {
        highContrast: parsed.highContrast === true,
        largeText: parsed.largeText === true,
        reduceMotion: parsed.reduceMotion === true,
      };
    } catch {
      return DEFAULT_PREFERENCES;
    }
  }, [snapshot]);
  const [storage, setStorage] = useState<string>("Consultando armazenamento…");

  useEffect(() => {
    applyPreferences(preferences);
  }, [preferences]);

  useEffect(() => {
    if (navigator.storage?.estimate) {
      void navigator.storage
        .estimate()
        .then(({ usage, quota }) => {
          if (
            typeof usage !== "number" ||
            typeof quota !== "number" ||
            quota <= 0
          ) {
            setStorage("Informação indisponível neste navegador");
            return;
          }
          const used = usage / 1024 / 1024;
          const total = quota / 1024 / 1024;
          setStorage(
            `${used.toFixed(1)} MB utilizados de até ${Math.round(total)} MB disponíveis`,
          );
        })
        .catch(() => setStorage("Informação indisponível neste navegador"));
    } else {
      queueMicrotask(() =>
        setStorage("Este navegador não informa o uso de armazenamento"),
      );
    }
  }, []);

  function updatePreference<K extends keyof Preferences>(
    key: K,
    value: Preferences[K],
  ) {
    const next = { ...preferences, [key]: value };
    savePreferencesSnapshot(next);
  }

  return (
    <>
      <main className="app-shell settings-page">
        <header className="app-header">
          <BackNavigation />
          <AppBrand />
        </header>

        <section className="dashboard-greeting settings-intro">
          <p>SUA EXPERIÊNCIA</p>
          <h1>Configurações</h1>
          <span>Personalize sua experiência no Tangerina.</span>
        </section>

        <section
          className="settings-section"
          aria-labelledby="settings-appearance"
        >
          <div className="settings-section__heading">
            <span className="settings-section__icon">
              <FiEye size={19} />
            </span>
            <div>
              <h2 id="settings-appearance">Aparência e leitura</h2>
              <p>Ajustes visuais aplicados neste dispositivo.</p>
            </div>
          </div>
          <div className="settings-options">
            <div className="settings-option">
              <span className="settings-option__symbol">
                <FiEye size={17} />
              </span>
              <span className="settings-option__copy">
                <strong>Alto contraste</strong>
                <small>Reforça bordas, textos e elementos importantes.</small>
              </span>
              <button
                type="button"
                className={`settings-switch ${preferences.highContrast ? "is-on" : ""}`}
                role="switch"
                aria-checked={preferences.highContrast}
                aria-label="Ativar alto contraste"
                onClick={() =>
                  updatePreference("highContrast", !preferences.highContrast)
                }
              >
                <span />
              </button>
            </div>
            <div className="settings-option">
              <span className="settings-option__symbol">
                <FiType size={17} />
              </span>
              <span className="settings-option__copy">
                <strong>Texto ampliado</strong>
                <small>
                  Aumenta levemente o tamanho dos textos da interface.
                </small>
              </span>
              <button
                type="button"
                className={`settings-switch ${preferences.largeText ? "is-on" : ""}`}
                role="switch"
                aria-checked={preferences.largeText}
                aria-label="Ativar texto ampliado"
                onClick={() =>
                  updatePreference("largeText", !preferences.largeText)
                }
              >
                <span />
              </button>
            </div>
            <div className="settings-option">
              <span className="settings-option__symbol">
                <FiMoon size={17} />
              </span>
              <span className="settings-option__copy">
                <strong>Reduzir animações</strong>
                <small>
                  Evita movimentos decorativos e transições não essenciais.
                </small>
              </span>
              <button
                type="button"
                className={`settings-switch ${preferences.reduceMotion ? "is-on" : ""}`}
                role="switch"
                aria-checked={preferences.reduceMotion}
                aria-label="Reduzir animações"
                onClick={() =>
                  updatePreference("reduceMotion", !preferences.reduceMotion)
                }
              >
                <span />
              </button>
            </div>
          </div>
          <p className="settings-footnote">
            O tema claro é o padrão atual do Tangerina. Outros temas ainda não
            estão disponíveis.
          </p>
        </section>

        <section className="settings-section" aria-labelledby="settings-data">
          <div className="settings-section__heading">
            <span className="settings-section__icon">
              <FiHardDrive size={19} />
            </span>
            <div>
              <h2 id="settings-data">Seus dados</h2>
              <p>Entenda onde suas informações ficam armazenadas.</p>
            </div>
          </div>
          <div className="settings-info-card">
            <div>
              <strong>Armazenamento neste dispositivo</strong>
              <span>{storage}</span>
            </div>
            <p>
              As informações financeiras ficam armazenadas localmente no
              navegador, usando o banco de dados do Tangerina. O uso exibido é
              uma estimativa do navegador e pode incluir outros dados do site.
            </p>
            <Link href="/mais" className="settings-inline-link">
              Acessar backup e restauração <span aria-hidden="true">→</span>
            </Link>
          </div>
          <div className="settings-info-card settings-info-card--privacy">
            <span className="settings-privacy-title">
              <FiShield size={17} /> Privacidade e segurança
            </span>
            <p>
              Seus registros financeiros são mantidos no armazenamento local
              deste navegador. Limpar os dados do site, trocar de navegador ou
              dispositivo pode tornar essas informações indisponíveis.
            </p>
            <p>
              Faça backups periódicos e guarde o arquivo em um local seguro. A
              exportação e a restauração ficam em <strong>Mais opções</strong>.
            </p>
            <p>
              O Tangerina não sincroniza seus dados entre dispositivos e não
              exige uma conta online. Em dispositivos compartilhados, outras
              pessoas com acesso ao seu perfil do navegador podem acessar os
              dados do aplicativo. Use um perfil protegido e bloqueie o
              dispositivo quando não estiver utilizando.
            </p>
            <p>
              Esta versão não oferece bloqueio por PIN ou senha nem criptografia
              adicional dos registros no navegador. O armazenamento local não
              deve ser considerado um cofre de segurança.
            </p>
          </div>
        </section>

        <div className="settings-status" role="status" aria-live="polite">
          <FiCheck size={15} /> Preferências salvas automaticamente neste
          dispositivo.
        </div>
      </main>
      <BottomNavigation active="/mais" />
    </>
  );
}

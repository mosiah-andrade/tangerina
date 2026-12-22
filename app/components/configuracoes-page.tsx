"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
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

function applyPreferences(preferences: Preferences) {
  const root = document.documentElement;
  root.dataset.contrast = preferences.highContrast ? "high" : "normal";
  root.dataset.textSize = preferences.largeText ? "large" : "normal";
  root.dataset.motion = preferences.reduceMotion ? "reduced" : "normal";
}

export function ConfiguracoesPage() {
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);
  const [loaded, setLoaded] = useState(false);
  const [storage, setStorage] = useState<string>("Consultando armazenamento…");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<Preferences>;
        const next = {
          highContrast: parsed.highContrast === true,
          largeText: parsed.largeText === true,
          reduceMotion: parsed.reduceMotion === true,
        };
        setPreferences(next);
        applyPreferences(next);
      }
    } catch {
      // Preferências inválidas ou indisponíveis não impedem o uso do app.
    }
    setLoaded(true);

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
      setStorage("Este navegador não informa o uso de armazenamento");
    }
  }, []);

  function updatePreference<K extends keyof Preferences>(
    key: K,
    value: Preferences[K],
  ) {
    const next = { ...preferences, [key]: value };
    setPreferences(next);
    applyPreferences(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // A preferência continua aplicada durante esta sessão.
    }
  }

  return (
    <>
      <main className="app-shell settings-page">
        <header className="app-header">
          <AppBrand />
          <BackNavigation />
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
                disabled={!loaded}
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
                disabled={!loaded}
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
                disabled={!loaded}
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

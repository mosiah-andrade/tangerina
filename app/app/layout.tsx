import type { Metadata } from "next";
import { AppStartup } from "@/components/app-startup";
import { ServiceWorkerRegistration } from "@/components/service-worker-registration";
import "./globals.css";
import "./styles/mais.css";\nimport "./styles/configuracoes.css";
import "./styles/caixinhas.css";
import "./styles/relatorios.css";

export const metadata: Metadata = {
  title: "Tangerina Financeiro",
  description: "Organize suas finanças com clareza e tranquilidade.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body>
        <ServiceWorkerRegistration />
        <AppStartup>{children}</AppStartup>
      </body>
    </html>
  );
}

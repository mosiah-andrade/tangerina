import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Tangerina Financeiro",
    short_name: "Tangerina",
    description: "Organize suas finanças com clareza e tranquilidade.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#F9F8F3",
    theme_color: "#0B3C2A",
    lang: "pt-BR",
    categories: ["finance", "productivity"],
    icons: [
      {
        src: "/favicon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}

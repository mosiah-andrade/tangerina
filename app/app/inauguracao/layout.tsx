import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Inauguração | Tangerina Financeiro",
  description:
    "Conheça o Tangerina, organize sua vida financeira e instale o aplicativo como PWA.",
};

export default function InauguracaoLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}

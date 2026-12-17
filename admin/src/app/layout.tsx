import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FinView · Administração",
  robots: { index: false, follow: false },
};

export default function Raiz({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}

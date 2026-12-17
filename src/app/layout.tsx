import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { Toaster } from "@/shared/ui/sonner";
import { cn } from "@/shared/utils";
import "./globals.css";

// A IBM Plex não é variável: cada peso usado precisa ser carregado.
const plexSans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  title: "FinView",
  description: "Controle financeiro pessoal",
  // Ícone da aba: src/app/icon.svg (o mesmo desenho do <Marca>), com PNG para navegadores sem favicon em SVG.
  // Precisa estar aqui: definir `icons` no layout tira o link que o Next criaria sozinho para o icon.svg.
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icones/icone-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/icones/apple-touch-icon.png",
  },
  // iPhone: abre em tela cheia quando instalado na tela de início.
  appleWebApp: { capable: true, title: "FinView", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f7f4" },
    { media: "(prefers-color-scheme: dark)", color: "#10100f" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={cn("h-full antialiased", plexSans.variable, plexMono.variable)}>
      <body className="flex min-h-full flex-col">
        {children}
        <Toaster position="top-center" />
      </body>
    </html>
  );
}

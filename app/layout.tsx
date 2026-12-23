import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";
import { SITE_NAME, SITE_URL } from "@/lib/site";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Sistema de inventario, ventas y cobranzas para pymes | DeveloClick", template: "%s | DeveloClick" },
  description: "Controla stock, cotizaciones, ventas y cuentas por cobrar desde el celular o la computadora.",
  applicationName: SITE_NAME,
  icons: { icon: "/imagenes/favicon.png", apple: "/imagenes/develoclick_simbolo.png" },
  verification: { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={geist.variable} data-scroll-behavior="smooth">
      <body className="font-sans">{children}</body>
    </html>
  );
}

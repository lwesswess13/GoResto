import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans, Playfair_Display } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/shared/Header";
import { Footer } from "@/components/shared/Footer";
import { AppShellChrome } from "@/components/shared/AppShellChrome";
import { AuthProvider } from "@/components/shared/AuthProvider";
import { PwaRegister } from "@/components/shared/PwaRegister";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-heading",
});

const playfairDisplay = Playfair_Display({
  subsets: ["latin"],
  weight: ["600", "700"],
  display: "swap",
  variable: "--font-serif",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.AUTH_URL || "https://goresto.dz"),
  title: {
    default: "GoResto — Réserver un restaurant à Alger en ligne",
    template: "%s | GoResto Alger",
  },
  description:
    "Réservez votre table dans les meilleurs restaurants à Alger (Hydra, Sidi Yahia, El Biar, Ben Aknoun, Alger Centre, Bab Ezzouar). Disponibilités en direct et menus en DA.",
  openGraph: {
    type: "website",
    locale: "fr_DZ",
    siteName: "GoResto Alger",
    title: "GoResto — Réserver un restaurant à Alger en ligne",
    description:
      "Découvrez et réservez les meilleures tables d'Alger : disponibilités en direct, cartes en DA et confirmation immédiate.",
  },
  manifest: "/manifest.webmanifest",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="fr"
      className={`${inter.variable} ${plusJakartaSans.variable} ${playfairDisplay.variable}`}
    >
      <body className="font-sans antialiased">
        <AuthProvider>
          <PwaRegister />
          <AppShellChrome header={<Header />} footer={<Footer />}>
            {children}
          </AppShellChrome>
        </AuthProvider>
      </body>
    </html>
  );
}

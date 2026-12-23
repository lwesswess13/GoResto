import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans, Playfair_Display } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/shared/Header";
import { Footer } from "@/components/shared/Footer";
import { AppShellChrome } from "@/components/shared/AppShellChrome";
import { AuthProvider } from "@/components/shared/AuthProvider";
import { PwaRegister } from "@/components/shared/PwaRegister";
import { TableAutoRedirect } from "@/components/shared/TableAutoRedirect";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-heading",
});

const playfairDisplay = Playfair_Display({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-serif",
});

export const metadata: Metadata = {
  title: "GoResto - Réservation de tables à Alger",
  description: "Réservez vos tables dans les meilleurs restaurants d'Alger.",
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
          <TableAutoRedirect />
          <AppShellChrome header={<Header />} footer={<Footer />}>
            {children}
          </AppShellChrome>
        </AuthProvider>
      </body>
    </html>
  );
}

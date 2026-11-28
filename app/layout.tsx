import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { AppShell } from "@/components/layout/app-shell";
import { Providers } from "@/components/layout/providers";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "CPNS Formasi Explorer", template: "%s | CPNS Formasi Explorer" },
  description: "Telusuri formasi CPNS, kualifikasi pendidikan, lokasi penempatan, dan dokumen pengumuman.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body className={GeistSans.variable}>
        <Providers><AppShell>{children}</AppShell></Providers>
      </body>
    </html>
  );
}

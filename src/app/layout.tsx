import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MADE EASY GATE Test Series & Analytics",
  description:
    "Full-featured GATE CBT Test Series Platform (EC & DA) with TCS iON Exam Simulator, Scientific Calculator, and Performance Analytics.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}

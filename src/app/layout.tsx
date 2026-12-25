import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CAMPUSGIT | Rajeev Gandhi Memorial College of Engineering and Technology",
  description:
    "Centralized GitHub Management System for Rajeev Gandhi Memorial College of Engineering and Technology (RGMCET)",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-white text-slate-900 flex flex-col">
        {children}
      </body>
    </html>
  );
}

import Link from "next/link";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "WaaS Shift MVP",
  description: "Shift scheduling and field reporting starter app"
};

export default function RootLayout({
  children
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <main className="shell">
          <header className="topbar">
            <Link href="/" className="brand">
              WaaS Shift MVP
            </Link>
            <nav className="menu">
              <Link href="/dashboard">Dashboard</Link>
              <Link href="/schedule">Schedule</Link>
              <Link href="/report">Report</Link>
              <Link href="/login">Login</Link>
            </nav>
          </header>
          {children}
        </main>
      </body>
    </html>
  );
}

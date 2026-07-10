import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pharos HR",
  description: "Multi-tenant HR for field and office teams",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

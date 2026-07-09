import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pharos Fire Door Inspections",
  description:
    "Quarterly fire door inspection management for the Building Safety Act 2022",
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

import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Oratory Coach",
  description: "Local-first speech delivery feedback for uploaded videos.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

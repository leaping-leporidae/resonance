import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Resonance | Stories that reflect their world",
  description: "Discover children’s books for the experiences that matter.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}

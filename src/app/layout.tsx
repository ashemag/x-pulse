import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "X Pulse",
  description: "What's moving on X today across AI, frontier tech, robotics, life sciences and national security.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans">{children}</body>
    </html>
  );
}

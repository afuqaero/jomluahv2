import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { PageScrollButtons } from "./components/ScrollButtons";
import GuideTour from "./components/GuideTour";
import { ThemeProvider } from "./components/useAppTheme";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "JomLuah! An AI Companion for Student Emotional Well-Being",
  description: "An AI companion for student emotional well-being at UTHM",
  manifest: "/manifest.json",
  icons: { icon: "/images/ai-companion-avatar.png", apple: "/images/ai-companion-avatar.png" },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakartaSans.variable} antialiased`}
    >
      <body className="min-h-screen flex flex-col">
        <ThemeProvider>
          {children}
          <PageScrollButtons />
          <GuideTour />
        </ThemeProvider>
        <script dangerouslySetInnerHTML={{ __html: `if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js'));` }} />
        <Analytics />
      </body>
    </html>
  );
}

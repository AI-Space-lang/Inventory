import type { Metadata, Viewport } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import "./globals.css";
import { HeaderContainer } from "@/components/layout/HeaderContainer";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { cn } from "@/lib/utils";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

const playfair = Playfair_Display({
  variable: "--font-serif",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Premium Retail | Shop",
  description: "A refined shopping experience",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={cn(inter.variable, playfair.variable, "h-full antialiased scroll-smooth")}
    >
      <body className="flex min-h-full flex-col bg-white text-zinc-900 overflow-x-hidden selection:bg-zinc-100">
        <HeaderContainer />
        <CartDrawer />
        <main className="relative flex-1">
          {children}
        </main>
      </body>
    </html>
  );
}

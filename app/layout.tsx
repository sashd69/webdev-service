import type { Metadata, Viewport } from "next"
import { Inter_Tight, JetBrains_Mono } from "next/font/google"
import "./globals.css"
import { STUDIO_NAME } from "@/lib/site"

const sans = Inter_Tight({
  variable: "--font-inter-tight",
  subsets: ["latin"],
})

const mono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
})

export const metadata: Metadata = {
  title: `${STUDIO_NAME} · Something is being built for you`,
  description: "Custom website design. Reveal a style, pick it, and brief us. Pricing is tailored to your brief.",
}

export const viewport: Viewport = {
  themeColor: "#07070a",
  colorScheme: "dark",
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`dark ${sans.variable} ${mono.variable} antialiased`}>
      <body className="min-h-svh overflow-x-clip bg-[#07070a] text-white">{children}</body>
    </html>
  )
}

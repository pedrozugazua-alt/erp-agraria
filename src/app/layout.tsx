import type { Metadata, Viewport } from "next"
import { Toaster } from "sonner"
import localFont from "next/font/local"
import "./globals.css"

// Fuentes guardadas en el proyecto (src/app/fonts, licencia OFL): bajarlas de
// Google en cada build fallaba de forma intermitente y tiraba el deploy.
const manrope = localFont({
  variable: "--font-sans",
  src: [{ path: "./fonts/manrope-latin-wght-normal.woff2", weight: "200 800", style: "normal" }],
  display: "swap",
})

const ibmPlexSerif = localFont({
  variable: "--font-serif",
  src: [
    { path: "./fonts/ibm-plex-serif-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/ibm-plex-serif-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
  display: "swap",
})


export const metadata: Metadata = {
  title: "ERP Agraria",
  description: "Sistema de Gestión — Educación Agropecuaria",
}

// El auto-zoom de Safari/Chrome móvil al enfocar inputs se evita con
// `font-size: 16px` en los controles (ver globals.css), NO bloqueando el zoom:
// en el campo hace falta poder agrandar una planilla densa.
// Leaflet maneja su propio zoom.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Android/Chrome: el teclado achica el viewport (dvh) en vez de taparlo.
  interactiveWidget: "resizes-content",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="es"
      className={`${manrope.variable} ${ibmPlexSerif.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">
        {children}
        <Toaster position="bottom-right" richColors />
      </body>
    </html>
  )
}

import type { Metadata, Viewport } from "next"
import { Toaster } from "sonner"
import { Manrope, IBM_Plex_Serif } from "next/font/google"
import "./globals.css"

const manrope = Manrope({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
})

const ibmPlexSerif = IBM_Plex_Serif({
  variable: "--font-serif",
  subsets: ["latin"],
  weight: ["400", "600"],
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

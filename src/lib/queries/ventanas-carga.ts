import { createClient } from "@/lib/supabase/server"

export type TipoVentana = "avance" | "cuatrimestre"

/** Clave única de una ventana en el mapa. */
export function ventanaKey(tipo: TipoVentana, clave: string): string {
  return `${tipo}:${clave}`
}

/**
 * Mapa de estado de las ventanas de carga del ciclo: `${tipo}:${clave}` -> abierta.
 * Fila ausente = cerrada (default). Resiliente a que la tabla no exista aún.
 */
export async function getVentanasCarga(
  escuelaId: string,
  cicloId: string,
): Promise<Record<string, boolean>> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("ventanas_carga")
    .select("tipo, clave, abierta")
    .eq("escuela_id", escuelaId)
    .eq("ciclo_lectivo_id", cicloId)

  const map: Record<string, boolean> = {}
  for (const v of (data ?? []) as { tipo: TipoVentana; clave: string; abierta: boolean }[]) {
    map[ventanaKey(v.tipo, v.clave)] = v.abierta
  }
  return map
}

/** ¿Está abierta una instancia puntual? (fila ausente = cerrada). */
export async function ventanaAbierta(
  escuelaId: string,
  cicloId: string,
  tipo: TipoVentana,
  clave: string,
): Promise<boolean> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("ventanas_carga")
    .select("abierta")
    .eq("escuela_id", escuelaId)
    .eq("ciclo_lectivo_id", cicloId)
    .eq("tipo", tipo)
    .eq("clave", clave)
    .maybeSingle()
  return (data as { abierta: boolean } | null)?.abierta ?? false
}

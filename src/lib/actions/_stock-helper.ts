import type { SupabaseClient } from "@supabase/supabase-js"

/**
 * Ajusta el stock de un producto en un entorno por un delta (con signo).
 * Producción = delta positivo; salida/merma = delta negativo.
 *
 * La tabla `stock` tiene índice único (escuela_id, producto_id, entorno_id).
 * Hacemos read-then-write (suficiente para la concurrencia de una escuela);
 * el trigger `actualizar_stock` solo cubre la tabla `movimientos`, no la producción.
 */
export async function ajustarStock(
  sb: SupabaseClient,
  params: { escuelaId: string; entornoId: string; productoId: string | null; delta: number }
): Promise<void> {
  const { escuelaId, entornoId, productoId, delta } = params
  if (!productoId || !delta) return

  const { data: row } = await sb
    .from("stock")
    .select("id, cantidad")
    .eq("escuela_id", escuelaId)
    .eq("entorno_id", entornoId)
    .eq("producto_id", productoId)
    .maybeSingle()

  if (row) {
    const nueva = Number((row as { cantidad: number }).cantidad) + delta
    await sb.from("stock")
      .update({ cantidad: nueva, updated_at: new Date().toISOString() })
      .eq("id", (row as { id: string }).id)
  } else if (delta > 0) {
    // Solo creamos fila nueva si hay entrada positiva (evita stock negativo espurio)
    await sb.from("stock").insert({
      escuela_id: escuelaId, entorno_id: entornoId, producto_id: productoId, cantidad: delta,
    })
  }
}

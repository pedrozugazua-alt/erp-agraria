// PostgREST corta cada respuesta en 1000 filas (max-rows de Supabase). Las
// consultas de todo un ciclo (calificaciones, notas de avance, asistencia) lo
// superan, así que se piden en páginas con `.range()` hasta agotar.
const PAGINA = 1000

export async function fetchAll<T = unknown>(
  build: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>
): Promise<T[]> {
  const out: T[] = []
  for (let from = 0; ; from += PAGINA) {
    const { data, error } = await build(from, from + PAGINA - 1)
    if (error) {
      if (from === 0) throw error
      break
    }
    const rows = (data ?? []) as T[]
    out.push(...rows)
    if (rows.length < PAGINA) break
  }
  return out
}

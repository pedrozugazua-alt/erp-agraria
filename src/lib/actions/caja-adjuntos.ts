"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"

type Result = { error: string } | null

const MAX_BYTES = 8 * 1024 * 1024 // 8 MB

export async function subirCajaAdjunto(_prev: Result, formData: FormData): Promise<Result> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const escuelaId = session.roles[0].escuela_id

  const movimientoId = formData.get("movimiento_id") as string
  if (!movimientoId) return { error: "Falta el movimiento" }

  const files = formData.getAll("archivos").filter((f): f is File => f instanceof File && f.size > 0)
  if (!files.length) return { error: "Elegí al menos un archivo" }

  const sb = await createClient()

  for (const file of files) {
    if (file.size > MAX_BYTES) return { error: `"${file.name}" supera los 8 MB` }
    const bytes = new Uint8Array(await file.arrayBuffer())
    const limpio = file.name.replace(/[^\w.\-]+/g, "_")
    const path = `${escuelaId}/${movimientoId}/${Date.now()}-${limpio}`

    const { error: upErr } = await sb.storage.from("comprobantes").upload(path, bytes, { contentType: file.type })
    if (upErr) return { error: upErr.message }

    const { error: dbErr } = await sb.from("caja_adjuntos").insert({
      escuela_id:     escuelaId,
      movimiento_id:  movimientoId,
      storage_path:   path,
      nombre_archivo: file.name,
      content_type:   file.type || null,
    })
    if (dbErr) {
      await sb.storage.from("comprobantes").remove([path])
      return { error: dbErr.message }
    }
  }

  revalidatePath(`/comprobante/${movimientoId}`)
  revalidatePath("/cooperadora")
  return null
}

export async function eliminarCajaAdjunto(formData: FormData): Promise<void> {
  const session = await getSession()
  if (!session?.roles.length) return
  const escuelaId = session.roles[0].escuela_id

  const id = formData.get("id") as string
  const storagePath = formData.get("storage_path") as string
  const movimientoId = formData.get("movimiento_id") as string

  const sb = await createClient()
  if (storagePath) await sb.storage.from("comprobantes").remove([storagePath])
  await sb.from("caja_adjuntos").delete().eq("id", id).eq("escuela_id", escuelaId)

  revalidatePath(`/comprobante/${movimientoId}`)
  revalidatePath("/cooperadora")
}

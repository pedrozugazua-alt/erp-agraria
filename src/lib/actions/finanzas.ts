"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"

export async function crearMovimientoFinanciero(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  const { error } = await supabase.from("movimientos_financieros").insert({
    escuela_id: escuelaId,
    cuenta_id: (formData.get("cuenta_id") as string) || null,
    tipo: formData.get("tipo") as string,
    monto: Number(formData.get("monto")),
    fecha: formData.get("fecha") as string,
    concepto: formData.get("concepto") as string,
    comprobante: (formData.get("comprobante") as string) || null,
    entorno_id: (formData.get("entorno_id") as string) || null,
    registrado_por: session.user.id,
  })

  if (error) return { error: error.message }
  revalidatePath("/finanzas")
  return null
}

export async function crearCuenta(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  const { error } = await supabase.from("cuentas").insert({
    escuela_id: escuelaId,
    nombre: formData.get("nombre") as string,
    tipo: formData.get("tipo") as string,
  })

  if (error) return { error: error.message }
  revalidatePath("/finanzas")
  revalidatePath("/configuracion", "layout")
  return null
}

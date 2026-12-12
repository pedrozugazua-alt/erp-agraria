"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import type { AppRole } from "@/types/database"

export interface UserProfile {
  id: string
  nombre: string
  apellido: string
  dni: string | null
  telefono: string | null
  avatar_url: string | null
}

export interface UserRoleWithEscuela {
  id: string
  user_id: string
  escuela_id: string
  rol: AppRole
  activo: boolean
  escuelas: { id: string; nombre: string; cue: string | null } | null
}

export interface AppSession {
  user: { id: string; email: string | undefined }
  profile: UserProfile | null
  roles: UserRoleWithEscuela[]
}

export async function signIn(
  _prevState: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const supabase = await createClient()

  const { error } = await supabase.auth.signInWithPassword({
    email: formData.get("email") as string,
    password: formData.get("password") as string,
  })

  if (error) {
    return { error: error.message }
  }

  revalidatePath("/", "layout")
  redirect("/dashboard")
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect("/login")
}

export async function getSession(): Promise<AppSession | null> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data: profileData } = await supabase
    .from("profiles")
    .select("id, nombre, apellido, dni, telefono, avatar_url")
    .eq("id", user.id)
    .single()

  const { data: rolesData } = await supabase
    .from("user_roles")
    .select("id, user_id, escuela_id, rol, activo, escuelas(id, nombre, cue)")
    .eq("user_id", user.id)
    .eq("activo", true)

  return {
    user: { id: user.id, email: user.email },
    profile: profileData as UserProfile | null,
    roles: (rolesData ?? []) as unknown as UserRoleWithEscuela[],
  }
}

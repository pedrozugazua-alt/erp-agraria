// Config compartida de REEB — SIN imports de servidor.

export type EstadoCaso = "abierto" | "en_seguimiento" | "cerrado"
export type TipoSeguimiento = "reunion" | "acuerdo" | "observacion" | "seguimiento"

export const ESTADOS_CASO: { id: EstadoCaso; label: string; badge: string }[] = [
  { id: "abierto",        label: "Abierto",        badge: "bg-[#fee2e2] text-[#b91c1c]" },
  { id: "en_seguimiento", label: "En seguimiento", badge: "bg-[#fef3c7] text-[#b45309]" },
  { id: "cerrado",        label: "Cerrado",        badge: "bg-[#dcfce7] text-[#15803d]" },
]

export function estadoCasoConfig(id: string) {
  return ESTADOS_CASO.find((e) => e.id === id) ?? ESTADOS_CASO[0]
}

export const TIPOS_SEGUIMIENTO: { id: TipoSeguimiento; label: string; color: string }[] = [
  { id: "reunion",     label: "Reunión",     color: "#0369a1" },
  { id: "acuerdo",     label: "Acuerdo",     color: "#15803d" },
  { id: "observacion", label: "Observación", color: "#b45309" },
  { id: "seguimiento", label: "Seguimiento", color: "#6b7280" },
]

export function tipoSeguimientoConfig(id: string) {
  return TIPOS_SEGUIMIENTO.find((t) => t.id === id) ?? TIPOS_SEGUIMIENTO[3]
}

export type AppRole =
  | "director_provincial"
  | "inspector"
  | "directora"
  | "jefe_area"
  | "maestro_seccion"
  | "docente"
  | "preceptora"
  | "equipo_orientacion"
  | "administrativo"
  | "presidente_cooperadora"
  | "auxiliar_campo"
  | "auxiliar"
  | "operador_plagas"
  | "panolero"

export type EntornoTipo =
  | "agricultura"
  | "porcinos"
  | "tambo"
  | "avicola"
  | "avicola_parrillero"
  | "avicola_postura"
  | "apicola"
  | "huerta"
  | "industria"

export type MovimientoTipo =
  | "produccion"
  | "traslado"
  | "consumo"
  | "venta"
  | "ingreso_externo"

export type UnidadMedida =
  | "kg" | "litros" | "unidades" | "cajones" | "bolsas"
  | "docenas" | "metros" | "horas" | "jornales"

export interface Database {
  public: {
    Tables: {
      organizaciones: {
        Row: { id: string; nombre: string; provincia: string; distrito: string | null; created_at: string }
        Insert: Omit<Database["public"]["Tables"]["organizaciones"]["Row"], "id" | "created_at"> & { id?: string }
        Update: Partial<Database["public"]["Tables"]["organizaciones"]["Insert"]>
      }
      escuelas: {
        Row: { id: string; organizacion_id: string | null; nombre: string; cue: string | null; localidad: string | null; direccion: string | null; telefono: string | null; email: string | null; activa: boolean; created_at: string }
        Insert: Omit<Database["public"]["Tables"]["escuelas"]["Row"], "id" | "created_at"> & { id?: string }
        Update: Partial<Database["public"]["Tables"]["escuelas"]["Insert"]>
      }
      profiles: {
        Row: { id: string; nombre: string; apellido: string; dni: string | null; telefono: string | null; avatar_url: string | null; created_at: string; updated_at: string }
        Insert: Omit<Database["public"]["Tables"]["profiles"]["Row"], "created_at" | "updated_at">
        Update: Partial<Database["public"]["Tables"]["profiles"]["Insert"]>
      }
      user_roles: {
        Row: { id: string; user_id: string; escuela_id: string; rol: AppRole; activo: boolean; created_at: string }
        Insert: Omit<Database["public"]["Tables"]["user_roles"]["Row"], "id" | "created_at"> & { id?: string }
        Update: Partial<Database["public"]["Tables"]["user_roles"]["Insert"]>
      }
      ciclos_lectivos: {
        Row: { id: string; escuela_id: string; anio: number; activo: boolean; fecha_inicio: string | null; fecha_fin: string | null; created_at: string }
        Insert: Omit<Database["public"]["Tables"]["ciclos_lectivos"]["Row"], "id" | "created_at"> & { id?: string }
        Update: Partial<Database["public"]["Tables"]["ciclos_lectivos"]["Insert"]>
      }
      cursos: {
        Row: { id: string; escuela_id: string; ciclo_lectivo_id: string; anio_cursada: number; division: string; turno: string | null; created_at: string }
        Insert: Omit<Database["public"]["Tables"]["cursos"]["Row"], "id" | "created_at"> & { id?: string }
        Update: Partial<Database["public"]["Tables"]["cursos"]["Insert"]>
      }
      alumnos: {
        Row: { id: string; escuela_id: string; nombre: string; apellido: string; dni: string | null; fecha_nacimiento: string | null; legajo: string | null; activo: boolean; created_at: string }
        Insert: Omit<Database["public"]["Tables"]["alumnos"]["Row"], "id" | "created_at"> & { id?: string }
        Update: Partial<Database["public"]["Tables"]["alumnos"]["Insert"]>
      }
      inscripciones: {
        Row: { id: string; alumno_id: string; curso_id: string; ciclo_lectivo_id: string; created_at: string }
        Insert: Omit<Database["public"]["Tables"]["inscripciones"]["Row"], "id" | "created_at"> & { id?: string }
        Update: Partial<Database["public"]["Tables"]["inscripciones"]["Insert"]>
      }
      materias: {
        Row: { id: string; escuela_id: string; nombre: string; codigo: string | null; anio: number | null; created_at: string }
        Insert: Omit<Database["public"]["Tables"]["materias"]["Row"], "id" | "created_at"> & { id?: string }
        Update: Partial<Database["public"]["Tables"]["materias"]["Insert"]>
      }
      entornos: {
        Row: { id: string; escuela_id: string; tipo: EntornoTipo; nombre: string; descripcion: string | null; hectareas: number | null; activo: boolean; created_at: string }
        Insert: Omit<Database["public"]["Tables"]["entornos"]["Row"], "id" | "created_at"> & { id?: string }
        Update: Partial<Database["public"]["Tables"]["entornos"]["Insert"]>
      }
      entorno_responsables: {
        Row: { id: string; entorno_id: string; user_id: string; rol: AppRole; created_at: string }
        Insert: Omit<Database["public"]["Tables"]["entorno_responsables"]["Row"], "id" | "created_at"> & { id?: string }
        Update: Partial<Database["public"]["Tables"]["entorno_responsables"]["Insert"]>
      }
      grupos_pasantia: {
        Row: { id: string; escuela_id: string; ciclo_lectivo_id: string; nombre: string; entorno_id: string | null; semana_inicio: number | null; semana_fin: number | null; created_at: string }
        Insert: Omit<Database["public"]["Tables"]["grupos_pasantia"]["Row"], "id" | "created_at"> & { id?: string }
        Update: Partial<Database["public"]["Tables"]["grupos_pasantia"]["Insert"]>
      }
      productos: {
        Row: { id: string; escuela_id: string; categoria_id: string | null; nombre: string; unidad_medida: UnidadMedida; descripcion: string | null; activo: boolean; created_at: string }
        Insert: Omit<Database["public"]["Tables"]["productos"]["Row"], "id" | "created_at"> & { id?: string }
        Update: Partial<Database["public"]["Tables"]["productos"]["Insert"]>
      }
      lotes: {
        Row: { id: string; escuela_id: string; entorno_id: string | null; codigo: string; producto_id: string | null; descripcion: string | null; fecha_inicio: string | null; fecha_fin: string | null; activo: boolean; created_at: string }
        Insert: Omit<Database["public"]["Tables"]["lotes"]["Row"], "id" | "created_at"> & { id?: string }
        Update: Partial<Database["public"]["Tables"]["lotes"]["Insert"]>
      }
      stock: {
        Row: { id: string; escuela_id: string; producto_id: string; entorno_id: string | null; cantidad: number; updated_at: string }
        Insert: Omit<Database["public"]["Tables"]["stock"]["Row"], "id"> & { id?: string }
        Update: Partial<Database["public"]["Tables"]["stock"]["Insert"]>
      }
      movimientos: {
        Row: { id: string; escuela_id: string; tipo: MovimientoTipo; producto_id: string | null; recurso_id: string | null; lote_id: string | null; entorno_origen: string | null; entorno_destino: string | null; destino_especial: string | null; cantidad: number; unidad_medida: UnidadMedida; precio_unitario: number | null; fecha: string; observaciones: string | null; alumno_id: string | null; registrado_por: string | null; created_at: string }
        Insert: Omit<Database["public"]["Tables"]["movimientos"]["Row"], "id" | "created_at"> & { id?: string }
        Update: Partial<Database["public"]["Tables"]["movimientos"]["Insert"]>
      }
      actividades: {
        Row: { id: string; escuela_id: string; entorno_id: string | null; titulo: string; descripcion: string | null; fecha: string; fecha_fin: string | null; tipo: string | null; ciclo_lectivo_id: string | null; creado_por: string | null; created_at: string }
        Insert: Omit<Database["public"]["Tables"]["actividades"]["Row"], "id" | "created_at"> & { id?: string }
        Update: Partial<Database["public"]["Tables"]["actividades"]["Insert"]>
      }
      integraciones_curriculares: {
        Row: { id: string; escuela_id: string; titulo: string; descripcion: string | null; entorno_id: string | null; ciclo_lectivo_id: string | null; fecha_inicio: string | null; fecha_fin: string | null; creado_por: string | null; created_at: string }
        Insert: Omit<Database["public"]["Tables"]["integraciones_curriculares"]["Row"], "id" | "created_at"> & { id?: string }
        Update: Partial<Database["public"]["Tables"]["integraciones_curriculares"]["Insert"]>
      }
      instalaciones: {
        Row: { id: string; escuela_id: string; entorno_id: string | null; nombre: string; tipo: string | null; superficie: number | null; estado: string | null; descripcion: string | null; created_at: string }
        Insert: Omit<Database["public"]["Tables"]["instalaciones"]["Row"], "id" | "created_at"> & { id?: string }
        Update: Partial<Database["public"]["Tables"]["instalaciones"]["Insert"]>
      }
      recursos: {
        Row: { id: string; escuela_id: string; entorno_id: string | null; nombre: string; tipo: string | null; cantidad: number; estado: string | null; descripcion: string | null; created_at: string }
        Insert: Omit<Database["public"]["Tables"]["recursos"]["Row"], "id" | "created_at"> & { id?: string }
        Update: Partial<Database["public"]["Tables"]["recursos"]["Insert"]>
      }
      movimientos_financieros: {
        Row: { id: string; escuela_id: string; cuenta_id: string | null; tipo: string; monto: number; fecha: string; concepto: string; comprobante: string | null; entorno_id: string | null; registrado_por: string | null; created_at: string }
        Insert: Omit<Database["public"]["Tables"]["movimientos_financieros"]["Row"], "id" | "created_at"> & { id?: string }
        Update: Partial<Database["public"]["Tables"]["movimientos_financieros"]["Insert"]>
      }
    }
    Functions: {
      mis_escuelas_ids: { Args: Record<never, never>; Returns: string[] }
      tiene_rol: { Args: { p_escuela_id: string; p_roles: AppRole[] }; Returns: boolean }
    }
  }
}

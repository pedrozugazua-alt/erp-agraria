-- ============================================================
-- ERP Educación Agraria - Schema Multi-Tenant
-- ============================================================

-- Extensiones
create extension if not exists "uuid-ossp";

-- ============================================================
-- ENUMS
-- ============================================================

create type public.app_role as enum (
  'director_provincial',
  'inspector',
  'directora',
  'jefe_area',
  'maestro_seccion',
  'docente',
  'preceptora',
  'administrativo',
  'presidente_cooperadora'
);

create type public.entorno_tipo as enum (
  'agricultura',
  'porcinos',
  'tambo',
  'avicola',
  'apicola',
  'huerta'
);

create type public.movimiento_tipo as enum (
  'produccion',
  'traslado',
  'consumo',
  'venta',
  'ingreso_externo'
);

create type public.unidad_medida as enum (
  'kg', 'litros', 'unidades', 'cajones', 'bolsas',
  'docenas', 'metros', 'horas', 'jornales'
);

-- ============================================================
-- ORGANIZACIONES Y ESCUELAS
-- ============================================================

create table public.organizaciones (
  id          uuid primary key default uuid_generate_v4(),
  nombre      text not null,
  provincia   text not null,
  distrito    text,
  created_at  timestamptz default now()
);

create table public.escuelas (
  id               uuid primary key default uuid_generate_v4(),
  organizacion_id  uuid references public.organizaciones(id) on delete cascade,
  nombre           text not null,
  cue              text unique,          -- Código Único de Establecimiento
  localidad        text,
  direccion        text,
  telefono         text,
  email            text,
  activa           boolean default true,
  created_at       timestamptz default now()
);

-- ============================================================
-- USUARIOS Y ROLES
-- ============================================================

-- Perfiles extienden auth.users de Supabase
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  nombre      text not null,
  apellido    text not null,
  dni         text,
  telefono    text,
  avatar_url  text,
  created_at  timestamptz default now(),
  updated_at  timestamptz default now()
);

-- Un usuario puede tener distintos roles en distintas escuelas
create table public.user_roles (
  id          uuid primary key default uuid_generate_v4(),
  user_id     uuid references public.profiles(id) on delete cascade,
  escuela_id  uuid references public.escuelas(id) on delete cascade,
  rol         public.app_role not null,
  activo      boolean default true,
  created_at  timestamptz default now(),
  unique (user_id, escuela_id, rol)
);

-- Inspector / Director Provincial tienen acceso a todas las escuelas de su organización
create table public.user_organizacion_roles (
  id               uuid primary key default uuid_generate_v4(),
  user_id          uuid references public.profiles(id) on delete cascade,
  organizacion_id  uuid references public.organizaciones(id) on delete cascade,
  rol              public.app_role not null,  -- director_provincial, inspector
  activo           boolean default true,
  created_at       timestamptz default now(),
  unique (user_id, organizacion_id, rol)
);

-- ============================================================
-- CICLOS LECTIVOS
-- ============================================================

create table public.ciclos_lectivos (
  id          uuid primary key default uuid_generate_v4(),
  escuela_id  uuid references public.escuelas(id) on delete cascade,
  anio        integer not null,
  activo      boolean default false,
  fecha_inicio date,
  fecha_fin    date,
  created_at  timestamptz default now(),
  unique (escuela_id, anio)
);

-- ============================================================
-- ESTRUCTURA ACADÉMICA
-- ============================================================

create table public.cursos (
  id               uuid primary key default uuid_generate_v4(),
  escuela_id       uuid references public.escuelas(id) on delete cascade,
  ciclo_lectivo_id uuid references public.ciclos_lectivos(id) on delete cascade,
  anio_cursada     integer not null check (anio_cursada between 1 and 6),
  division         text not null,        -- 'A', 'B', 'Única'
  turno            text,                 -- 'mañana', 'tarde'
  created_at       timestamptz default now(),
  unique (escuela_id, ciclo_lectivo_id, anio_cursada, division)
);

create table public.alumnos (
  id              uuid primary key default uuid_generate_v4(),
  escuela_id      uuid references public.escuelas(id) on delete cascade,
  nombre          text not null,
  apellido        text not null,
  dni             text,
  fecha_nacimiento date,
  legajo          text,
  activo          boolean default true,
  created_at      timestamptz default now()
);

create table public.inscripciones (
  id               uuid primary key default uuid_generate_v4(),
  alumno_id        uuid references public.alumnos(id) on delete cascade,
  curso_id         uuid references public.cursos(id) on delete cascade,
  ciclo_lectivo_id uuid references public.ciclos_lectivos(id) on delete cascade,
  created_at       timestamptz default now(),
  unique (alumno_id, ciclo_lectivo_id)
);

-- ============================================================
-- MATERIAS / ESPACIOS CURRICULARES
-- ============================================================

create table public.materias (
  id          uuid primary key default uuid_generate_v4(),
  escuela_id  uuid references public.escuelas(id) on delete cascade,
  nombre      text not null,
  codigo      text,
  anio        integer check (anio between 1 and 6),
  created_at  timestamptz default now()
);

create table public.docente_materia (
  id          uuid primary key default uuid_generate_v4(),
  user_id     uuid references public.profiles(id) on delete cascade,
  materia_id  uuid references public.materias(id) on delete cascade,
  curso_id    uuid references public.cursos(id) on delete cascade,
  created_at  timestamptz default now(),
  unique (user_id, materia_id, curso_id)
);

-- ============================================================
-- ENTORNOS FORMATIVOS
-- ============================================================

create table public.entornos (
  id              uuid primary key default uuid_generate_v4(),
  escuela_id      uuid references public.escuelas(id) on delete cascade,
  tipo            public.entorno_tipo not null,
  nombre          text not null,          -- ej: "Tambo", "Porcinos Raza Duroc"
  descripcion     text,
  hectareas       numeric(8,2),
  activo          boolean default true,
  created_at      timestamptz default now()
);

-- Jefes de área y maestros de sección asignados al entorno
create table public.entorno_responsables (
  id          uuid primary key default uuid_generate_v4(),
  entorno_id  uuid references public.entornos(id) on delete cascade,
  user_id     uuid references public.profiles(id) on delete cascade,
  rol         public.app_role not null,  -- jefe_area | maestro_seccion
  created_at  timestamptz default now(),
  unique (entorno_id, user_id, rol)
);

-- Configuración específica por tipo de entorno (JSONB flexible)
create table public.entorno_config (
  id          uuid primary key default uuid_generate_v4(),
  entorno_id  uuid references public.entornos(id) on delete cascade unique,
  config      jsonb not null default '{}'
  -- Agricultura: {"cultivos": [...], "sistema_riego": "..."}
  -- Porcinos:    {"razas": [...], "sistema_confinamiento": "..."}
  -- Tambo:       {"razas": [...], "cantidad_animales": 0, "sistema_ordena": "..."}
  -- Avícola:     {"especie": "...", "sistema_produccion": "..."}
  -- Apícola:     {"cantidad_colmenas": 0, "tipo_colmena": "..."}
  -- Huerta:      {"superficie_m2": 0, "sistema_produccion": "..."}
);

-- ============================================================
-- GRUPOS DE PASANTÍA (rotación de alumnos por entorno)
-- ============================================================

create table public.grupos_pasantia (
  id               uuid primary key default uuid_generate_v4(),
  escuela_id       uuid references public.escuelas(id) on delete cascade,
  ciclo_lectivo_id uuid references public.ciclos_lectivos(id) on delete cascade,
  nombre           text not null,         -- "Grupo A", "Grupo 1"
  entorno_id       uuid references public.entornos(id),
  semana_inicio    integer,               -- número de semana del año
  semana_fin       integer,
  created_at       timestamptz default now()
);

create table public.grupo_alumnos (
  id                  uuid primary key default uuid_generate_v4(),
  grupo_pasantia_id   uuid references public.grupos_pasantia(id) on delete cascade,
  alumno_id           uuid references public.alumnos(id) on delete cascade,
  created_at          timestamptz default now(),
  unique (grupo_pasantia_id, alumno_id)
);

-- ============================================================
-- PRODUCCIÓN - STOCK Y MOVIMIENTOS
-- ============================================================

create table public.categorias_producto (
  id          uuid primary key default uuid_generate_v4(),
  escuela_id  uuid references public.escuelas(id) on delete cascade,
  nombre      text not null,
  entorno_tipo public.entorno_tipo,       -- null = general
  created_at  timestamptz default now()
);

create table public.productos (
  id               uuid primary key default uuid_generate_v4(),
  escuela_id       uuid references public.escuelas(id) on delete cascade,
  categoria_id     uuid references public.categorias_producto(id),
  nombre           text not null,
  unidad_medida    public.unidad_medida not null,
  descripcion      text,
  activo           boolean default true,
  created_at       timestamptz default now()
);

create table public.lotes (
  id              uuid primary key default uuid_generate_v4(),
  escuela_id      uuid references public.escuelas(id) on delete cascade,
  entorno_id      uuid references public.entornos(id),
  codigo          text not null,
  producto_id     uuid references public.productos(id),
  descripcion     text,
  fecha_inicio    date,
  fecha_fin       date,
  activo          boolean default true,
  created_at      timestamptz default now()
);

create table public.stock (
  id           uuid primary key default uuid_generate_v4(),
  escuela_id   uuid references public.escuelas(id) on delete cascade,
  producto_id  uuid references public.productos(id) on delete cascade,
  entorno_id   uuid references public.entornos(id),
  cantidad     numeric(12,3) default 0,
  updated_at   timestamptz default now(),
  unique (producto_id, entorno_id)
);

create table public.movimientos (
  id               uuid primary key default uuid_generate_v4(),
  escuela_id       uuid references public.escuelas(id) on delete cascade,
  tipo             public.movimiento_tipo not null,
  producto_id      uuid references public.productos(id),
  lote_id          uuid references public.lotes(id),
  entorno_origen   uuid references public.entornos(id),
  entorno_destino  uuid references public.entornos(id),
  cantidad         numeric(12,3) not null,
  unidad_medida    public.unidad_medida not null,
  fecha            date not null default current_date,
  observaciones    text,
  alumno_id        uuid references public.alumnos(id),  -- quién realizó (pasantía)
  registrado_por   uuid references public.profiles(id),
  created_at       timestamptz default now()
);

-- ============================================================
-- PEDAGÓGICO - ACTIVIDADES E INTEGRACIONES CURRICULARES
-- ============================================================

create table public.actividades (
  id               uuid primary key default uuid_generate_v4(),
  escuela_id       uuid references public.escuelas(id) on delete cascade,
  entorno_id       uuid references public.entornos(id),
  titulo           text not null,
  descripcion      text,
  fecha            date not null,
  fecha_fin        date,
  tipo             text,                  -- 'práctica', 'evaluación', 'salida', 'tarea'
  ciclo_lectivo_id uuid references public.ciclos_lectivos(id),
  creado_por       uuid references public.profiles(id),
  created_at       timestamptz default now()
);

create table public.integraciones_curriculares (
  id               uuid primary key default uuid_generate_v4(),
  escuela_id       uuid references public.escuelas(id) on delete cascade,
  titulo           text not null,
  descripcion      text,
  entorno_id       uuid references public.entornos(id),
  ciclo_lectivo_id uuid references public.ciclos_lectivos(id),
  fecha_inicio     date,
  fecha_fin        date,
  creado_por       uuid references public.profiles(id),
  created_at       timestamptz default now()
);

-- Materias que participan de la integración
create table public.integracion_materias (
  id                       uuid primary key default uuid_generate_v4(),
  integracion_id           uuid references public.integraciones_curriculares(id) on delete cascade,
  materia_id               uuid references public.materias(id),
  created_at               timestamptz default now(),
  unique (integracion_id, materia_id)
);

-- Alumnos incluidos en la integración (nómina seleccionada)
create table public.integracion_alumnos (
  id                  uuid primary key default uuid_generate_v4(),
  integracion_id      uuid references public.integraciones_curriculares(id) on delete cascade,
  alumno_id           uuid references public.alumnos(id),
  created_at          timestamptz default now(),
  unique (integracion_id, alumno_id)
);

-- ============================================================
-- RECURSOS E INSTALACIONES
-- ============================================================

create table public.instalaciones (
  id           uuid primary key default uuid_generate_v4(),
  escuela_id   uuid references public.escuelas(id) on delete cascade,
  entorno_id   uuid references public.entornos(id),
  nombre       text not null,
  tipo         text,                    -- 'galpón', 'potrero', 'laboratorio', etc.
  superficie   numeric(10,2),
  estado       text default 'bueno',   -- 'bueno', 'regular', 'mal estado'
  descripcion  text,
  created_at   timestamptz default now()
);

create table public.recursos (
  id           uuid primary key default uuid_generate_v4(),
  escuela_id   uuid references public.escuelas(id) on delete cascade,
  entorno_id   uuid references public.entornos(id),
  nombre       text not null,
  tipo         text,                    -- 'maquinaria', 'herramienta', 'vehículo', etc.
  cantidad     integer default 1,
  estado       text default 'operativo',
  descripcion  text,
  created_at   timestamptz default now()
);

-- ============================================================
-- FINANZAS - COOPERADORA
-- ============================================================

create table public.cuentas (
  id           uuid primary key default uuid_generate_v4(),
  escuela_id   uuid references public.escuelas(id) on delete cascade,
  nombre       text not null,
  tipo         text not null,            -- 'ingreso', 'egreso'
  created_at   timestamptz default now()
);

create table public.movimientos_financieros (
  id               uuid primary key default uuid_generate_v4(),
  escuela_id       uuid references public.escuelas(id) on delete cascade,
  cuenta_id        uuid references public.cuentas(id),
  tipo             text not null,        -- 'ingreso', 'egreso'
  monto            numeric(14,2) not null,
  fecha            date not null default current_date,
  concepto         text not null,
  comprobante      text,                 -- número de comprobante
  entorno_id       uuid references public.entornos(id),
  registrado_por   uuid references public.profiles(id),
  created_at       timestamptz default now()
);

-- ============================================================
-- FUNCIONES Y TRIGGERS
-- ============================================================

-- Actualizar stock automáticamente al registrar un movimiento
create or replace function public.actualizar_stock()
returns trigger as $$
begin
  -- Restar del entorno origen
  if new.entorno_origen is not null then
    insert into public.stock (escuela_id, producto_id, entorno_id, cantidad)
    values (new.escuela_id, new.producto_id, new.entorno_origen, -new.cantidad)
    on conflict (producto_id, entorno_id)
    do update set cantidad = stock.cantidad - new.cantidad, updated_at = now();
  end if;

  -- Sumar al entorno destino (producción y traslados entrantes)
  if new.entorno_destino is not null then
    insert into public.stock (escuela_id, producto_id, entorno_id, cantidad)
    values (new.escuela_id, new.producto_id, new.entorno_destino, new.cantidad)
    on conflict (producto_id, entorno_id)
    do update set cantidad = stock.cantidad + new.cantidad, updated_at = now();
  elsif new.tipo = 'produccion' and new.entorno_origen is not null then
    -- Producción suma al propio entorno
    insert into public.stock (escuela_id, producto_id, entorno_id, cantidad)
    values (new.escuela_id, new.producto_id, new.entorno_origen, new.cantidad)
    on conflict (producto_id, entorno_id)
    do update set cantidad = stock.cantidad + new.cantidad, updated_at = now();
  end if;

  return new;
end;
$$ language plpgsql security definer;

create trigger on_movimiento_insert
  after insert on public.movimientos
  for each row execute procedure public.actualizar_stock();

-- Auto-crear perfil al registrar usuario en auth.users
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, nombre, apellido)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nombre', ''),
    coalesce(new.raw_user_meta_data->>'apellido', '')
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

alter table public.organizaciones           enable row level security;
alter table public.escuelas                 enable row level security;
alter table public.profiles                 enable row level security;
alter table public.user_roles               enable row level security;
alter table public.user_organizacion_roles  enable row level security;
alter table public.ciclos_lectivos          enable row level security;
alter table public.cursos                   enable row level security;
alter table public.alumnos                  enable row level security;
alter table public.inscripciones            enable row level security;
alter table public.materias                 enable row level security;
alter table public.docente_materia          enable row level security;
alter table public.entornos                 enable row level security;
alter table public.entorno_responsables     enable row level security;
alter table public.entorno_config           enable row level security;
alter table public.grupos_pasantia          enable row level security;
alter table public.grupo_alumnos            enable row level security;
alter table public.categorias_producto      enable row level security;
alter table public.productos                enable row level security;
alter table public.lotes                    enable row level security;
alter table public.stock                    enable row level security;
alter table public.movimientos              enable row level security;
alter table public.actividades              enable row level security;
alter table public.integraciones_curriculares enable row level security;
alter table public.integracion_materias     enable row level security;
alter table public.integracion_alumnos      enable row level security;
alter table public.instalaciones            enable row level security;
alter table public.recursos                 enable row level security;
alter table public.cuentas                  enable row level security;
alter table public.movimientos_financieros  enable row level security;

-- Helper: obtener escuelas accesibles para el usuario actual
create or replace function public.mis_escuelas_ids()
returns setof uuid as $$
  -- Escuelas directas por user_roles
  select escuela_id from public.user_roles
  where user_id = auth.uid() and activo = true
  union
  -- Escuelas de la organización (inspector / director provincial)
  select e.id from public.escuelas e
  join public.user_organizacion_roles uor on uor.organizacion_id = e.organizacion_id
  where uor.user_id = auth.uid() and uor.activo = true;
$$ language sql security definer stable;

-- Helper: verificar si el usuario tiene un rol en una escuela
create or replace function public.tiene_rol(p_escuela_id uuid, variadic p_roles app_role[])
returns boolean as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid()
      and escuela_id = p_escuela_id
      and rol = any(p_roles)
      and activo = true
  );
$$ language sql security definer stable;

-- Política base: un usuario accede a datos de las escuelas que le corresponden
create policy "acceso_por_escuela" on public.escuelas
  for select using (id in (select public.mis_escuelas_ids()));

create policy "acceso_por_escuela" on public.ciclos_lectivos
  for select using (escuela_id in (select public.mis_escuelas_ids()));

create policy "acceso_por_escuela" on public.cursos
  for select using (escuela_id in (select public.mis_escuelas_ids()));

create policy "acceso_por_escuela" on public.alumnos
  for select using (escuela_id in (select public.mis_escuelas_ids()));

create policy "acceso_por_escuela" on public.entornos
  for select using (escuela_id in (select public.mis_escuelas_ids()));

create policy "acceso_por_escuela" on public.movimientos
  for select using (escuela_id in (select public.mis_escuelas_ids()));

create policy "acceso_por_escuela" on public.stock
  for select using (escuela_id in (select public.mis_escuelas_ids()));

create policy "acceso_por_escuela" on public.actividades
  for select using (escuela_id in (select public.mis_escuelas_ids()));

create policy "acceso_por_escuela" on public.integraciones_curriculares
  for select using (escuela_id in (select public.mis_escuelas_ids()));

create policy "acceso_por_escuela" on public.movimientos_financieros
  for select using (escuela_id in (select public.mis_escuelas_ids()));

-- Perfil propio
create policy "perfil_propio" on public.profiles
  for all using (id = auth.uid());

-- Escritura: solo roles con permisos (directora, jefe_area, maestro_seccion)
create policy "escritura_movimientos" on public.movimientos
  for insert with check (
    escuela_id in (select public.mis_escuelas_ids())
  );

create policy "escritura_actividades" on public.actividades
  for insert with check (
    escuela_id in (select public.mis_escuelas_ids())
  );

-- ─────────────────────────────────────────────────────────────
-- MÓDULOS EF COMPARTIDOS (Plan Anual de Producción)
-- ─────────────────────────────────────────────────────────────

create table if not exists public.ef_diagnostico (
  id                 uuid default gen_random_uuid() primary key,
  escuela_id         uuid references public.escuelas(id) on delete cascade not null,
  entorno_id         uuid references public.entornos(id) on delete cascade not null,
  ciclo_lectivo_id   uuid references public.ciclos_lectivos(id) on delete cascade not null,
  situacion_actual   text,
  objetivos          text,
  recursos_disponibles text,
  observaciones      text,
  updated_at         timestamptz default now() not null,
  created_at         timestamptz default now() not null,
  unique (entorno_id, ciclo_lectivo_id)
);

create table if not exists public.ef_planificacion (
  id                 uuid default gen_random_uuid() primary key,
  escuela_id         uuid references public.escuelas(id) on delete cascade not null,
  entorno_id         uuid references public.entornos(id) on delete cascade not null,
  ciclo_lectivo_id   uuid references public.ciclos_lectivos(id) on delete cascade not null,
  semana_numero      integer,
  fecha_inicio       date,
  fecha_fin          date,
  tema               text not null,
  actividades        text,
  alumnos_previstos  integer,
  observaciones      text,
  created_at         timestamptz default now() not null
);

create table if not exists public.ef_operaciones (
  id                 uuid default gen_random_uuid() primary key,
  escuela_id         uuid references public.escuelas(id) on delete cascade not null,
  entorno_id         uuid references public.entornos(id) on delete cascade not null,
  ciclo_lectivo_id   uuid references public.ciclos_lectivos(id) on delete cascade not null,
  tipo               text not null check (tipo in ('ingreso', 'egreso')),
  descripcion        text not null,
  monto_planificado  numeric(12,2),
  monto_real         numeric(12,2),
  fecha_planificada  date,
  fecha_ejecutada    date,
  ejecutada          boolean default false not null,
  observaciones      text,
  created_at         timestamptz default now() not null
);

alter table public.ef_diagnostico  enable row level security;
alter table public.ef_planificacion enable row level security;
alter table public.ef_operaciones  enable row level security;

create policy "acceso_por_escuela" on public.ef_diagnostico
  for all using (escuela_id in (select public.mis_escuelas_ids()))
  with check (escuela_id in (select public.mis_escuelas_ids()));

create policy "acceso_por_escuela" on public.ef_planificacion
  for all using (escuela_id in (select public.mis_escuelas_ids()))
  with check (escuela_id in (select public.mis_escuelas_ids()));

create policy "acceso_por_escuela" on public.ef_operaciones
  for all using (escuela_id in (select public.mis_escuelas_ids()))
  with check (escuela_id in (select public.mis_escuelas_ids()));

-- ─────────────────────────────────────────────────────────────
-- MÓDULO PORCINOS
-- ─────────────────────────────────────────────────────────────

create table if not exists public.porcinos_piquetes (
  id            uuid default gen_random_uuid() primary key,
  escuela_id    uuid references public.escuelas(id) on delete cascade not null,
  entorno_id    uuid references public.entornos(id) on delete cascade not null,
  nombre        text not null,
  capacidad     integer,
  descripcion   text,
  activo        boolean default true not null,
  created_at    timestamptz default now() not null
);

create table if not exists public.porcinos_animales (
  id               uuid default gen_random_uuid() primary key,
  escuela_id       uuid references public.escuelas(id) on delete cascade not null,
  entorno_id       uuid references public.entornos(id) on delete cascade not null,
  caravana         text not null,
  nombre           text,
  sexo             text not null check (sexo in ('macho', 'hembra')),
  categoria        text not null check (categoria in ('madre','padre','lechon','recria','engorde','capón','reposicion')),
  raza             text,
  fecha_nacimiento date,
  fecha_ingreso    date default current_date,
  piquete_id       uuid references public.porcinos_piquetes(id) on delete set null,
  activo           boolean default true not null,
  motivo_baja      text,
  fecha_baja       date,
  observaciones    text,
  created_at       timestamptz default now() not null,
  unique (entorno_id, caravana)
);

create table if not exists public.porcinos_pesadas (
  id            uuid default gen_random_uuid() primary key,
  escuela_id    uuid references public.escuelas(id) on delete cascade not null,
  animal_id     uuid references public.porcinos_animales(id) on delete cascade not null,
  fecha         date not null default current_date,
  peso_kg       numeric(8,2) not null,
  observaciones text,
  created_at    timestamptz default now() not null
);

create table if not exists public.porcinos_reproduccion (
  id                     uuid default gen_random_uuid() primary key,
  escuela_id             uuid references public.escuelas(id) on delete cascade not null,
  entorno_id             uuid references public.entornos(id) on delete cascade not null,
  ciclo_lectivo_id       uuid references public.ciclos_lectivos(id) on delete set null,
  madre_id               uuid references public.porcinos_animales(id) on delete set null,
  padre_id               uuid references public.porcinos_animales(id) on delete set null,
  fecha_servicio         date,
  fecha_parto_esperada   date,
  fecha_parto_real       date,
  cantidad_nacidos       integer,
  cantidad_nacidos_vivos integer,
  cantidad_destetados    integer,
  fecha_destete          date,
  observaciones          text,
  created_at             timestamptz default now() not null
);

create table if not exists public.porcinos_sanidad (
  id                   uuid default gen_random_uuid() primary key,
  escuela_id           uuid references public.escuelas(id) on delete cascade not null,
  entorno_id           uuid references public.entornos(id) on delete cascade not null,
  ciclo_lectivo_id     uuid references public.ciclos_lectivos(id) on delete set null,
  animal_id            uuid references public.porcinos_animales(id) on delete set null,
  piquete_id           uuid references public.porcinos_piquetes(id) on delete set null,
  fecha                date not null default current_date,
  tipo                 text not null check (tipo in ('vacunacion','desparasitacion','tratamiento','diagnostico','otro')),
  descripcion          text not null,
  producto_veterinario text,
  dosis                text,
  observaciones        text,
  created_at           timestamptz default now() not null
);

create table if not exists public.porcinos_alimentacion (
  id               uuid default gen_random_uuid() primary key,
  escuela_id       uuid references public.escuelas(id) on delete cascade not null,
  entorno_id       uuid references public.entornos(id) on delete cascade not null,
  ciclo_lectivo_id uuid references public.ciclos_lectivos(id) on delete set null,
  piquete_id       uuid references public.porcinos_piquetes(id) on delete set null,
  fecha            date not null default current_date,
  tipo_alimento    text not null,
  cantidad_kg      numeric(10,2) not null,
  costo_unitario   numeric(10,2),
  observaciones    text,
  created_at       timestamptz default now() not null
);

create table if not exists public.porcinos_faenas (
  id               uuid default gen_random_uuid() primary key,
  escuela_id       uuid references public.escuelas(id) on delete cascade not null,
  entorno_id       uuid references public.entornos(id) on delete cascade not null,
  ciclo_lectivo_id uuid references public.ciclos_lectivos(id) on delete set null,
  animal_id        uuid references public.porcinos_animales(id) on delete set null,
  fecha            date not null default current_date,
  peso_vivo_kg     numeric(8,2),
  peso_canal_kg    numeric(8,2),
  destino          text check (destino in ('venta','consumo_interno','industria')),
  precio_kg        numeric(10,2),
  monto_total      numeric(12,2),
  observaciones    text,
  created_at       timestamptz default now() not null
);

alter table public.porcinos_piquetes     enable row level security;
alter table public.porcinos_animales     enable row level security;
alter table public.porcinos_pesadas      enable row level security;
alter table public.porcinos_reproduccion enable row level security;
alter table public.porcinos_sanidad      enable row level security;
alter table public.porcinos_alimentacion enable row level security;
alter table public.porcinos_faenas       enable row level security;

create policy "acceso_por_escuela" on public.porcinos_piquetes
  for all using (escuela_id in (select public.mis_escuelas_ids()))
  with check (escuela_id in (select public.mis_escuelas_ids()));
create policy "acceso_por_escuela" on public.porcinos_animales
  for all using (escuela_id in (select public.mis_escuelas_ids()))
  with check (escuela_id in (select public.mis_escuelas_ids()));
create policy "acceso_por_escuela" on public.porcinos_pesadas
  for all using (escuela_id in (select public.mis_escuelas_ids()))
  with check (escuela_id in (select public.mis_escuelas_ids()));
create policy "acceso_por_escuela" on public.porcinos_reproduccion
  for all using (escuela_id in (select public.mis_escuelas_ids()))
  with check (escuela_id in (select public.mis_escuelas_ids()));
create policy "acceso_por_escuela" on public.porcinos_sanidad
  for all using (escuela_id in (select public.mis_escuelas_ids()))
  with check (escuela_id in (select public.mis_escuelas_ids()));
create policy "acceso_por_escuela" on public.porcinos_alimentacion
  for all using (escuela_id in (select public.mis_escuelas_ids()))
  with check (escuela_id in (select public.mis_escuelas_ids()));
create policy "acceso_por_escuela" on public.porcinos_faenas
  for all using (escuela_id in (select public.mis_escuelas_ids()))
  with check (escuela_id in (select public.mis_escuelas_ids()));

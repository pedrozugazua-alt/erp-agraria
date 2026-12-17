import { notFound, redirect } from "next/navigation"
import { requireVer } from "@/lib/auth/gate"
import { getEntorno, getMovimientos, getStock, getLotes, getEntornos, getProductos } from "@/lib/queries/entornos"
import { getEscuelaCentro } from "@/lib/queries/escuela"
import { getEntornosDeUsuario } from "@/lib/queries/asignaciones-entornos"
import { getCicloActivo } from "@/lib/queries/academico"
import { getDiagnostico, getPlanificacion, getOperacionesEF } from "@/lib/queries/ef-compartido"
import { getPiquetes, getAnimales, getReproduccion, getSanidad, getAlimentacion, getFaenas, getPesadasEntorno, getReproduccionEntorno, getSanidadEntorno } from "@/lib/queries/porcinos"
import { getTamboAnimales, getTamboProduccion, getTamboReproduccion, getTamboSanidad, getTamboReproduccionEntorno, getTamboSanidadEntorno, getTamboPesadas, getTamboPajuelas } from "@/lib/queries/tambo"
import { getGalpones, getLotesConMetricas, getSanidadParrillero, getFaenasParrillero, getAlimentacionParrillero, getMortandadEntorno } from "@/lib/queries/parrillero"
import { getPosturaAnimales, getPosturaProduccion, getPosturaAlimentacion, getPosturaSanidad } from "@/lib/queries/postura"
import { getAgricolaLotes, getAgricolaCampanas, getAgricolaCosechas, getAgricolaLabores } from "@/lib/queries/agricola"
import { getApicolaColmenas, getApicolaRevisiones, getApicolaCosechas, getApicolaSanidad } from "@/lib/queries/apicola"
import { getRecursosEntorno } from "@/lib/queries/recursos"
import { getCanjes } from "@/lib/queries/canjes"
import { RecursosLista } from "@/components/recursos/recursos-lista"
import { CanjesView } from "@/components/alimento/canjes-view"
import { getClientes } from "@/lib/queries/clientes"
import { getDistribuciones } from "@/lib/queries/distribuciones"
import { getRecetas, getElaboraciones, getComprasInsumos, getPreciosInsumos } from "@/lib/queries/industria"
import { getTareasEntorno, getTareasIndividuosEntorno } from "@/lib/queries/tareas"
import { TabDistribuciones } from "@/components/ef/tab-distribuciones"
import { DistribucionResumenBanner } from "@/components/ef/distribucion-resumen-banner"
import { NuevoMovimientoDialog } from "@/components/movimientos/nuevo-movimiento-dialog"
import { Topbar } from "@/components/shell/topbar"
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO } from "@/components/ui/molde"
import { MovimientoTipoBadge } from "@/components/movimientos/movimiento-tipo-badge"
import { MovimientoAcciones } from "@/components/movimientos/movimiento-acciones"
import { TabDiagnostico } from "@/components/ef/tab-diagnostico"
import { TabPlanificacion } from "@/components/ef/tab-planificacion"
import { TabOperaciones } from "@/components/ef/tab-operaciones"
import { TabHacienda } from "@/components/ef/porcinos/tab-hacienda"
import { ChiqueroView } from "@/components/ef/porcinos/chiquero"
import { getChiquero } from "@/lib/queries/chiquero"
import { GalponView } from "@/components/ef/parrillero/galpon"
import { getGalpon } from "@/lib/queries/galpon"
import { CampoView } from "@/components/ef/agricola/campo"
import { getCampo } from "@/lib/queries/campo"
import { TabPiquetes } from "@/components/ef/porcinos/tab-piquetes"
import { TabReproduccion } from "@/components/ef/porcinos/tab-reproduccion"
import { TabSanidad } from "@/components/ef/porcinos/tab-sanidad"
import { TabAlimentacion } from "@/components/ef/porcinos/tab-alimentacion"
import { TabFaenas } from "@/components/ef/porcinos/tab-faenas"
import { TabTamboHacienda } from "@/components/ef/tambo/tab-hacienda"
import { TabProduccion } from "@/components/ef/tambo/tab-produccion"
import { TabTamboReproduccion } from "@/components/ef/tambo/tab-reproduccion"
import { TabTamboSanidad } from "@/components/ef/tambo/tab-sanidad"
import { TabParrilleroLotes } from "@/components/ef/parrillero/tab-lotes"
import { TabParrilleroGalpones } from "@/components/ef/parrillero/tab-galpones"
import { TabParrilleroSanidad } from "@/components/ef/parrillero/tab-sanidad"
import { TabParrilleroFaenas } from "@/components/ef/parrillero/tab-faenas"
import { TabParrilleroAlimento } from "@/components/ef/parrillero/tab-alimento"
import { TabPosturaProduccion } from "@/components/ef/postura/tab-postura"
import { TabPosturaPlantel } from "@/components/ef/postura/tab-plantel"
import { TabPosturaAlimentacion } from "@/components/ef/postura/tab-alimentacion"
import { TabPosturaSanidad } from "@/components/ef/postura/tab-sanidad"
import { TabAgricolaCampanas } from "@/components/ef/agricola/tab-campanas"
import { TabAgricolaLotes } from "@/components/ef/agricola/tab-lotes"
import { TabAgricolaCosechas } from "@/components/ef/agricola/tab-cosechas"
import { TabAgricolaLabores } from "@/components/ef/agricola/tab-labores"
import { TabApicolaColmenas } from "@/components/ef/apicola/tab-colmenas"
import { TabApicolaRevisiones } from "@/components/ef/apicola/tab-revisiones"
import { TabApicolaCosechas } from "@/components/ef/apicola/tab-cosechas"
import { TabApicolaSanidad } from "@/components/ef/apicola/tab-sanidad"
import { TabElaboraciones } from "@/components/ef/industria/tab-elaboraciones"
import { TabRecetas } from "@/components/ef/industria/tab-recetas"
import { TabInsumos } from "@/components/ef/industria/tab-insumos"
import { TareasTab } from "@/components/tareas/tareas-tab"
import { EntornoHero } from "@/components/entornos/entorno-hero"
import { HuertaVista } from "@/components/ef/huerta/huerta-vista"
import { StockAgregar } from "@/components/ef/stock-agregar"
import { getHuertaVista } from "@/lib/queries/huerta-vista"
import { TEXTOS_HUERTA } from "@/lib/huerta-variante"
import { TabsContent } from "@/components/ui/tabs"
import { EntornoTabs } from "@/components/entornos/entorno-tabs"
import NextLink from "next/link"
import { CARGAS, tipoPorEntorno } from "@/lib/carga-diaria-config"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import type { EntornoConfig } from "@/lib/queries/entornos"
import { fechaLocal } from "@/lib/utils"
import { getPedidosPanolEntorno } from "@/lib/queries/panol"
import { PedidosPanol } from "@/components/panol/panol-vista"
import { AlumnoLink } from "@/components/academico/alumno-link"

function ConfigResumen({ tipo, config }: { tipo: string; config: EntornoConfig }) {
  const data = config[tipo as keyof EntornoConfig] as Record<string, unknown> | undefined
  if (!data) return null

  const entries = Object.entries(data).filter(([, v]) => {
    if (Array.isArray(v)) return v.length > 0
    return v !== null && v !== "" && v !== 0
  })

  if (!entries.length) return null

  return (
    <div className="bg-background rounded-lg border border-border p-4">
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Configuración</p>
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
        {entries.map(([k, v]) => (
          <div key={k}>
            <dt className="text-label text-muted-foreground capitalize">{k.replace(/_/g, " ")}</dt>
            <dd className="text-sm text-foreground font-medium">
              {Array.isArray(v) ? v.join(", ") : String(v)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function SinCicloNotice() {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="text-4xl mb-3">📅</div>
      <h3 className="text-sm font-semibold text-foreground mb-1">Sin ciclo lectivo activo</h3>
      <p className="text-xs text-muted-foreground">
        Para registrar datos del ciclo productivo, configurá un ciclo lectivo activo en{" "}
        <a href="/configuracion" className="text-primary hover:underline font-medium">Configuración</a>.
      </p>
    </div>
  )
}

export default async function EntornoDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const g = await requireVer("entornos")
  const { session, activeRole } = g

  const [entorno, movimientos, stock, lotes, cicloActivo, escuelaCentro, asignados] = await Promise.all([
    getEntorno(id).catch(() => null),
    getMovimientos(activeRole.escuela_id, { entornoId: id, limit: 30 }).catch(() => []),
    getStock(activeRole.escuela_id, id).catch(() => []),
    getLotes(activeRole.escuela_id, id).catch(() => []),
    getCicloActivo(activeRole.escuela_id).catch(() => null),
    getEscuelaCentro(activeRole.escuela_id).catch(() => null),
    getEntornosDeUsuario(session.user.id).catch((): string[] => []),
  ])

  if (!entorno) notFound()

  // Los entornos que no están a su cargo los puede VER, pero no modificar.

  // Capa 2 + 3: edita el entorno sólo si tiene permiso de editar Y es responsable
  // del entorno o tiene un rol de conducción (jefe de área / dirección / admin).
  const ROLES_EDITAN_TODOS = ["directora", "director_provincial", "inspector", "jefe_area", "administrativo"]
  const puedeEditarEnt = g.puedeEditar && (ROLES_EDITAN_TODOS.includes(activeRole.rol) || asignados.includes(id))

  const [diagnostico, planificacion, operaciones] = cicloActivo
    ? await Promise.all([
        getDiagnostico(id, cicloActivo.id).catch(() => null),
        getPlanificacion(id, cicloActivo.id).catch(() => []),
        getOperacionesEF(id, cicloActivo.id).catch(() => []),
      ])
    : [null, [], []]

  const [recursosEntorno, pedidosPanol] = await Promise.all([
    getRecursosEntorno(id).catch(() => []),
    getPedidosPanolEntorno(activeRole.escuela_id, id).catch(() => ({ listo: false, pedidos: [], items: [] })),
  ])

  const esPorcinos    = entorno.tipo === "porcinos"
  const esTambo       = entorno.tipo === "tambo"
  const esParrillero  = entorno.tipo === "avicola_parrillero"
  const esPostura     = entorno.tipo === "avicola_postura"
  const esHuerta      = entorno.tipo === "huerta"
  const esAgricola    = entorno.tipo === "agricultura"
  const esApicola     = entorno.tipo === "apicola"
  const esIndustria   = entorno.tipo === "industria"

  // Vista "Chiquero" (porcinos): el ciclo completo en palabras simples.
  const chiquero = esPorcinos ? await getChiquero(activeRole.escuela_id, id).catch(() => null) : null
  // Vista "Galpón" (parrilleros): lotes con sus números y lo que pasó.
  const galpon = esParrillero ? await getGalpon(activeRole.escuela_id, id).catch(() => null) : null
  // Vista "Campo" (agricultura): qué tiene cada lote y lo que pasó.
  const campo = esAgricola ? await getCampo(activeRole.escuela_id, id).catch(() => null) : null

  const [piquetes, animales, reproduccion, sanidad, alimentacion, faenas,
         pesadasEntorno, reproduccionEntorno, sanidadEntorno] = esPorcinos
    ? await Promise.all([
        getPiquetes(id).catch(() => []),
        getAnimales(id).catch(() => []),
        cicloActivo ? getReproduccion(id, cicloActivo.id).catch(() => []) : Promise.resolve([]),
        cicloActivo ? getSanidad(id, cicloActivo.id).catch(() => []) : Promise.resolve([]),
        cicloActivo ? getAlimentacion(id, cicloActivo.id).catch(() => []) : Promise.resolve([]),
        cicloActivo ? getFaenas(id, cicloActivo.id).catch(() => []) : Promise.resolve([]),
        getPesadasEntorno(id).catch(() => []),
        getReproduccionEntorno(id).catch(() => []),
        getSanidadEntorno(id).catch(() => []),
      ])
    : [[], [], [], [], [], [], [], [], []]

  const [tamboAnimales, tamboProduccion, tamboReproduccion, tamboSanidad,
         tamboReproduccionEntorno, tamboSanidadEntorno, tamboPesadas, tamboPajuelas] = esTambo
    ? await Promise.all([
        getTamboAnimales(id).catch(() => []),
        cicloActivo ? getTamboProduccion(id, cicloActivo.id).catch(() => []) : Promise.resolve([]),
        cicloActivo ? getTamboReproduccion(id, cicloActivo.id).catch(() => []) : Promise.resolve([]),
        cicloActivo ? getTamboSanidad(id, cicloActivo.id).catch(() => []) : Promise.resolve([]),
        getTamboReproduccionEntorno(id).catch(() => []),
        getTamboSanidadEntorno(id).catch(() => []),
        getTamboPesadas(id).catch(() => []),
        getTamboPajuelas(id).catch(() => []),
      ])
    : [[], [], [], [], [], [], [], []]

  const [posturaAnimales, posturaProduccion, posturaAlimentacion, posturaSanidad] = esPostura
    ? await Promise.all([
        getPosturaAnimales(id).catch(() => []),
        cicloActivo ? getPosturaProduccion(id, cicloActivo.id).catch(() => []) : Promise.resolve([]),
        cicloActivo ? getPosturaAlimentacion(id, cicloActivo.id).catch(() => []) : Promise.resolve([]),
        cicloActivo ? getPosturaSanidad(id, cicloActivo.id).catch(() => []) : Promise.resolve([]),
      ])
    : [[], [], [], []]

  const [parrilleroGalpones, parrilleroLotes, parrilleroSanidad, parrilleroFaenas, parrilleroAlimento, parrilleroBajas] = esParrillero
    ? await Promise.all([
        getGalpones(id).catch(() => []),
        cicloActivo ? getLotesConMetricas(id, cicloActivo.id).catch(() => []) : Promise.resolve([]),
        cicloActivo ? getSanidadParrillero(id, cicloActivo.id).catch(() => []) : Promise.resolve([]),
        cicloActivo ? getFaenasParrillero(id, cicloActivo.id).catch(() => []) : Promise.resolve([]),
        cicloActivo ? getAlimentacionParrillero(id, cicloActivo.id).catch(() => []) : Promise.resolve([]),
        getMortandadEntorno(id).catch(() => []),
      ])
    : [[], [], [], [], [], []]

  const [apicolaColmenas, apicolaRevisiones, apicolaCosechas, apicolaSanidad] = esApicola
    ? await Promise.all([
        getApicolaColmenas(id).catch(() => []),
        cicloActivo ? getApicolaRevisiones(id, cicloActivo.id).catch(() => []) : Promise.resolve([]),
        cicloActivo ? getApicolaCosechas(id, cicloActivo.id).catch(() => []) : Promise.resolve([]),
        cicloActivo ? getApicolaSanidad(id, cicloActivo.id).catch(() => []) : Promise.resolve([]),
      ])
    : [[], [], [], []]

  const [agricolaLotes, agricolaCampanas, agricolaCosechas, agricolaLabores] = esAgricola
    ? await Promise.all([
        getAgricolaLotes(id).catch(() => []),
        cicloActivo ? getAgricolaCampanas(id, cicloActivo.id).catch(() => []) : Promise.resolve([]),
        cicloActivo ? getAgricolaCosechas(id, cicloActivo.id).catch(() => []) : Promise.resolve([]),
        cicloActivo ? getAgricolaLabores(id, cicloActivo.id).catch(() => []) : Promise.resolve([]),
      ])
    : [[], [], [], []]

  // Huerta / Vivero / Monte frutal: misma tabla, cada uno con sus secciones y palabras
  const huerta = esHuerta ? await getHuertaVista(activeRole.escuela_id, { id, nombre: entorno.nombre }).catch(() => null) : null
  const varH = huerta?.variante ?? "huerta"
  const textosH = TEXTOS_HUERTA[varH]
  const huertaActivos = huerta?.items.filter((i) => i.estado === "en_crecimiento" || i.estado === "en_vivero") ?? []

  const [clientes, distribuciones, tareas, todosEntornos, productos, tareasIndividuos, stockEntorno] = await Promise.all([
    getClientes(activeRole.escuela_id).catch(() => []),
    cicloActivo ? getDistribuciones(id, cicloActivo.id).catch(() => []) : Promise.resolve([]),
    getTareasEntorno(id, true).catch(() => []),
    getEntornos(activeRole.escuela_id).catch(() => []),
    getProductos(activeRole.escuela_id).catch(() => []),
    getTareasIndividuosEntorno(id).catch(() => []),
    getStock(activeRole.escuela_id, id).catch(() => []),
  ])

  // Agricultura: el canje de grano por balanceado es una salida del campo
  const canjes = esAgricola && cicloActivo ? await getCanjes(activeRole.escuela_id, cicloActivo.id).catch(() => []) : []

  const recursosConEntorno = recursosEntorno.map((r) => ({ ...r, entorno_id: id, estado: r.estado ?? null }))

  // Otros entornos de la escuela: destino "enviar a otro entorno" (ej. Tambo → Industria)
  const otrosEntornos = todosEntornos.filter((e) => e.id !== id).map((e) => ({ id: e.id, nombre: e.nombre }))

  // Industria (sala de elaboración): recetas, elaboraciones y compras de insumos
  const [recetas, elaboraciones, comprasInsumos, preciosInsumos] = esIndustria
    ? await Promise.all([
        getRecetas(id).catch(() => []),
        cicloActivo ? getElaboraciones(id, cicloActivo.id).catch(() => []) : Promise.resolve([]),
        getComprasInsumos(activeRole.escuela_id, id).catch(() => []),
        getPreciosInsumos(activeRole.escuela_id).catch(() => ({} as Record<string, number>)),
      ])
    : [[], [], [], {} as Record<string, number>]

  // Stock del entorno en formato simple para los formularios de industria
  const stockItems = stockEntorno.map((s) => {
    const p = s.productos as { id: string; nombre: string; unidad_medida: string } | null
    return { producto_id: p?.id ?? "", nombre: p?.nombre ?? "—", unidad: p?.unidad_medida ?? "unidades", cantidad: s.cantidad }
  }).filter((s) => s.producto_id)

  const PRODUCTO_SUGERIDO: Record<string, { producto: string; unidad: string }> = {
    tambo:              { producto: "Leche",             unidad: "L" },
    avicola:            { producto: "Huevos",            unidad: "unidades" },
    avicola_postura:    { producto: "Huevos",            unidad: "unidades" },
    avicola_parrillero: { producto: "Pollo parrillero",  unidad: "kg" },
    porcinos:           { producto: "Carne porcina",     unidad: "kg" },
    apicola:            { producto: "Miel",              unidad: "kg" },
    huerta:             { producto: "Verduras",          unidad: "kg" },
    agricultura:        { producto: "Granos",            unidad: "kg" },
  }
  const sugerencia = PRODUCTO_SUGERIDO[entorno.tipo] ?? { producto: "", unidad: "" }

  const configData = entorno.entorno_config as { config: EntornoConfig } | null

  return (
    <>
      <Topbar
        soloMovil
        titulo={entorno.nombre}
        subtitulo={entorno.tipo}
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? "Mi Escuela"}
      />

      <main className="p-3 sm:p-6 space-y-6">
        {/* Hero header con KPIs contextuales según el tipo */}
        <EntornoHero
          id={entorno.id}
          nombre={entorno.nombre}
          tipo={entorno.tipo}
          tipoLabel={esHuerta ? textosH.tipo : undefined}
          descripcion={entorno.descripcion}
          hectareas={
            esAgricola && agricolaLotes.some((l) => l.superficie_ha)
              ? Math.round(agricolaLotes.reduce((s, l) => s + (l.superficie_ha ?? 0), 0) * 100) / 100
              : entorno.hectareas
          }
          cicloActivo={cicloActivo}
          responsables={(entorno.entorno_responsables as { profiles: { nombre: string; apellido: string } | null }[])
            .filter((r) => r.profiles).map((r) => `${r.profiles!.nombre} ${r.profiles!.apellido}`)}
          acciones={tipoPorEntorno(entorno.tipo) && puedeEditarEnt ? (
            <>
              <NextLink href={`/cargar/${id}/historial`} className={BOTON_SECUNDARIO}>Lo cargado</NextLink>
              <NextLink href={`/cargar/${id}`} className={`${BOTON_PRINCIPAL} md:hidden`}>+ {CARGAS[tipoPorEntorno(entorno.tipo)!].verbo}</NextLink>
            </>
          ) : undefined}
          kpis={(() => {
            const k: { label: string; valor: number | string; sub?: string }[] = []
            if (esPorcinos) {
              const activos = animales.filter((a) => a.activo).length
              k.push({ label: "Animales", valor: activos, sub: "activos" })
              k.push({ label: "Madres", valor: animales.filter((a) => a.activo && a.categoria === "madre").length })
            } else if (esTambo) {
              const activos = tamboAnimales.filter((a) => a.activo).length
              k.push({ label: "Vacas", valor: activos, sub: "activas" })
              const hembras = tamboAnimales.filter((a) => a.activo && a.sexo === "hembra").length
              k.push({ label: "Hembras", valor: hembras })
            } else if (esPostura) {
              const activas = posturaAnimales.filter((a) => a.activo && a.categoria === "en_postura").length
              k.push({ label: "Ponedoras", valor: activas, sub: "activas" })
              k.push({ label: "Pollitas", valor: posturaAnimales.filter((a) => a.activo && a.categoria === "pollita").length })
            } else if (esParrillero) {
              const lotesAct = parrilleroLotes.filter((l) => l.estado === "activo").length
              const aves = parrilleroLotes.filter((l) => l.estado === "activo").reduce((s, l) => s + l.aves_actuales, 0)
              k.push({ label: "Camadas", valor: lotesAct, sub: "activas" })
              k.push({ label: "Aves", valor: aves.toLocaleString("es-AR") })
            } else if (esHuerta) {
              k.push({ label: textosH.items, valor: huertaActivos.length, sub: "activos" })
              if (varH === "huerta") { const m2 = huertaActivos.reduce((s, i) => s + (i.superficieM2 ?? 0), 0); k.push({ label: "Superficie cultivada", valor: m2 ? `${m2.toLocaleString("es-AR")} m²` : "—" }) }
              else k.push({ label: "Plantas", valor: huertaActivos.reduce((s, i) => s + (i.cantidad ?? 0), 0).toLocaleString("es-AR") })
            } else if (esAgricola) {
              const camp = agricolaCampanas.filter((c) => c.estado === "en_crecimiento").length
              k.push({ label: "Campañas", valor: camp, sub: "activas" })
              k.push({ label: "Lotes", valor: agricolaLotes.length })
            } else if (esApicola) {
              const activas = apicolaColmenas.filter((c) => c.activa).length
              k.push({ label: "Colmenas", valor: activas, sub: "activas" })
              k.push({ label: "Revisiones", valor: apicolaRevisiones.length })
            }
            // Salidas y ventas del ciclo (lo que se carga en "a dónde fue")
            const vendido = distribuciones.reduce((s, d) => s + (Number(d.precio_unitario) || 0) * Number(d.cantidad), 0)
            k.push({ label: "Salidas", valor: distribuciones.filter((d) => !d.es_stock).length, sub: "en el ciclo" })
            k.push({ label: "Vendido", valor: vendido ? new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(vendido) : "—", sub: "en el ciclo" })
            return k
          })()}
        />

        {/* Config */}
        {configData?.config && (
          <ConfigResumen tipo={entorno.tipo} config={configData.config} />
        )}

        {/* Sin ciclo activo */}
        {!cicloActivo && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
            No hay un ciclo lectivo activo. Los módulos pedagógicos (Diagnóstico, Planificación, Operaciones) requieren un ciclo activo. Configurá uno en <a href="/configuracion" className="underline font-medium">Configuración</a>.
          </div>
        )}

        <DistribucionResumenBanner distribuciones={distribuciones} />

        {/* Secciones del entorno: agrupadas (Producción / Circulación / Pedagógico).
            Desktop = menú vertical; mobile = selector con grilla. */}
        {!puedeEditarEnt && (
          <p className="rounded-xl border border-border bg-muted/60 px-4 py-2.5 text-sm text-muted-foreground">
            <b className="text-foreground">Solo lectura.</b> Este entorno no está a tu cargo: podés ver todo, pero no cargar ni modificar.
          </p>
        )}
        <EntornoTabs
          soloLectura={!puedeEditarEnt}
          defaultValue={
            esTambo      ? "tambo-produccion"
            : esPorcinos   ? (chiquero ? "chiquero" : "hacienda")
            : esParrillero ? (galpon ? "galpon" : "pr-lotes")
            : esPostura    ? "ps-postura"
            : esHuerta     ? "ht-items"
            : esApicola    ? "ap-colmenas"
            : esAgricola   ? (campo ? "campo" : "ag-campanas")
            : esIndustria  ? "ind-elaboraciones"
            : "diagnostico"
          }
          secciones={[
            {
              grupo: "Producción",
              items: [
                ...(esPorcinos ? [
                  ...(chiquero ? [{ value: "chiquero", label: "Chiquero (todo)", count: chiquero.conteos.total }] : []),
                  { value: "hacienda", label: "Hacienda", count: animales.filter((a) => a.activo).length },
                  { value: "piquetes", label: "Piquetes", count: piquetes.length },
                  { value: "reproduccion", label: "Reproducción", count: reproduccion.length },
                  { value: "sanidad", label: "Sanidad", count: sanidad.length },
                  { value: "alimentacion", label: "Alimentación", count: alimentacion.length },
                  { value: "faenas", label: "Faenas", count: faenas.length },
                ] : []),
                ...(esTambo ? [
                  { value: "tambo-produccion", label: "Producción", count: tamboProduccion.length },
                  { value: "tambo-hacienda", label: "Hacienda", count: tamboAnimales.filter((a) => a.activo).length },
                  { value: "tambo-reproduccion", label: "Reproducción", count: tamboReproduccion.length },
                  { value: "tambo-sanidad", label: "Sanidad", count: tamboSanidad.length },
                ] : []),
                ...(esPostura ? [
                  { value: "ps-postura", label: "Postura", count: posturaProduccion.length },
                  { value: "ps-plantel", label: "Plantel", count: posturaAnimales.filter((a) => a.activo).length },
                  { value: "ps-alimentacion", label: "Alimentación", count: posturaAlimentacion.length },
                  { value: "ps-sanidad", label: "Sanidad", count: posturaSanidad.length },
                ] : []),
                ...(esParrillero ? [
                  ...(galpon ? [{ value: "galpon", label: "Galpón (todo)", count: galpon.lotes.reduce((s, l) => s + l.vivos, 0) }] : []),
                  { value: "pr-lotes", label: "Camadas", count: parrilleroLotes.filter((l) => l.estado === "activo").length },
                  { value: "pr-galpones", label: "Galpones", count: parrilleroGalpones.length },
                  { value: "pr-sanidad", label: "Sanidad", count: parrilleroSanidad.length },
                  { value: "pr-faenas", label: "Faenas", count: parrilleroFaenas.length },
                  { value: "pr-alimento", label: "Alimento", count: parrilleroAlimento.length },
                ] : []),
                ...(esHuerta ? [
                  { value: "ht-items", label: textosH.items, count: huertaActivos.length },
                  ...(varH === "vivero"
                    ? [{ value: "ht-ventas", label: "Salida de plantas", count: huerta?.ventas.length ?? 0 }]
                    : [{ value: "ht-cosechas", label: "Cosechas", count: huerta?.cosechas.length ?? 0 }]),
                  { value: "ht-labores", label: "Labores", count: huerta?.labores.length ?? 0 },
                ] : []),
                ...(esApicola ? [
                  { value: "ap-colmenas", label: "Colmenas", count: apicolaColmenas.filter((c) => c.activa).length },
                  { value: "ap-revisiones", label: "Revisiones", count: apicolaRevisiones.length },
                  { value: "ap-cosechas", label: "Cosechas", count: apicolaCosechas.length },
                  { value: "ap-sanidad", label: "Sanidad", count: apicolaSanidad.length },
                ] : []),
                ...(esAgricola ? [
                  ...(campo ? [{ value: "campo", label: "Campo (todo)", count: campo.lotes.length }] : []),
                  { value: "ag-campanas", label: "Campañas", count: agricolaCampanas.filter((c) => c.estado === "en_crecimiento").length },
                  { value: "ag-lotes", label: "Lotes de campo", count: agricolaLotes.length },
                  { value: "ag-cosechas", label: "Cosechas", count: agricolaCosechas.length },
                  { value: "ag-labores", label: "Labores", count: agricolaLabores.length },
                ] : []),
                ...(esIndustria ? [
                  { value: "ind-elaboraciones", label: "Elaboraciones", count: elaboraciones.length },
                  { value: "ind-recetas", label: "Recetas", count: recetas.length },
                  { value: "ind-insumos", label: "Insumos y stock", count: stockItems.length },
                ] : []),
              ],
            },
            {
              grupo: "Circulación",
              items: [
                ...(cicloActivo && !(esHuerta && varH !== "huerta") ? [{ value: "salidas", label: "Salidas", count: distribuciones.length }] : []),
                ...(esAgricola && cicloActivo ? [{ value: "canjes", label: "Canje por alimento", count: canjes.length }] : []),
                // Industria ve su stock en Insumos; vivero y monte frutal no llevan stock
                ...((esHuerta && varH !== "huerta") || esIndustria ? [] : [{ value: "stock", label: "Stock", count: stock.length }]),
                { value: "recursos", label: esIndustria ? "Inventario" : "Recursos", count: recursosEntorno.length },
                ...(pedidosPanol.listo ? [{ value: "pedidos-panol", label: "Pedidos al pañol", count: pedidosPanol.pedidos.filter((p) => p.estado === "pendiente" || p.estado === "aprobado").length || null }] : []),
                // Registros viejos: solo aparecen si este entorno tiene alguno
                ...(movimientos.length ? [{ value: "movimientos", label: "Movimientos (anterior)", count: movimientos.length }] : []),
                ...(lotes.length ? [{ value: "lotes", label: "Trazabilidad", count: lotes.length }] : []),
              ],
            },
            {
              grupo: "Pedagógico",
              items: [
                { value: "diagnostico", label: "Diagnóstico", count: null },
                { value: "planificacion", label: "Planificación", count: planificacion.length },
                { value: "operaciones", label: "Operaciones", count: operaciones.length },
                ...(esHuerta && varH === "huerta" ? [] : [{ value: "tareas", label: "Tareas", count: tareas.filter((t) => !t.completada).length || null, alerta: tareas.some((t) => !t.completada) }]),
              ],
            },
          ].filter((g) => g.items.length > 0)}
        >

          {esAgricola && campo && (
            <TabsContent value="campo" className="mt-2 lg:mt-0">
              <CampoView data={campo} entornoId={id} puedeEditar={puedeEditarEnt} />
            </TabsContent>
          )}

          {esParrillero && galpon && (
            <TabsContent value="galpon" className="mt-2 lg:mt-0">
              <GalponView data={galpon} entornoId={id} puedeEditar={puedeEditarEnt} />
            </TabsContent>
          )}

          {/* ── Porcinos ─────────────────────────────────────── */}
          {esPorcinos && chiquero && (
            <TabsContent value="chiquero" className="mt-2 lg:mt-0">
              <ChiqueroView data={chiquero} entornoId={id} cicloId={cicloActivo?.id ?? null} puedeEditar={puedeEditarEnt} />
            </TabsContent>
          )}
          {esPorcinos && cicloActivo && (
            <>
              <TabsContent value="hacienda" className="mt-2 lg:mt-0">
                <TabHacienda animales={animales} piquetes={piquetes} reproduccion={reproduccion} sanidad={sanidad} entornoId={id} cicloId={cicloActivo.id} pesadas={pesadasEntorno} reproduccionEntorno={reproduccionEntorno} sanidadEntorno={sanidadEntorno} />
              </TabsContent>
              <TabsContent value="piquetes" className="mt-2 lg:mt-0">
                <TabPiquetes piquetes={piquetes} animales={animales} entornoId={id} />
              </TabsContent>
              <TabsContent value="reproduccion" className="mt-2 lg:mt-0">
                {chiquero ? (
                  <ChiqueroView data={chiquero} entornoId={id} cicloId={cicloActivo.id} puedeEditar={puedeEditarEnt} soloReproduccion />
                ) : (
                  <TabReproduccion reproduccion={reproduccion} animales={animales} sanidad={sanidad} entornoId={id} cicloId={cicloActivo.id}
                    reproduccionEntorno={reproduccionEntorno} sanidadEntorno={sanidadEntorno} pesadas={pesadasEntorno} piquetes={piquetes} />
                )}
              </TabsContent>
              <TabsContent value="sanidad" className="mt-2 lg:mt-0">
                <TabSanidad sanidad={sanidad} animales={animales} piquetes={piquetes} reproduccion={reproduccion} entornoId={id} cicloId={cicloActivo.id}
                  sanidadEntorno={sanidadEntorno} reproduccionEntorno={reproduccionEntorno} pesadas={pesadasEntorno} />
              </TabsContent>
              <TabsContent value="alimentacion" className="mt-2 lg:mt-0">
                <TabAlimentacion alimentacion={alimentacion} piquetes={piquetes} entornoId={id} cicloId={cicloActivo.id} productos={productos.map((p) => ({ id: p.id, nombre: p.nombre }))} />
              </TabsContent>
              <TabsContent value="faenas" className="mt-2 lg:mt-0">
                <TabFaenas faenas={faenas} animales={animales} reproduccion={reproduccion} sanidad={sanidad} entornoId={id} cicloId={cicloActivo.id} />
              </TabsContent>
            </>
          )}

          {/* ── Tambo ────────────────────────────────────────── */}
          {esTambo && cicloActivo && (
            <>
              <TabsContent value="tambo-produccion" className="mt-2 lg:mt-0">
                <TabProduccion
                  produccion={tamboProduccion}
                  entornoId={id}
                  cicloId={cicloActivo.id}
                  vacasOrdeño={tamboAnimales.filter((a) => a.activo && a.categoria === "vaca_ordeño").length}
                  clientes={clientes}
                  distribuciones={distribuciones}
                  entornos={otrosEntornos}
                />
              </TabsContent>
              <TabsContent value="tambo-hacienda" className="mt-2 lg:mt-0">
                <TabTamboHacienda animales={tamboAnimales} reproduccion={tamboReproduccion} sanidad={tamboSanidad} pesadas={tamboPesadas} entornoId={id} cicloId={cicloActivo.id} reproduccionEntorno={tamboReproduccionEntorno} sanidadEntorno={tamboSanidadEntorno} tareasIndividuos={tareasIndividuos} pajuelas={tamboPajuelas} />
              </TabsContent>
              <TabsContent value="tambo-reproduccion" className="mt-2 lg:mt-0">
                <TabTamboReproduccion reproduccion={tamboReproduccion} animales={tamboAnimales} sanidad={tamboSanidad} pesadas={tamboPesadas} entornoId={id} cicloId={cicloActivo.id} reproduccionEntorno={tamboReproduccionEntorno} sanidadEntorno={tamboSanidadEntorno} tareasIndividuos={tareasIndividuos} pajuelas={tamboPajuelas} />
              </TabsContent>
              <TabsContent value="tambo-sanidad" className="mt-2 lg:mt-0">
                <TabTamboSanidad sanidad={tamboSanidad} animales={tamboAnimales} reproduccion={tamboReproduccion} entornoId={id} cicloId={cicloActivo.id} sanidadEntorno={tamboSanidadEntorno} reproduccionEntorno={tamboReproduccionEntorno} />
              </TabsContent>
            </>
          )}

          {/* ── Postura ─────────────────────────────────────── */}
          {/* Plantel: no requiere ciclo lectivo */}
          {esPostura && (
            <TabsContent value="ps-plantel" className="mt-2 lg:mt-0">
              <TabPosturaPlantel animales={posturaAnimales} sanidad={posturaSanidad} entornoId={id} />
            </TabsContent>
          )}
          {/* Producción, Alimentación, Sanidad: requieren ciclo */}
          {esPostura && (
            <>
              <TabsContent value="ps-postura" className="mt-2 lg:mt-0">
                {cicloActivo ? (
                  <TabPosturaProduccion
                    produccion={posturaProduccion}
                    entornoId={id}
                    cicloId={cicloActivo.id}
                    gallinasActivas={posturaAnimales.filter((a) => a.activo && a.categoria === "en_postura").length}
                    clientes={clientes}
                    distribuciones={distribuciones}
                    entornos={otrosEntornos}
                  />
                ) : <SinCicloNotice />}
              </TabsContent>
              <TabsContent value="ps-alimentacion" className="mt-2 lg:mt-0">
                {cicloActivo ? (
                  <TabPosturaAlimentacion
                    alimentacion={posturaAlimentacion}
                    entornoId={id}
                    cicloId={cicloActivo.id}
                    gallinasActivas={posturaAnimales.filter((a) => a.activo && a.categoria === "en_postura").length}
                    productos={productos.map((p) => ({ id: p.id, nombre: p.nombre }))}
                  />
                ) : <SinCicloNotice />}
              </TabsContent>
              <TabsContent value="ps-sanidad" className="mt-2 lg:mt-0">
                {cicloActivo ? (
                  <TabPosturaSanidad sanidad={posturaSanidad} animales={posturaAnimales} entornoId={id} cicloId={cicloActivo.id} />
                ) : <SinCicloNotice />}
              </TabsContent>
            </>
          )}

          {/* ── Parrillero ──────────────────────────────────── */}
          {/* Galpones: no requieren ciclo lectivo */}
          {esParrillero && (
            <TabsContent value="pr-galpones" className="mt-2 lg:mt-0">
              <TabParrilleroGalpones galpones={parrilleroGalpones} entornoId={id} />
            </TabsContent>
          )}
          {/* Lotes, Sanidad, Faenas: requieren ciclo */}
          {esParrillero && (
            <>
              <TabsContent value="pr-lotes" className="mt-2 lg:mt-0">
                {cicloActivo ? (
                  <TabParrilleroLotes lotes={parrilleroLotes} galpones={parrilleroGalpones} sanidad={parrilleroSanidad} faenas={parrilleroFaenas} bajas={parrilleroBajas} entornoId={id} cicloId={cicloActivo.id} tareasIndividuos={tareasIndividuos} />
                ) : <SinCicloNotice />}
              </TabsContent>
              <TabsContent value="pr-sanidad" className="mt-2 lg:mt-0">
                {cicloActivo ? (
                  <TabParrilleroSanidad sanidad={parrilleroSanidad} lotes={parrilleroLotes} faenas={parrilleroFaenas} entornoId={id} cicloId={cicloActivo.id} />
                ) : <SinCicloNotice />}
              </TabsContent>
              <TabsContent value="pr-faenas" className="mt-2 lg:mt-0">
                {cicloActivo ? (
                  <TabParrilleroFaenas faenas={parrilleroFaenas} lotes={parrilleroLotes} sanidad={parrilleroSanidad} entornoId={id} />
                ) : <SinCicloNotice />}
              </TabsContent>
              <TabsContent value="pr-alimento" className="mt-2 lg:mt-0">
                {cicloActivo ? (
                  <TabParrilleroAlimento alimentacion={parrilleroAlimento} lotes={parrilleroLotes} entornoId={id} cicloId={cicloActivo.id} productos={productos.map((p) => ({ id: p.id, nombre: p.nombre }))} />
                ) : <SinCicloNotice />}
              </TabsContent>
            </>
          )}

          {/* ── Apícola ─────────────────────────────────────── */}
          {esApicola && cicloActivo && (
            <>
              <TabsContent value="ap-colmenas" className="mt-2 lg:mt-0">
                <TabApicolaColmenas colmenas={apicolaColmenas} revisiones={apicolaRevisiones} cosechas={apicolaCosechas} sanidad={apicolaSanidad} entornoId={id} />
              </TabsContent>
              <TabsContent value="ap-revisiones" className="mt-2 lg:mt-0">
                <TabApicolaRevisiones revisiones={apicolaRevisiones} colmenas={apicolaColmenas} cosechas={apicolaCosechas} sanidad={apicolaSanidad} entornoId={id} cicloId={cicloActivo.id} />
              </TabsContent>
              <TabsContent value="ap-cosechas" className="mt-2 lg:mt-0">
                <TabApicolaCosechas cosechas={apicolaCosechas} colmenas={apicolaColmenas} revisiones={apicolaRevisiones} sanidad={apicolaSanidad} entornoId={id} cicloId={cicloActivo.id} />
              </TabsContent>
              <TabsContent value="ap-sanidad" className="mt-2 lg:mt-0">
                <TabApicolaSanidad sanidad={apicolaSanidad} colmenas={apicolaColmenas} revisiones={apicolaRevisiones} cosechas={apicolaCosechas} entornoId={id} cicloId={cicloActivo.id} />
              </TabsContent>
            </>
          )}

          {/* ── Agrícola ────────────────────────────────────── */}
          {esAgricola && cicloActivo && (
            <>
              <TabsContent value="ag-campanas" className="mt-2 lg:mt-0">
                <TabAgricolaCampanas campanas={agricolaCampanas} cosechas={agricolaCosechas} labores={agricolaLabores} lotes={agricolaLotes} entornoId={id} cicloId={cicloActivo.id} />
              </TabsContent>
              <TabsContent value="ag-lotes" className="mt-2 lg:mt-0">
                <TabAgricolaLotes lotes={agricolaLotes} campanas={agricolaCampanas} cosechas={agricolaCosechas} labores={agricolaLabores} entornoId={id} cicloId={cicloActivo.id} escuelaCentro={escuelaCentro} />
              </TabsContent>
              <TabsContent value="ag-cosechas" className="mt-2 lg:mt-0">
                <TabAgricolaCosechas cosechas={agricolaCosechas} campanas={agricolaCampanas} labores={agricolaLabores} entornoId={id} />
              </TabsContent>
              <TabsContent value="ag-labores" className="mt-2 lg:mt-0">
                <TabAgricolaLabores labores={agricolaLabores} campanas={agricolaCampanas} lotes={agricolaLotes} cosechas={agricolaCosechas} entornoId={id} cicloId={cicloActivo.id} />
              </TabsContent>
            </>
          )}

          {/* ── Huerta ──────────────────────────────────────── */}
          {esHuerta && huerta && (
            <>
              {(["items", "cosechas", "ventas", "labores"] as const).map((sec) => (
                <TabsContent key={sec} value={`ht-${sec}`} className="mt-2 lg:mt-0">
                  <HuertaVista data={huerta} entornoId={id} seccion={sec} puedeEditar={puedeEditarEnt} />
                </TabsContent>
              ))}
            </>
          )}

          {/* ── Industria (sala de elaboración) ──────────────── */}
          {esIndustria && (
            <>
              <TabsContent value="ind-elaboraciones" className="mt-2 lg:mt-0">
                {cicloActivo ? (
                  <TabElaboraciones elaboraciones={elaboraciones} recetas={recetas} entornoId={id} cicloId={cicloActivo.id} stock={stockItems} precios={preciosInsumos} distribuciones={distribuciones} />
                ) : <SinCicloNotice />}
              </TabsContent>
              <TabsContent value="ind-recetas" className="mt-2 lg:mt-0">
                <TabRecetas recetas={recetas} entornoId={id} stock={stockItems} />
              </TabsContent>
              <TabsContent value="ind-insumos" className="mt-2 lg:mt-0">
                <TabInsumos compras={comprasInsumos} stock={stockItems} entornoId={id} precios={preciosInsumos} />
              </TabsContent>
            </>
          )}

          {/* ── Diagnóstico ─────────────────────────────────── */}
          <TabsContent value="diagnostico" className="mt-2 lg:mt-0">
            {cicloActivo ? (
              <TabDiagnostico
                diagnostico={diagnostico}
                entornoId={id}
                cicloId={cicloActivo.id}
                recursos={recursosEntorno}
              />
            ) : (
              <p className="text-sm text-muted-foreground py-8 text-center">Requiere ciclo lectivo activo.</p>
            )}
          </TabsContent>

          {/* ── Planificación ────────────────────────────────── */}
          <TabsContent value="planificacion" className="mt-2 lg:mt-0">
            {cicloActivo ? (
              <TabPlanificacion
                registros={planificacion}
                entornoId={id}
                cicloId={cicloActivo.id}
              />
            ) : (
              <p className="text-sm text-muted-foreground py-8 text-center">Requiere ciclo lectivo activo.</p>
            )}
          </TabsContent>

          {/* ── Operaciones ──────────────────────────────────── */}
          <TabsContent value="operaciones" className="mt-2 lg:mt-0">
            {cicloActivo ? (
              <TabOperaciones
                operaciones={operaciones}
                entornoId={id}
                cicloId={cicloActivo.id}
                soloIngresos={esHuerta && varH !== "huerta"}
                puedeEditar={puedeEditarEnt}
              />
            ) : (
              <p className="text-sm text-muted-foreground py-8 text-center">Requiere ciclo lectivo activo.</p>
            )}
          </TabsContent>

          {/* ── Salidas / Distribuciones ─────────────────────── */}
          {cicloActivo && (
            <TabsContent value="salidas" className="mt-2 lg:mt-0">
              <TabDistribuciones
                distribuciones={distribuciones}
                clientes={clientes}
                entornoId={id}
                cicloId={cicloActivo.id}
                productoSugerido={sugerencia.producto}
                unidadSugerida={sugerencia.unidad}
                entornos={otrosEntornos}
                stockProductos={stockItems.map((s) => ({ nombre: s.nombre, unidad: s.unidad }))}
              />
            </TabsContent>
          )}

          {/* ── Movimientos ──────────────────────────────────── */}
          <TabsContent value="movimientos" className="mt-2 lg:mt-0">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs text-muted-foreground">
                Producción, traslados, consumos y ventas de productos de este entorno.
              </p>
              {puedeEditarEnt && (
                <NuevoMovimientoDialog
                  entornos={todosEntornos}
                  productos={productos}
                  entornoPreseleccionado={id}
                  stock={stockEntorno.map((s) => ({
                    producto_id: (s.productos as { id: string; nombre: string; unidad_medida: string }).id,
                    nombre: (s.productos as { id: string; nombre: string; unidad_medida: string }).nombre,
                    unidad_medida: (s.productos as { id: string; nombre: string; unidad_medida: string }).unidad_medida,
                    cantidad: s.cantidad,
                    entorno_id: (s.entornos as { id: string }).id,
                  }))}
                  recursos={recursosConEntorno}
                />
              )}
            </div>
            {movimientos.length === 0 ? (
              <div className="text-center py-10 bg-card rounded-lg border border-border">
                <p className="text-sm text-muted-foreground">Sin movimientos registrados</p>
                <p className="text-xs text-muted-foreground mt-1">Registrá producción, traslados o consumos con el botón de arriba.</p>
              </div>
            ) : (
              <div className="bg-card rounded-lg border border-border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-background hover:bg-background">
                      <TableHead className="text-xs text-muted-foreground font-medium">Fecha</TableHead>
                      <TableHead className="text-xs text-muted-foreground font-medium">Tipo</TableHead>
                      <TableHead className="text-xs text-muted-foreground font-medium">Producto</TableHead>
                      <TableHead className="text-xs text-muted-foreground font-medium">Origen → Destino</TableHead>
                      <TableHead className="text-xs text-muted-foreground font-medium text-right">Cantidad</TableHead>
                      <TableHead className="text-xs text-muted-foreground font-medium hidden md:table-cell">Lote</TableHead>
                      <TableHead className="text-xs text-muted-foreground font-medium hidden lg:table-cell">Alumno</TableHead>
                      <TableHead className="text-xs text-muted-foreground font-medium w-8"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {movimientos.map((m) => {
                      const prod = m.productos as { nombre: string } | null
                      const recurso = m.recursos as { nombre: string } | null
                      const lote = m.lotes as { codigo: string } | null
                      const alumno = m.alumnos as { id?: string; nombre: string; apellido: string } | null
                      const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
                      const origen = m.entorno_origen_rel?.nombre ?? null
                      const destino = m.entorno_destino_rel?.nombre ?? (m.destino_especial ? cap(m.destino_especial) : null)
                      return (
                        <TableRow key={m.id} className="hover:bg-background">
                          <TableCell className="text-xs font-mono text-foreground">
                            {fechaLocal(m.fecha).toLocaleDateString("es-AR")}
                          </TableCell>
                          <TableCell>
                            <MovimientoTipoBadge tipo={m.tipo} />
                          </TableCell>
                          <TableCell className="text-sm text-foreground">
                            {prod?.nombre ?? recurso?.nombre ?? "—"}
                            {recurso && <span className="text-[10px] text-muted-foreground ml-1">recurso</span>}
                          </TableCell>
                          <TableCell className="text-xs text-foreground">
                            {origen && destino
                              ? <span className="whitespace-nowrap">{origen} <span className="text-muted-foreground">→</span> {destino}</span>
                              : (origen ?? destino ?? <span className="text-muted-foreground">—</span>)}
                          </TableCell>
                          <TableCell className="text-sm font-mono text-right text-foreground">
                            {m.cantidad} <span className="text-muted-foreground text-xs">{m.unidad_medida}</span>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground font-mono hidden md:table-cell">
                            {lote?.codigo ?? "—"}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground hidden lg:table-cell">
                            {alumno ? (alumno.id ? <AlumnoLink id={alumno.id} apellido={alumno.apellido} nombre={alumno.nombre} /> : `${alumno.apellido}, ${alumno.nombre}`) : "—"}
                          </TableCell>
                          <TableCell className="text-right">
                            {puedeEditarEnt && (
                              <MovimientoAcciones
                                id={m.id}
                                detalle={`${m.tipo} · ${m.cantidad} ${m.unidad_medida}${prod ? " " + prod.nombre : ""}`}
                              />
                            )}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </TabsContent>

          {/* ── Stock ────────────────────────────────────────── */}
          <TabsContent value="stock" className="mt-2 lg:mt-0">
            {esHuerta && puedeEditarEnt && (
              <div className="mb-3 flex justify-end">
                <StockAgregar entornoId={id} productos={stockItems.map((x) => ({ nombre: x.nombre, unidad: x.unidad }))} />
              </div>
            )}
            {stock.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">Sin stock registrado</p>
            ) : (
              <div className="bg-card rounded-lg border border-border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-background hover:bg-background">
                      <TableHead className="text-xs text-muted-foreground font-medium">Producto</TableHead>
                      <TableHead className="text-xs text-muted-foreground font-medium text-right">Cantidad</TableHead>
                      <TableHead className="text-xs text-muted-foreground font-medium hidden sm:table-cell">Actualizado</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {stock.map((s) => {
                      const prod = s.productos as { nombre: string; unidad_medida: string } | null
                      return (
                        <TableRow key={s.id} className="hover:bg-background">
                          <TableCell className="text-sm font-medium text-foreground">{prod?.nombre ?? "—"}</TableCell>
                          <TableCell className="text-right">
                            <span className="text-sm font-mono font-semibold text-foreground">{s.cantidad}</span>
                            <span className="text-xs text-muted-foreground ml-1">{prod?.unidad_medida}</span>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground font-mono hidden sm:table-cell">
                            {new Date(s.updated_at).toLocaleDateString("es-AR")}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </TabsContent>

          {/* ── Lotes ────────────────────────────────────────── */}
          <TabsContent value="lotes" className="mt-2 lg:mt-0">
            {lotes.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">Sin lotes registrados</p>
            ) : (
              <div className="bg-card rounded-lg border border-border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-background hover:bg-background">
                      <TableHead className="text-xs text-muted-foreground font-medium">Código</TableHead>
                      <TableHead className="text-xs text-muted-foreground font-medium">Producto</TableHead>
                      <TableHead className="text-xs text-muted-foreground font-medium hidden sm:table-cell">Inicio</TableHead>
                      <TableHead className="text-xs text-muted-foreground font-medium hidden sm:table-cell">Fin</TableHead>
                      <TableHead className="text-xs text-muted-foreground font-medium">Estado</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lotes.map((l) => {
                      const prod = l.productos as { nombre: string } | null
                      return (
                        <TableRow key={l.id} className="hover:bg-background">
                          <TableCell className="text-sm font-mono font-semibold text-primary">{l.codigo}</TableCell>
                          <TableCell className="text-sm text-foreground">{prod?.nombre ?? "—"}</TableCell>
                          <TableCell className="text-xs font-mono text-muted-foreground hidden sm:table-cell">
                            {l.fecha_inicio ? fechaLocal(l.fecha_inicio).toLocaleDateString("es-AR") : "—"}
                          </TableCell>
                          <TableCell className="text-xs font-mono text-muted-foreground hidden sm:table-cell">
                            {l.fecha_fin ? fechaLocal(l.fecha_fin).toLocaleDateString("es-AR") : "—"}
                          </TableCell>
                          <TableCell>
                            <Badge className={l.activo ? "bg-success-muted text-success border-0 text-xs" : "bg-muted text-muted-foreground border-0 text-xs"}>
                              {l.activo ? "Activo" : "Cerrado"}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </TabsContent>

          {/* ── Recursos ─────────────────────────────────────── */}
          <TabsContent value="recursos" className="mt-2 lg:mt-0">
            <RecursosLista
              recursos={recursosConEntorno.map((r) => ({ ...r, entornos: { nombre: entorno.nombre, tipo: entorno.tipo } }))}
              entornos={[{ id: entorno.id, nombre: entorno.nombre, tipo: entorno.tipo }]}
            />
          </TabsContent>

          {/* ── Canje de grano por alimento (Agricultura) ─────── */}
          {esAgricola && cicloActivo && (
            <TabsContent value="canjes" className="mt-2 lg:mt-0">
              <CanjesView
                canjes={canjes}
                entornos={todosEntornos.map((e) => ({ id: e.id, nombre: e.nombre, tipo: e.tipo }))}
                productos={productos.map((p) => ({ id: p.id, nombre: p.nombre, unidad_medida: String(p.unidad_medida) }))}
                cicloId={cicloActivo.id}
              />
            </TabsContent>
          )}

          {/* ── Pedidos al pañol: los ve el pañolero en su solapa ── */}
          {pedidosPanol.listo && (
            <TabsContent value="pedidos-panol" className="mt-2 lg:mt-0">
              <PedidosPanol pedidos={pedidosPanol.pedidos} items={pedidosPanol.items} entornos={[]} gestiona={false} userId={session.user.id}
                entornoFijo={{ id, nombre: entorno.nombre }} puedePedir={puedeEditarEnt}
                descripcion="Lo que este entorno le pide al pañol. El pañolero lo ve en su solapa de pedidos y lo aprueba o entrega." />
            </TabsContent>
          )}

          {/* ── Tareas ───────────────────────────────────────── */}
          <TabsContent value="tareas" className="mt-2 lg:mt-0">
            <TareasTab tareas={tareas} entornoId={id} cicloId={cicloActivo?.id ?? null} />
          </TabsContent>
        </EntornoTabs>
      </main>
    </>
  )
}

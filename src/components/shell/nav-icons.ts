import {
  Home, Sprout, ArrowRightLeft, Package, Layers, Wrench,
  Users, CalendarDays, BookOpen, Link2, Landmark, FileText,
  BarChart2, Settings, Utensils, ClipboardCheck, GraduationCap,
  ShoppingCart, Gauge, RefreshCw, AlertTriangle, TrendingUp,
  ShieldAlert, Bug, Repeat, Truck, Fuel, PlusCircle, type LucideIcon,
} from "lucide-react"

/** Iconos del nav por nombre. Compartido entre el sidebar y la barra mobile. */
export const NAV_ICONS: Record<string, LucideIcon> = {
  home: Home,
  sprout: Sprout,
  "arrow-right-left": ArrowRightLeft,
  package: Package,
  layers: Layers,
  wrench: Wrench,
  users: Users,
  "calendar-days": CalendarDays,
  "book-open": BookOpen,
  link: Link2,
  landmark: Landmark,
  "bar-chart-2": BarChart2,
  gauge: Gauge,
  "refresh-cw": RefreshCw,
  "alert-triangle": AlertTriangle,
  "trending-up": TrendingUp,
  "shield-alert": ShieldAlert,
  settings: Settings,
  utensils: Utensils,
  "clipboard-check": ClipboardCheck,
  "graduation-cap": GraduationCap,
  "shopping-cart": ShoppingCart,
  "file-text": FileText,
  bug: Bug,
  repeat: Repeat,
  truck: Truck,
  fuel: Fuel,
  "plus-circle": PlusCircle,
}

export const navIcon = (nombre: string): LucideIcon => NAV_ICONS[nombre] ?? Home

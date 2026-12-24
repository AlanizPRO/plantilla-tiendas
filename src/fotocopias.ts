// Servicio de fotocopias e impresiones (módulo "fotocopias"). No usa inventario: se cobra por cara en la Caja.
import { cliente } from './cliente'

export type Tamano = 'carta' | 'oficio'
export type Tinta = 'bn' | 'color'
export type TipoCopia = 'copia' | 'impresion'
// Cómo se cobra un servicio extra: un solo precio, un precio por tamaño/tipo (enmicado carnet, carta…)
// o por rangos de hojas (engargolado de 1 a 20 hojas, de 21 a 40…).
export type ModoExtra = 'fijo' | 'opciones' | 'rangos'
export type OpcionExtra = { nombre: string; precio: number }
export type RangoExtra = { hasta: number; precio: number }
export type Extra = { nombre: string; precio: number; unidad: string; modo?: ModoExtra; opciones?: OpcionExtra[]; rangos?: RangoExtra[] }
// Precio por cara. Clave: `${tipo}-${tamano}-${tinta}`, por ejemplo "copia-carta-bn".
export type PreciosCopias = { precios: Record<string, number>; extras: Extra[] }

export const TAMANOS: Record<Tamano, string> = { carta: 'Carta', oficio: 'Oficio' }
export const TINTAS: Record<Tinta, string> = { bn: 'Blanco y negro', color: 'Color' }
export const TIPOS: Record<TipoCopia, string> = { copia: 'Fotocopia', impresion: 'Impresión' }
export const clave = (t: TipoCopia, tm: Tamano, ti: Tinta) => `${t}-${tm}-${ti}`

// Precios de arranque de enmicado y engargolado (los cambia el dueño en Ajustes).
const OPCIONES_ENMICADO: OpcionExtra[] = [{ nombre: 'Carnet', precio: 10 }, { nombre: 'Media carta', precio: 15 }, { nombre: 'Carta', precio: 20 }, { nombre: 'Oficio', precio: 25 }]
const RANGOS_ENGARGOLADO: RangoExtra[] = [{ hasta: 20, precio: 40 }, { hasta: 40, precio: 60 }, { hasta: 100, precio: 80 }]

// Precios de arranque (el dueño los cambia en Ajustes). cliente.json puede traer "copias" con otros.
const BASE: PreciosCopias = {
  precios: {
    'copia-carta-bn': 1, 'copia-oficio-bn': 1.5, 'copia-carta-color': 5, 'copia-oficio-color': 7,
    'impresion-carta-bn': 2, 'impresion-oficio-bn': 3, 'impresion-carta-color': 10, 'impresion-oficio-color': 12,
  },
  extras: [
    { nombre: 'Escaneo', precio: 5, unidad: 'página' },
    { nombre: 'Enmicado (plastificado)', precio: 20, unidad: 'hoja', modo: 'opciones', opciones: OPCIONES_ENMICADO },
    { nombre: 'Engargolado (anillado)', precio: 40, unidad: 'documento', modo: 'rangos', rangos: RANGOS_ENGARGOLADO },
  ],
}
export const COPIAS_INICIALES: PreciosCopias = { ...BASE, ...((cliente as { copias?: Partial<PreciosCopias> }).copias ?? {}) }
export const preciosDe = (p?: Partial<PreciosCopias>): PreciosCopias => ({
  precios: { ...COPIAS_INICIALES.precios, ...(p?.precios ?? {}) },
  extras: (p?.extras ?? COPIAS_INICIALES.extras).map(conModo),
})
// Tiendas que guardaron sus servicios antes de que hubiera tamaños y rangos: el enmicado y el engargolado los reciben.
function conModo(e: Extra): Extra {
  if (e.modo) return e
  if (/enmica|plastifica/i.test(e.nombre)) return { ...e, modo: 'opciones', opciones: OPCIONES_ENMICADO }
  if (/engargola|anilla|empasta/i.test(e.nombre)) return { ...e, modo: 'rangos', rangos: RANGOS_ENGARGOLADO }
  return { ...e, modo: 'fijo' }
}
// Rangos ordenados y precio para un documento de tantas hojas (si pasa del último, el del último).
export const rangosOrdenados = (e: Extra) => [...(e.rangos ?? [])].filter((r) => r.hasta > 0).sort((a, b) => a.hasta - b.hasta)
export function precioPorHojas(e: Extra, hojas: number) {
  const rs = rangosOrdenados(e)
  return (rs.find((r) => hojas <= r.hasta) ?? rs[rs.length - 1])?.precio ?? e.precio
}
// Los servicios van en la venta con este prefijo: no son productos y no restan inventario.
export const PREFIJO_SERVICIO = 'servicio-'
export const esServicio = (productoId: string) => productoId.startsWith(PREFIJO_SERVICIO)

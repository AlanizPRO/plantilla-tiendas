// Servicio de fotocopias e impresiones (módulo "fotocopias"). No usa inventario: se cobra por cara en la Caja.
import { cliente } from './cliente'

export type Tamano = 'carta' | 'oficio'
export type Tinta = 'bn' | 'color'
export type TipoCopia = 'copia' | 'impresion'
export type Extra = { nombre: string; precio: number; unidad: string }
// Precio por cara. Clave: `${tipo}-${tamano}-${tinta}`, por ejemplo "copia-carta-bn".
export type PreciosCopias = { precios: Record<string, number>; extras: Extra[] }

export const TAMANOS: Record<Tamano, string> = { carta: 'Carta', oficio: 'Oficio' }
export const TINTAS: Record<Tinta, string> = { bn: 'Blanco y negro', color: 'Color' }
export const TIPOS: Record<TipoCopia, string> = { copia: 'Fotocopia', impresion: 'Impresión' }
export const clave = (t: TipoCopia, tm: Tamano, ti: Tinta) => `${t}-${tm}-${ti}`

// Precios de arranque (el dueño los cambia en Ajustes). cliente.json puede traer "copias" con otros.
const BASE: PreciosCopias = {
  precios: {
    'copia-carta-bn': 1, 'copia-oficio-bn': 1.5, 'copia-carta-color': 5, 'copia-oficio-color': 7,
    'impresion-carta-bn': 2, 'impresion-oficio-bn': 3, 'impresion-carta-color': 10, 'impresion-oficio-color': 12,
  },
  extras: [
    { nombre: 'Escaneo', precio: 5, unidad: 'página' },
    { nombre: 'Enmicado (plastificado)', precio: 20, unidad: 'hoja' },
    { nombre: 'Engargolado (anillado)', precio: 40, unidad: 'documento' },
  ],
}
export const COPIAS_INICIALES: PreciosCopias = { ...BASE, ...((cliente as { copias?: Partial<PreciosCopias> }).copias ?? {}) }
export const preciosDe = (p?: Partial<PreciosCopias>): PreciosCopias => ({
  precios: { ...COPIAS_INICIALES.precios, ...(p?.precios ?? {}) },
  extras: p?.extras ?? COPIAS_INICIALES.extras,
})
// Los servicios van en la venta con este prefijo: no son productos y no restan inventario.
export const PREFIJO_SERVICIO = 'servicio-'
export const esServicio = (productoId: string) => productoId.startsWith(PREFIJO_SERVICIO)

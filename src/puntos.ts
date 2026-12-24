import { doc, increment, serverTimestamp, writeBatch } from 'firebase/firestore'
import qrcode from 'qrcode-generator'
import { codigoEnlace, type Ajustes } from './datos'
import { db } from './firebase'

// Tarjeta de estrellas: el cliente junta una estrella por compra y al llegar a la meta recibe su regalía.
// La cuenta vive en clientes/{id}.estrellas (la ve el equipo) y una copia pública en tarjetas/{código},
// que el cliente abre con su enlace /t/{código} (solo con el código; no se puede listar).
// minimo: compra mínima para ganar la estrella (0 = cualquier compra).
export type Puntos = { meta: number; premio: string; minimo: number }
export const puntosDe = (a: Pick<Ajustes, 'puntos'>): Puntos => ({
  meta: Math.max(2, Number(a.puntos?.meta) || 10), premio: a.puntos?.premio?.trim() || 'Una regalía de la tienda', minimo: Math.max(0, Number(a.puntos?.minimo) || 0),
})
export const textoCompra = (p: Puntos, moneda: string) => p.minimo > 0 ? `compra de ${moneda}${p.minimo} o más` : 'compra'
export type ConTarjeta = { id: string; nombre: string; estrellas?: number; canjes?: number; tarjeta?: string }

export const enlaceTarjeta = (codigo: string) => `${location.origin}/t/${codigo}`
// Código de la tarjeta dentro de lo que leyó la cámara (el QR trae el enlace completo).
export const codigoDeTarjeta = (leido: string) => /\/t\/([a-z0-9]{12,40})\b/i.exec(leido)?.[1] ?? ''

// Crea la tarjeta si el cliente todavía no tiene una. Devuelve su código.
export async function asegurarTarjeta(c: ConTarjeta) {
  if (c.tarjeta) return c.tarjeta
  const codigo = codigoEnlace()
  const lote = writeBatch(db)
  lote.set(doc(db, 'tarjetas', codigo), { clienteId: c.id, nombre: c.nombre, estrellas: c.estrellas ?? 0, canjes: c.canjes ?? 0, actualizada: serverTimestamp() })
  lote.update(doc(db, 'clientes', c.id), { tarjeta: codigo })
  await lote.commit()
  return codigo
}

// Suma (o quita, con n negativo) estrellas en el cliente y en su tarjeta a la vez.
export async function sumarEstrellas(c: ConTarjeta, n: number) {
  const lote = writeBatch(db)
  lote.update(doc(db, 'clientes', c.id), { estrellas: increment(n) })
  if (c.tarjeta) lote.set(doc(db, 'tarjetas', c.tarjeta), { nombre: c.nombre, estrellas: increment(n), actualizada: serverTimestamp() }, { merge: true })
  await lote.commit()
}

// Entregar la regalía: se descuentan las estrellas de la meta y se cuenta un canje.
export async function entregarRegalia(c: ConTarjeta, meta: number) {
  const lote = writeBatch(db)
  lote.update(doc(db, 'clientes', c.id), { estrellas: increment(-meta), canjes: increment(1) })
  if (c.tarjeta) lote.set(doc(db, 'tarjetas', c.tarjeta), { estrellas: increment(-meta), canjes: increment(1), actualizada: serverTimestamp() }, { merge: true })
  await lote.commit()
}

export function mensajeTarjeta(nombre: string, tienda: string, codigo: string, estrellas: number, p: Puntos, moneda: string) {
  return `Hola ${nombre.split(' ')[0]} ⭐\nEsta es tu tarjeta de estrellas de ${tienda}. Llevas ${estrellas} de ${p.meta}.\nCon cada ${textoCompra(p, moneda)} sumas una estrella y al llegar a ${p.meta} recibes: ${p.premio}.\nMuéstrala al pagar: ${enlaceTarjeta(codigo)}`
}

// QR como dibujo SVG (sin internet).
export function qrSvg(texto: string) {
  const q = qrcode(0, 'M'); q.addData(texto); q.make()
  return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true })
}

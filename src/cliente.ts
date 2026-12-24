// Datos de esta tienda. Los escribe la Super App en src/cliente.json.
import datos from './cliente.json'

// puntos: tarjeta de estrellas para clientes (una por compra en la Caja; regalía al llegar a la meta).
// fotocopias: botón en la Caja para cobrar copias, impresiones y escaneos por cara (sin inventario).
// existencias: cada producto lleva cantidad (50 lápices) y se vende por la Caja; sin él, cada producto es una pieza (relojes).
export type Modulo = 'inventario' | 'ubicaciones' | 'selecciones' | 'proformas' | 'existencias' | 'fotocopias' | 'puntos'

export const cliente = datos
// Dueño principal y dueños extra (correosAdmin). Todos ven y editan todo.
export const correosAdmin = [
  datos.correoAdmin,
  ...((datos as { correosAdmin?: string[] }).correosAdmin ?? []),
].map((c) => String(c).trim().toLowerCase()).filter((c, i, lista) => c && lista.indexOf(c) === i)
export const correoAdmin = correosAdmin[0] ?? ''
export const tiene = (m: Modulo) => (datos.modulos as string[]).includes(m)

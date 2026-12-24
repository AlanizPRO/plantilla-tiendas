// Palabras de cada tienda: "reloj / vitrina", "lente / estante", "joya / mostrador"…
// Las escribe la Super App en src/cliente.json → "textos".
import { cliente } from './cliente'

const BASE = { producto: 'producto', productos: 'productos', productoFemenino: false, ubicacion: 'vitrina', ubicaciones: 'vitrinas', ubicacionFemenino: true,
  // Nombres de los campos del producto: una papelería usa "Categoría" en vez de "Estilo" y "Nombre" en vez de "Modelo".
  estilo: 'estilo', estilos: 'estilos', marca: 'marca', modelo: 'modelo',
  // Nombre del botón y la hoja de la lista de productos comunes (listasEstandar.ts).
  lista: 'Lista estándar' }
const t = { ...BASE, ...((cliente as { textos?: Partial<typeof BASE> }).textos ?? {}) }
const may = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s)

export const T = {
  ...t,
  Producto: may(t.producto),
  Productos: may(t.productos),
  Ubicacion: may(t.ubicacion),
  Ubicaciones: may(t.ubicaciones),
  Estilo: may(t.estilo),
  Estilos: may(t.estilos),
  Marca: may(t.marca),
  Modelo: may(t.modelo),
  /** "Nuevo reloj" / "Nueva joya" */
  nuevoProducto: `${t.productoFemenino ? 'Nueva' : 'Nuevo'} ${t.producto}`,
  /** "Nueva vitrina" / "Nuevo estante" */
  nuevaUbicacion: `${t.ubicacionFemenino ? 'Nueva' : 'Nuevo'} ${t.ubicacion}`,
  /** "o" / "a" para concordar con el producto */
  p: t.productoFemenino ? 'a' : 'o',
}

// Llenar un producto con el texto que devuelve una IA (Gemini, ChatGPT…) al leer la foto de la caja.
// La app no se conecta a ninguna IA: la persona copia la instrucción, la usa en Gemini y pega la respuesta aquí.
export type DatosPegados = { modelo?: string; marca?: string; estilo?: string; descripcion?: string; color?: string; material?: string; codigo?: string }
// categoriaNueva: la que dijo la IA cuando no se parece a ninguna de la tienda (se ofrece crearla).
export type Pegado = DatosPegados & { categoriaNueva?: string }

export const INSTRUCCION_IA = `Mira la foto de este producto (su caja o etiqueta) y responde SOLO con estas líneas, en español, sin nada más:
Nombre: (nombre corto del producto, como lo diría una vendedora)
Marca: (la marca, o déjalo vacío)
Categoría: (una sola palabra o dos, por ejemplo Aretes, Cosméticos, Cuadernos)
Descripción: (una o dos frases sencillas para el cliente)
Características: (lo importante separado por comas: tamaño, contenido, cantidad, para qué sirve)
Color: (si se ve)
Material: (si se sabe)
Código de barras: (solo los números, si se ven)`

const normal = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
// Etiquetas que se aceptan para cada campo (sin tildes, en minúscula).
const CAMPOS: [keyof DatosPegados | 'caracteristicas', string[]][] = [
  ['modelo', ['nombre', 'producto', 'nombre del producto', 'modelo']],
  ['marca', ['marca', 'fabricante']],
  ['estilo', ['categoria', 'tipo']],
  ['descripcion', ['descripcion']],
  ['caracteristicas', ['caracteristicas', 'detalles', 'especificaciones']],
  ['color', ['color', 'colores']],
  ['material', ['material', 'materiales']],
  ['codigo', ['codigo de barras', 'codigo', 'ean', 'upc']],
]
const VACIO = /^(\(.*\)|-|—|n\/a|no (se ve|visible|aplica|disponible)|ninguno|ninguna|desconocid[oa]|no especificad[oa])\.?$/i

export function leerDatosPegados(texto: string, estilos: string[]): Pegado {
  const r: Record<string, string> = {}
  let actual = ''
  for (const crudo of texto.split(/\r?\n/)) {
    // Quita viñetas y negritas de Markdown: "* **Nombre:** Labial" → "Nombre: Labial"
    const linea = crudo.replace(/^[\s>*•\-–]+/, '').replace(/\*\*|__/g, '').trim()
    if (!linea) continue
    const m = /^([^:]{2,30}):\s*(.*)$/.exec(linea)
    const campo = m && CAMPOS.find(([, ks]) => ks.includes(normal(m[1])))?.[0]
    if (campo) { actual = campo; r[campo] = m![2].trim(); continue }
    if (actual) r[actual] = `${r[actual] ? `${r[actual]}\n` : ''}${linea}`
  }
  // Sin etiquetas: la primera línea es el nombre y el resto la descripción.
  if (!Object.keys(r).length) {
    const [primera = '', ...resto] = texto.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
    return { modelo: primera.slice(0, 80), descripcion: resto.join('\n') }
  }
  const limpio = (k: string) => { const v = (r[k] ?? '').trim(); return v && !VACIO.test(v) ? v : '' }
  const desc = [limpio('descripcion'), limpio('caracteristicas') && `Características: ${limpio('caracteristicas')}`].filter(Boolean).join('\n')
  const cat = limpio('estilo')
  const estilo = cat ? estilos.find((e) => normal(e) === normal(cat)) ?? estilos.find((e) => normal(cat).includes(normal(e)) || normal(e).includes(normal(cat)))
    ?? estilos.find((e) => normal(cat).split(/\s+/).some((w) => w.length > 3 && normal(e).startsWith(w.slice(0, 5)))) ?? '' : ''
  return {
    modelo: limpio('modelo').slice(0, 80), marca: limpio('marca').slice(0, 60), estilo, descripcion: desc,
    color: limpio('color').slice(0, 40), material: limpio('material').slice(0, 40), codigo: limpio('codigo').replace(/[^0-9A-Za-z-]/g, ''),
    ...(cat && !estilo ? { categoriaNueva: cat.slice(0, 40) } : {}),
  }
}

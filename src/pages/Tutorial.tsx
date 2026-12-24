import { useState } from 'react'
import { cliente, tiene } from '../cliente'
import { T } from '../textos'

// Tutorial para el dueño y los colaboradores: una lección por pantalla, con pasos cortos y un botón para ir ahí.
// Las lecciones cambian según los módulos de la tienda (por ejemplo, con "existencias" se explica la Caja).
type Leccion = { titulo: string; vista: string; boton: string; pasos: string[] }

function lecciones(admin: boolean): Leccion[] {
  const l: Leccion[] = []
  const existencias = tiene('existencias')
  l.push({ titulo: 'Inicio', vista: 'inicio', boton: 'Ir a Inicio', pasos: existencias ? [
    `Arriba ves cuántos ${T.productos} hay, cuántas unidades en total y cuántos hay que reponer.`,
    '"Se están acabando" es la lista para pedir al proveedor. Lo que dice "Agotado" ya no tiene unidades.',
    'El botón "Abrir la caja" te lleva directo a vender.',
  ] : [
    `Arriba ves cuántos ${T.productos} hay en ${T.ubicaciones}, en bodega y cuántos se vendieron este mes.`,
    'Si un cliente ya eligió desde su enlace, aparece en "Clientes que ya eligieron".',
  ] })
  l.push({ titulo: T.Productos, vista: 'inventario', boton: `Ir a ${T.Productos}`, pasos: existencias ? [
    ...(((cliente as { listas?: string[] }).listas ?? []).length ? [`Para empezar rápido toca el botón "${T.lista}": busca y marca lo que vendes y escribe precio y cantidad.`] : []),
    `Toca "+ Nuevo" para agregar un ${T.producto}: ${T.modelo}, precio, cantidad que hay y ${T.estilo}.`,
    'Si tiene código de barras, toca el botón de la cámara junto a "Código de barras" y apunta al código.',
    'En "Avisar cuando queden" pones desde cuántas unidades la app te avisa (por ejemplo 3).',
    `Cuando llega mercadería, abre el ${T.producto} y escribe cuántas llegaron en "Llegaron", luego "Sumar".`,
    ...(admin ? ['El costo solo lo ves tú. Sirve para calcular la ganancia del mes.'] : []),
  ] : [
    `Toca "+ Nuevo" para agregar un ${T.producto} con sus fotos y su precio.`,
    `Abre un ${T.producto} para moverlo, apartarlo o marcarlo vendido.`,
  ] })
  if (existencias) l.push({ titulo: 'Caja', vista: 'vender', boton: 'Ir a la Caja', pasos: [
    `Escribe el nombre del ${T.producto} o toca la cámara para escanear su código. Tócalo para agregarlo a la venta.`,
    `Si escaneas un código que la app no conoce, te pregunta de qué ${T.producto} es. Lo eliges y queda guardado para la próxima.`,
    'Con + y − cambias la cantidad. Si el cliente pide descuento, escríbelo.',
    'Elige cómo pagó: Efectivo, Transferencia o Tarjeta. En efectivo, escribe con cuánto pagó y la app te dice el vuelto.',
    ...(tiene('fotocopias') ? ['Para fotocopias toca "Fotocopias": elige copia o impresión, tamaño, blanco y negro o color, una o doble cara, y cuántas páginas y copias. La app saca el precio. Toca "Agregar a la venta".'] : []),
    'Toca "Cobrar". La app guarda la venta y resta las unidades sola.',
    'Si el cliente quiere su recibo, toca "Enviar recibo por WhatsApp".',
    ...(admin ? ['Abajo están las ventas de hoy. Si una venta se hizo mal, toca "Anular" y las unidades vuelven.'] : []),
  ] })
  if (tiene('selecciones')) l.push({ titulo: 'Enlace para que el cliente elija', vista: 'ventas', boton: 'Ir a Ventas', pasos: [
    `En Inicio toca "Nueva selección" (o en Ventas, "+ Nueva"). Marca los ${T.productos} que le quieres mostrar y toca "Seguir".`,
    'Escribe el nombre del cliente y su WhatsApp, y toca "Crear enlace".',
    'Toca "Enviar por WhatsApp". El cliente abre el enlace sin crear cuenta, ve fotos y precios y toca "Me gusta" en lo que prefiere.',
    'Cuando responde, en Ventas sale "Ya eligió". De ahí tocas "Hacer proforma" o lo cobras en la Caja.',
  ] })
  if (tiene('proformas') || tiene('selecciones')) l.push({ titulo: 'Clientes', vista: 'clientes', boton: 'Ir a Clientes', pasos: [
    'En Más → Clientes guardas a tus clientes con su WhatsApp.',
    'Toca "+ Nuevo" o, en Android, "Traer de mis contactos" para traer varios de una vez (son los mismos contactos de WhatsApp).',
    'Al hacer una proforma, empieza a escribir el nombre y elige al cliente. Su WhatsApp se llena solo.',
  ] })
  if (tiene('puntos')) l.push({ titulo: 'Tarjeta de estrellas', vista: 'clientes', boton: 'Ir a Clientes', pasos: [
    'En Clientes, abre a un cliente y mándale su tarjeta por WhatsApp. Ahí ve sus estrellas y un código QR.',
    'En la Caja, antes de cobrar, toca "Cliente con tarjeta" o escanea su QR. Cada compra le suma 1 estrella.',
    'Al llegar a la meta gana su regalía. Entrégala y toca "Entregar regalía" en Clientes.',
  ] })
  if (tiene('proformas')) l.push({ titulo: 'Proformas', vista: 'ventas', boton: 'Ir a Ventas', pasos: [
    'Una proforma es una cotización con el logo de la tienda que se manda por WhatsApp.',
    'Toca "+ Nueva", agrega lo que pidió el cliente y envíale el enlace.',
  ] })
  l.push({ titulo: 'Resumen del mes', vista: 'resumen', boton: 'Ver el resumen', pasos: [
    'En Más → Resumen del mes ves cuánto se vendió, en efectivo, transferencia y tarjeta.',
    'También ves lo más vendido del mes.',
    ...(admin ? ['Como dueña o dueño ves el costo de lo vendido y la ganancia.'] : []),
  ] })
  l.push({ titulo: 'Más', vista: 'mas', boton: 'Ir a Más', pasos: [
    'En Más están Colaboradores, Caja chica, Gastos y Ajustes.',
    ...(admin && tiene('fotocopias') ? ['En Ajustes → Precios de fotocopias pones cuánto cobras por cara, el enmicado por tamaño y el engargolado por cantidad de hojas.'] : []),
    `En Ajustes cambias el teléfono de la tienda, las ${T.estilos} y los datos que salen en la proforma.`,
  ] })
  l.push({ titulo: 'Preguntas y ayuda', vista: 'ayuda', boton: 'Abrir la ayuda', pasos: [
    'Si tienes una duda, toca Más → "Preguntas y ayuda".',
    'Escribe tu pregunta con tus palabras, por ejemplo "cómo entrego la regalía" o "precio enmicado". Salen primero las respuestas que más se parecen.',
    'Cada respuesta trae los pasos y un botón que te lleva directo a esa parte de la app.',
  ] })
  return l
}

export default function Tutorial({ admin, onIr }: { admin: boolean; onIr: (vista: string) => void }) {
  const lista = lecciones(admin)
  const [i, setI] = useState(0)
  const l = lista[i]
  const ultimo = i === lista.length - 1
  const ir = (n: number) => { setI(n); scrollTo(0, 0) }

  return (
    <section className="pantalla">
      <h1>Cómo usar la app</h1>
      <p className="suave">Una lección por pantalla. Avanza con los botones y toca el botón de color para ir a esa parte de la app.</p>
      <div role="progressbar" aria-label="Avance del tutorial" aria-valuemin={0} aria-valuemax={lista.length} aria-valuenow={i + 1}
        style={{ height: 10, borderRadius: 99, background: 'var(--linea)', overflow: 'hidden', margin: '12px 0 6px' }}>
        <div style={{ width: `${((i + 1) / lista.length) * 100}%`, height: '100%', background: 'var(--principal)' }} />
      </div>
      <p className="suave chico" style={{ margin: '0 0 14px' }}>Lección {i + 1} de {lista.length}</p>
      <div className="panel">
        <h2 style={{ margin: '0 0 10px' }}>{i + 1}. {l.titulo}</h2>
        <ul style={{ margin: '0 0 14px 20px', padding: 0, lineHeight: 1.5 }}>
          {l.pasos.map((p) => <li key={p} style={{ margin: '6px 0' }}>{p}</li>)}
        </ul>
        <button className="btn btn-principal" style={{ width: '100%' }} onClick={() => onIr(l.vista)}>{l.boton}</button>
      </div>
      <div className="fila" style={{ justifyContent: 'space-between', marginTop: 14 }}>
        <button className="btn btn-borde" disabled={i === 0} onClick={() => ir(i - 1)}>← Anterior</button>
        {ultimo
          ? <button className="btn btn-principal" onClick={() => ir(0)}>Empezar de nuevo</button>
          : <button className="btn btn-principal" onClick={() => ir(i + 1)}>Siguiente →</button>}
      </div>
    </section>
  )
}

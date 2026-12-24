import { useState } from 'react'
import { cliente, tiene } from '../cliente'
import { T } from '../textos'

// Preguntas y ayuda: buscador y tarjetas con pasos cortos y un botón para ir a la pantalla de la que habla.
type Pregunta = { tema: string; pregunta: string; pasos: string[]; ejemplo?: string; vista: string; boton: string; palabras: string; soloDueno?: boolean }

function preguntas(): Pregunta[] {
  const ex = tiene('existencias')
  const lista: Pregunta[] = [
    { tema: T.Productos, pregunta: `¿Cómo agrego un ${T.producto}?`, palabras: 'nuevo agregar crear producto foto precio',
      pasos: [`Toca ${T.Productos} y luego "+ Nuevo".`, `Escribe ${T.marca}, ${T.modelo} y precio.`, ...(ex ? ['Escribe cuántas unidades hay.'] : []), 'Toma una foto si quieres.', 'Toca Guardar.'],
      vista: 'inventario', boton: `Ir a ${T.Productos}` },
    { tema: T.Productos, pregunta: `¿Cómo cambio el precio de un ${T.producto}?`, palabras: 'precio cambiar editar subir bajar', soloDueno: true,
      pasos: [`Toca ${T.Productos} y abre el ${T.producto}.`, 'Toca Editar.', 'Cambia el precio y toca Guardar.'], vista: 'inventario', boton: `Ir a ${T.Productos}` },
  ]
  if (((cliente as { listas?: string[] }).listas ?? []).length) lista.unshift(
    { tema: T.Productos, pregunta: `¿Cómo agrego muchos ${T.productos} rápido?`, palabras: 'lista estándar varios muchos rápido librería cuadernos lápices',
      pasos: [`Toca ${T.Productos} y luego el botón "${T.lista}".`, 'Busca o baja por la lista y marca lo que vendes.', `Escribe el precio${ex ? ' y la cantidad' : ''} de cada uno.`, 'Toca "Agregar".'],
      ejemplo: 'Marca "Cuaderno 100 hojas rayado", precio 45, cantidad 30.', vista: 'inventario', boton: `Ir a ${T.Productos}` })
  if (tiene('proformas') || tiene('selecciones')) lista.push(
    { tema: 'Vender', pregunta: '¿Cómo guardo a mis clientes?', palabras: 'clientes guardar registrar contactos whatsapp agenda teléfono importar',
      pasos: ['Toca Más → Clientes.', 'Toca "+ Nuevo" y escribe nombre y WhatsApp, o toca "Traer de mis contactos" y marca varios (en Android).', 'Al hacer una proforma, escribe el nombre y elige al cliente: su WhatsApp se llena solo.', 'Desde un cliente también puedes tocar "Hacer proforma".'],
      ejemplo: 'Traes a 20 clientas de tus contactos de una vez y luego solo escribes "Mar" para elegir a María.', vista: 'clientes', boton: 'Ir a Clientes' })
  if (tiene('puntos')) lista.push(
    { tema: 'Vender', pregunta: '¿Cómo funciona la tarjeta de estrellas?', palabras: 'tarjeta estrellas puntos fidelidad qr regalía premio cliente',
      pasos: ['En Más → Clientes, abre al cliente y toca "Mandarle su tarjeta por WhatsApp". Le llega un enlace con sus estrellas y un código QR.', 'Al cobrar en la Caja, toca "Cliente con tarjeta" y elígelo, o escanea el QR de su tarjeta con la cámara.', 'Al cobrar se le suma 1 estrella. Su tarjeta se actualiza sola.', 'Al llegar a la meta, la Caja avisa. Entrega la regalía y toca "Entregar regalía" en Clientes (solo dueños).', 'La meta, la regalía y la compra mínima (por ejemplo, solo compras de C$100 o más) se cambian en Ajustes.'],
      ejemplo: 'María compra aretes: escaneas su QR, cobras, y su tarjeta pasa de 3 a 4 estrellas.', vista: 'clientes', boton: 'Ir a Clientes' })
  if (tiene('selecciones')) lista.push(
    { tema: 'Vender', pregunta: '¿Cómo le mando al cliente un enlace para que elija?', palabras: 'enlace link cliente elegir selección mostrar opciones fotos whatsapp',
      pasos: ['En Inicio toca "Nueva selección".', `Marca los ${T.productos} que le quieres mostrar y toca "Seguir".`, 'Escribe su nombre y WhatsApp y toca "Crear enlace".', 'Toca "Enviar por WhatsApp".', 'Cuando el cliente elija, en Ventas sale "Ya eligió".'],
      ejemplo: 'Una clienta busca aretes para regalo: le mandas 4 opciones y ella marca la que le gusta.', vista: 'ventas', boton: 'Ir a Ventas' })
  if (tiene('fotocopias')) lista.unshift(
    { tema: 'Vender', pregunta: '¿Cómo cobro fotocopias?', palabras: 'fotocopia copias impresión imprimir escaneo enmicado engargolado color carta oficio doble cara',
      pasos: ['Toca Caja y luego "Fotocopias".', 'Elige Fotocopia o Impresión, el tamaño, blanco y negro o color, y una o doble cara.', 'Escribe cuántas páginas trae el original y cuántas copias de cada una.', 'Revisa el total y toca "Agregar a la venta".', 'Si lleva algo más de la tienda, agrégalo también y toca "Cobrar".'],
      ejemplo: 'Un documento de 10 páginas, 3 copias a doble cara en B/N carta: son 30 caras y 15 hojas.', vista: 'vender', boton: 'Ir a la Caja' },
    { tema: 'Vender', pregunta: '¿Cómo cambio el precio de las copias?', palabras: 'precio fotocopia copia cambiar cobrar especial descuento', soloDueno: true,
      pasos: ['Toca Más → Ajustes.', 'Baja a "Precios de fotocopias" y cambia los precios por cara.', 'Toca Guardar.', 'Para un solo cliente, escribe otro precio en la ventana de Fotocopias antes de agregar.'], vista: 'ajustes', boton: 'Ir a Ajustes' })
  if (ex) lista.push(
    { tema: 'Vender', pregunta: '¿Cómo hago una venta?', palabras: 'vender cobrar caja venta cliente',
      pasos: ['Toca Caja.', `Busca el ${T.producto} por nombre o escanea su código con la cámara.`, 'Tócalo para agregarlo. Con + y − cambias la cantidad.', 'Elige Efectivo, Transferencia o Tarjeta.', 'Toca "Cobrar".'],
      ejemplo: 'Una clienta lleva 2 aretes de C$ 80: busca "aretes", tócalos dos veces y cobra C$ 160.', vista: 'vender', boton: 'Ir a la Caja' },
    { tema: 'Vender', pregunta: '¿Cómo sé cuánto vuelto dar?', palabras: 'vuelto cambio efectivo billete pagó con',
      pasos: ['En la Caja, deja elegido Efectivo.', 'En "Te pagó con" escribe el billete que te dio.', 'La app muestra el vuelto debajo.'],
      ejemplo: 'Total C$ 160 y te paga con C$ 200: el vuelto es C$ 40.', vista: 'vender', boton: 'Ir a la Caja' },
    { tema: 'Vender', pregunta: '¿Cómo mando el recibo por WhatsApp?', palabras: 'recibo factura comprobante whatsapp enviar',
      pasos: ['Después de tocar "Cobrar" aparece "Venta guardada".', 'Toca "Enviar recibo por WhatsApp".', 'Elige el contacto del cliente y envía.'], vista: 'vender', boton: 'Ir a la Caja' },
    { tema: 'Vender', pregunta: '¿Me equivoqué en una venta, cómo la anulo?', palabras: 'anular error equivoqué borrar venta devolver', soloDueno: true,
      pasos: ['Toca Caja y baja a "Ventas de hoy".', 'Toca "Anular" en la venta.', 'Confirma. Las unidades vuelven al inventario.'], vista: 'vender', boton: 'Ir a la Caja' },
    { tema: 'Vender', pregunta: '¿Puedo usar un lector de código de barras?', palabras: 'lector pistola escáner código barras bluetooth usb',
      pasos: ['Sí. Un lector USB o Bluetooth funciona como un teclado.', 'Toca el buscador de la Caja y dispara el lector.', 'Si el código está guardado en el producto, se agrega solo a la venta.'], vista: 'vender', boton: 'Ir a la Caja' },
    { tema: 'Vender', pregunta: '¿Cómo guardo el código de barras de un producto?', palabras: 'código barras escanear cámara guardar nuevo no reconoce foto',
      pasos: ['En la Caja toca la cámara y apunta al código.', `Si la app no lo conoce, pregunta "¿De qué ${T.producto} es este código?".`, `Escribe el nombre y toca el ${T.producto}. Queda guardado y se agrega a la venta.`, 'La próxima vez se agrega solo.'],
      ejemplo: 'Escaneas un cuaderno nuevo: eliges "Cuaderno 100 hojas rayado" y listo.', vista: 'vender', boton: 'Ir a la Caja' },
    { tema: 'Inventario', pregunta: '¿Cómo sumo la mercadería que llegó?', palabras: 'llegó mercadería proveedor sumar unidades reponer compra',
      pasos: [`Toca ${T.Productos} y abre el ${T.producto}.`, 'En "Llegaron" escribe cuántas unidades llegaron.', 'Toca "Sumar".'],
      ejemplo: 'Te llegaron 12 cuadernos: escribe 12 y toca Sumar.', vista: 'inventario', boton: `Ir a ${T.Productos}` },
    { tema: 'Inventario', pregunta: '¿Cómo veo lo que se está acabando?', palabras: 'acabando agotado poco reponer pedir mínimo',
      pasos: ['En Inicio está la lista "Se están acabando".', `En ${T.Productos} toca la pestaña "Se están acabando" o "Agotados".`, `Para cambiar desde cuántas avisa, edita el ${T.producto} y cambia "Avisar cuando queden".`], vista: 'inicio', boton: 'Ir a Inicio' },
    { tema: 'Inventario', pregunta: '¿Conté y no cuadra, cómo corrijo?', palabras: 'conteo contar corregir cuadrar diferencia inventario', soloDueno: true,
      pasos: [`Abre el ${T.producto}.`, 'En "Contaste y hay" escribe lo que contaste.', 'Toca "Corregir".'], vista: 'inventario', boton: `Ir a ${T.Productos}` },
    { tema: 'Dinero', pregunta: '¿Cuánto gané este mes?', palabras: 'ganancia ganar costo utilidad mes resumen', soloDueno: true,
      pasos: ['Toca Más → Resumen del mes.', 'Mira "Ganancia" en Ventas de la caja.', `Para que salga exacta, cada ${T.producto} necesita su costo (Editar → Costo).`], vista: 'resumen', boton: 'Ver el resumen' },
  )
  lista.push(
    { tema: 'Dinero', pregunta: '¿Dónde veo lo que se vendió?', palabras: 'ventas vendido hoy mes total reporte',
      pasos: [...(ex ? ['Las ventas de hoy están abajo en la Caja.'] : []), 'Las del mes están en Más → Resumen del mes.'], vista: 'resumen', boton: 'Ver el resumen' },
    { tema: 'Dinero', pregunta: '¿Cómo anoto un gasto?', palabras: 'gasto renta luz agua salario pago', soloDueno: true,
      pasos: ['Toca Más → Gastos y ganancia.', 'Escribe el gasto y el monto.', 'Toca Guardar.'], vista: 'gastos', boton: 'Ir a Gastos' },
    { tema: 'Mi cuenta', pregunta: '¿Cómo invito a alguien a usar la app?', palabras: 'invitar colaborador empleado vendedora ayudante', soloDueno: true,
      pasos: ['Toca Más → Colaboradores.', 'Crea una invitación y mándala por WhatsApp.', 'La persona abre el enlace y entra con su Gmail.'], vista: 'equipo', boton: 'Ir a Colaboradores' },
    { tema: 'Mi cuenta', pregunta: '¿Cómo instalo la app en el teléfono?', palabras: 'instalar icono pantalla inicio celular',
      pasos: ['Android: en Chrome toca los tres puntos y luego "Instalar app" o "Agregar a la pantalla principal".', 'iPhone: en Safari toca Compartir y luego "Agregar a inicio".'], vista: 'inicio', boton: 'Ir a Inicio' },
    { tema: 'Mi cuenta', pregunta: '¿Necesito internet?', palabras: 'internet señal sin conexión offline datos',
      pasos: ['La app guarda una copia en el teléfono y abre aunque haya mala señal.', 'Lo que hagas sin señal se guarda cuando vuelva el internet.'], vista: 'inicio', boton: 'Ir a Inicio' },
  )
  return lista
}

const normal = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export default function Ayuda({ admin, onIr }: { admin: boolean; onIr: (vista: string) => void }) {
  const todas = preguntas().filter((p) => admin || !p.soloDueno)
  const temas = [...new Set(todas.map((p) => p.tema))]
  const [buscar, setBuscar] = useState('')
  const [tema, setTema] = useState('')
  const [abierta, setAbierta] = useState<string | null>(null)
  const b = normal(buscar.trim())
  const lista = todas.filter((p) => (!tema || p.tema === tema) && (!b || normal(`${p.pregunta} ${p.palabras} ${p.pasos.join(' ')}`).includes(b)))

  return (
    <section className="pantalla">
      <h1>Preguntas y ayuda</h1>
      <p className="suave">Busca lo que quieres hacer. Cada respuesta tiene pasos cortos y un botón para ir ahí.</p>
      <label className="campo" htmlFor="ayuda-buscar"><span hidden>Buscar</span>
        <input id="ayuda-buscar" value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Ej. vuelto, anular, ganancia" />
      </label>
      <div className="chips" style={{ margin: '10px 0' }}>
        <button className={`btn btn-chico ${!tema ? 'btn-principal' : 'btn-borde'}`} onClick={() => setTema('')}>Todo</button>
        {temas.map((t) => <button key={t} className={`btn btn-chico ${tema === t ? 'btn-principal' : 'btn-borde'}`} onClick={() => setTema(t)}>{t}</button>)}
      </div>
      {lista.length === 0 && <div className="panel vacio">No encontré nada con "{buscar}". Prueba con otra palabra o mira "Cómo usar la app".</div>}
      <div className="lista">
        {lista.map((p) => (
          <div key={p.pregunta} className="panel">
            <button className="fila" style={{ width: '100%', justifyContent: 'space-between', background: 'none', border: 0, padding: 0, color: 'inherit', textAlign: 'left', font: 'inherit' }}
              aria-expanded={abierta === p.pregunta} onClick={() => setAbierta(abierta === p.pregunta ? null : p.pregunta)}>
              <b>{p.pregunta}</b><span aria-hidden="true">{abierta === p.pregunta ? '−' : '+'}</span>
            </button>
            {abierta === p.pregunta && (
              <>
                <ol style={{ margin: '10px 0 10px 20px', padding: 0, lineHeight: 1.5 }}>{p.pasos.map((x) => <li key={x}>{x}</li>)}</ol>
                {p.ejemplo && <p className="suave chico"><b>Ejemplo:</b> {p.ejemplo}</p>}
                <button className="btn btn-principal" onClick={() => onIr(p.vista)}>{p.boton}</button>
              </>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}

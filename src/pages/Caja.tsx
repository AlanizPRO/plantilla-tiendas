import { doc, increment, query, serverTimestamp, updateDoc, where, writeBatch } from 'firebase/firestore'
import { Fragment, useMemo, useRef, useState } from 'react'
import { Vacio } from '../componentes'
import {
  agotado, col, diaDe, dinero, enlaceWhatsApp, mensajeError, METODOS, nombreProducto, quedan, totalItems, useLista,
  type ItemVenta, type MetodoPago, type Producto, type VentaCaja,
} from '../datos'
import { tiene } from '../cliente'
import { BotonEscanear } from '../escaner'
import { esServicio } from '../fotocopias'
import Fotocopias from './Fotocopias'
import { ElegirCliente, useClientes, type Cliente } from './Clientes'
import { codigoDeTarjeta, puntosDe, sumarEstrellas } from '../puntos'
import { db } from '../firebase'
import { ICONOS } from '../iconos'
import { T } from '../textos'
import type { Contexto } from './Tienda'

const normal = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
const hora = (v: VentaCaja) => v.fecha?.toDate().toLocaleTimeString('es-NI', { hour: 'numeric', minute: '2-digit' }) ?? ''

// Caja: venta rápida de varios productos con cantidades. Resta las unidades y guarda la venta del día.
export default function Caja({ ctx }: { ctx: Contexto }) {
  const [buscar, setBuscar] = useState('')
  const [carrito, setCarrito] = useState<ItemVenta[]>([])
  const [metodo, setMetodo] = useState<MetodoPago>('efectivo')
  const [recibido, setRecibido] = useState('')
  const [descuento, setDescuento] = useState('')
  const [error, setError] = useState('')
  const [listo, setListo] = useState<VentaCaja | null>(null)
  const [cobrando, setCobrando] = useState(false)
  const [copias, setCopias] = useState(false)
  // Código escaneado que ninguna pieza tiene: se pregunta de qué producto es y se guarda.
  const [codigoNuevo, setCodigoNuevo] = useState('')
  const [buscarDueno, setBuscarDueno] = useState('')
  // Tarjeta de estrellas: cliente de esta venta (se elige o se escanea su QR) y lo que se le sumó.
  const clientes = useClientes()
  const [clienteVenta, setClienteVenta] = useState<Cliente | null>(null)
  const [eligiendo, setEligiendo] = useState(false)
  const [estrella, setEstrella] = useState<{ nombre: string; n: number } | null>(null)
  const puntos = puntosDe(ctx.ajustes)
  const campo = useRef<HTMLInputElement>(null)
  const moneda = ctx.ajustes.moneda
  const hoy = diaDe(new Date())
  // Se ordenan aquí (y no en Firestore) para no necesitar un índice compuesto.
  const ventasHoy = (useLista<VentaCaja>(query(col('ventasCaja'), where('dia', '==', hoy)), [hoy]) ?? [])
    .sort((a, b) => (b.fecha?.toMillis() ?? Date.now()) - (a.fecha?.toMillis() ?? Date.now()))

  const vendibles = ctx.productos.filter((p) => p.estado !== 'vendido' && p.estado !== 'apartado')
  const resultados = useMemo(() => {
    const b = normal(buscar)
    if (!b) return []
    return vendibles
      .filter((p) => normal(`${p.marca} ${p.modelo} ${p.codigo ?? ''} ${p.estilo ?? ''} ${p.color ?? ''}`).includes(b))
      .sort((a, c) => Number(agotado(a)) - Number(agotado(c)) || nombreProducto(a).localeCompare(nombreProducto(c)))
      .slice(0, 8)
  }, [buscar, vendibles])

  const enCarrito = (id: string) => carrito.find((i) => i.productoId === id)?.cantidad ?? 0
  function agregar(p: Producto) {
    setError(''); setListo(null)
    if (enCarrito(p.id) >= quedan(p)) { setError(`Solo hay ${quedan(p)} de ${nombreProducto(p)}. Si llegaron más, súmalas en ${T.Productos}.`); return }
    setCarrito((c) => c.some((i) => i.productoId === p.id)
      ? c.map((i) => (i.productoId === p.id ? { ...i, cantidad: i.cantidad + 1 } : i))
      : [...c, { productoId: p.id, nombre: nombreProducto(p), precio: Number(p.precio) || 0, cantidad: 1 }])
    setBuscar('')
    campo.current?.focus()
  }
  // Fotocopias y otros servicios: si ya está la misma línea (mismo tipo y precio), se suman.
  function agregarServicio(item: ItemVenta) {
    setError(''); setListo(null); setCopias(false)
    setCarrito((c) => c.some((i) => i.productoId === item.productoId)
      ? c.map((i) => (i.productoId === item.productoId ? { ...i, cantidad: i.cantidad + item.cantidad } : i))
      : [...c, item])
  }
  function cambiar(id: string, paso: number) {
    const p = ctx.productos.find((x) => x.id === id)
    setError('')
    setCarrito((c) => c.flatMap((i) => {
      if (i.productoId !== id) return [i]
      const n = i.cantidad + paso
      if (p && n > quedan(p)) { setError(`Solo hay ${quedan(p)} de ${i.nombre}.`); return [i] }
      return n <= 0 ? [] : [{ ...i, cantidad: n }]
    }))
  }
  // Con un lector de mano o la cámara: si el código es exacto, se agrega directo.
  function porCodigo(codigo: string) {
    const c = codigo.trim()
    if (!c) return false
    const tarjeta = tiene('puntos') ? codigoDeTarjeta(c) : ''
    if (tarjeta) {
      const cl = clientes.find((x) => x.tarjeta === tarjeta)
      if (cl) { setClienteVenta(cl); setBuscar(''); setError('') } else setError('Esa tarjeta no es de un cliente de esta tienda.')
      return true
    }
    const p = vendibles.find((x) => (x.codigo ?? '').trim() === c)
    if (p) { agregar(p); return true }
    setBuscar(''); setError(''); setBuscarDueno(''); setCodigoNuevo(c)
    return false
  }

  // Productos sin código para elegir a cuál pertenece el código nuevo (primero los que coinciden con lo que escribe).
  const sinCodigo = useMemo(() => {
    const b = normal(buscarDueno)
    return vendibles.filter((p) => !(p.codigo ?? '').trim())
      .filter((p) => !b || normal(`${p.marca} ${p.modelo} ${p.estilo ?? ''} ${p.color ?? ''}`).includes(b))
      .sort((a, c) => nombreProducto(a).localeCompare(nombreProducto(c)))
      .slice(0, 8)
  }, [buscarDueno, vendibles])
  async function guardarCodigo(p: Producto) {
    const c = codigoNuevo
    try {
      await updateDoc(doc(db, 'productos', p.id), { codigo: c, actualizado: serverTimestamp() })
      setCodigoNuevo('')
      agregar({ ...p, codigo: c })
    } catch (e) { setError(mensajeError(e)) }
  }

  const subtotal = totalItems(carrito)
  const desc = Math.min(subtotal, Math.max(0, Number(descuento) || 0))
  const total = subtotal - desc
  const pago = Number(recibido) || 0
  const vuelto = metodo === 'efectivo' && pago > 0 ? pago - total : null

  async function cobrar() {
    if (!carrito.length) return
    if (vuelto !== null && vuelto < 0) { setError(`Faltan ${dinero(-vuelto, moneda)} para completar el pago.`); return }
    setCobrando(true); setError('')
    try {
      const lote = writeBatch(db)
      const ref = doc(col('ventasCaja'))
      const venta = {
        items: carrito, total, descuento: desc, metodo, ...(metodo === 'efectivo' && pago > 0 ? { recibido: pago } : {}),
        por: ctx.uid, porNombre: ctx.nombre, dia: hoy, fecha: serverTimestamp(),
        ...(clienteVenta ? { clienteId: clienteVenta.id, clienteNombre: clienteVenta.nombre } : {}),
      }
      lote.set(ref, venta)
      for (const i of carrito.filter((x) => !esServicio(x.productoId))) lote.update(doc(db, 'productos', i.productoId), { cantidad: increment(-i.cantidad), actualizado: serverTimestamp() })
      await lote.commit()
      setEstrella(null)
      if (clienteVenta && total < puntos.minimo) setEstrella({ nombre: clienteVenta.nombre, n: -1 })
      else if (clienteVenta) {
        const cl = clientes.find((x) => x.id === clienteVenta.id) ?? clienteVenta
        await sumarEstrellas(cl, 1).then(() => setEstrella({ nombre: cl.nombre, n: (cl.estrellas ?? 0) + 1 })).catch(() => setError(`La venta se guardó, pero no se pudo sumar la estrella a ${cl.nombre}. Súmala en Clientes.`))
      }
      setClienteVenta(null)
      setListo({ id: ref.id, ...venta, fecha: undefined })
      setCarrito([]); setRecibido(''); setDescuento(''); setMetodo('efectivo')
    } catch (e) { setError(mensajeError(e)) } finally { setCobrando(false) }
  }

  const activas = ventasHoy.filter((v) => !v.anulada)
  const totalHoy = activas.reduce((s, v) => s + (Number(v.total) || 0), 0)
  const porMetodo = (Object.keys(METODOS) as MetodoPago[]).map((m) => [m, activas.filter((v) => v.metodo === m).reduce((s, v) => s + v.total, 0)] as const).filter(([, n]) => n > 0)

  return (
    <section className="pantalla">
      <div className="top"><div><h1>Caja</h1><p className="suave">Busca o escanea, y cobra.</p></div></div>

      <div className="panel">
        <form className="fila" style={{ flexWrap: 'nowrap' }} onSubmit={(e) => { e.preventDefault(); if (!porCodigo(buscar) && resultados.length === 1) agregar(resultados[0]) }}>
          <label className="campo" style={{ flex: 1 }} htmlFor="caja-buscar"><span hidden>Buscar</span>
            <input id="caja-buscar" ref={campo} value={buscar} autoComplete="off" onChange={(e) => { setBuscar(e.target.value); setError('') }} placeholder={`Nombre o código del ${T.producto}`} />
          </label>
          <BotonEscanear onCodigo={porCodigo} />
        </form>
        {resultados.length > 0 && (
          <div className="lista">
            {resultados.map((p) => (
              <button key={p.id} className="fila-item" disabled={agotado(p)} onClick={() => agregar(p)}>
                {p.miniatura ? <img className="mini" src={p.miniatura} alt="" /> : <span className="ini">{ICONOS.paquete}</span>}
                <div><b>{nombreProducto(p)}</b><small>{agotado(p) ? 'Agotado' : `Quedan ${quedan(p) - enCarrito(p.id)}`}{p.codigo ? ` · ${p.codigo}` : ''}</small></div>
                <b>{dinero(p.precio, moneda)}</b>
              </button>
            ))}
          </div>
        )}
        {tiene('fotocopias') && <button className="btn btn-acento" onClick={() => setCopias(true)}>{ICONOS.copias} Fotocopias</button>}
        {buscar && resultados.length === 0 && !error && <p className="suave chico">No encontré nada con "{buscar}".</p>}
        {error && <p className="error">{error}</p>}
      </div>

      {codigoNuevo && (
        <div className="panel destacado">
          <h3>¿De qué {T.producto} es este código?</h3>
          <p className="chico">Código <b>{codigoNuevo}</b>. Todavía no está guardado en ningún {T.producto}. Elige cuál es y queda guardado: la próxima vez se agrega solo.</p>
          <label className="campo" htmlFor="caja-dueno"><span hidden>Buscar</span>
            <input id="caja-dueno" value={buscarDueno} autoComplete="off" autoFocus onChange={(e) => setBuscarDueno(e.target.value)} placeholder={`Escribe el nombre del ${T.producto}`} />
          </label>
          <div className="lista">
            {sinCodigo.map((p) => (
              <button key={p.id} className="fila-item" onClick={() => guardarCodigo(p)}>
                {p.miniatura ? <img className="mini" src={p.miniatura} alt="" /> : <span className="ini">{ICONOS.paquete}</span>}
                <div><b>{nombreProducto(p)}</b><small>{agotado(p) ? 'Agotado' : `Quedan ${quedan(p)}`}</small></div>
                <b>{dinero(p.precio, moneda)}</b>
              </button>
            ))}
          </div>
          {sinCodigo.length === 0 && <p className="suave chico">{buscarDueno ? `No encontré "${buscarDueno}" entre los ${T.productos} sin código.` : `Todos los ${T.productos} ya tienen código.`} Si es nuevo, agrégalo en {T.Productos} con este código.</p>}
          <button className="btn btn-borde" onClick={() => setCodigoNuevo('')}>Cancelar</button>
        </div>
      )}

      {eligiendo && <ElegirCliente ctx={ctx} clientes={clientes} onElegir={(c) => { setClienteVenta(c); setEligiendo(false) }} onCerrar={() => setEligiendo(false)} />}
      {copias && <Fotocopias ctx={ctx} onAgregar={agregarServicio} onCerrar={() => setCopias(false)} />}

      {listo && (
        <div className="panel destacado">
          <h3>Venta guardada ✓</h3>
          <p>Total: <b>{dinero(listo.total, moneda)}</b> · {METODOS[listo.metodo]}{listo.recibido ? ` · Vuelto: ${dinero(listo.recibido - listo.total, moneda)}` : ''}</p>
          {estrella && <p className={estrella.n >= puntos.meta ? 'premio-listo' : ''}>{estrella.n < 0 ? `Esta compra no suma estrella a ${estrella.nombre}: el mínimo es ${dinero(puntos.minimo, moneda)}.` : estrella.n >= puntos.meta ? `🎁 ¡${estrella.nombre} ganó su regalía! (${puntos.premio}). Entrégala desde Clientes.` : `⭐ ${estrella.nombre} lleva ${estrella.n} de ${puntos.meta} estrellas.`}</p>}
          <button className="btn btn-borde" onClick={() => window.open(enlaceWhatsApp(clientes.find((x) => x.id === listo.clienteId)?.telefono ?? '', recibo(listo, ctx)), '_blank')}>{ICONOS.whatsapp} Enviar recibo por WhatsApp</button>
        </div>
      )}

      <div className="panel">
        <h3>Venta actual</h3>
        {carrito.length === 0 && <p className="suave chico">Todavía no hay nada. Busca un {T.producto} arriba o escanea su código{tiene('fotocopias') ? ', o toca Fotocopias' : ''}.</p>}
        {carrito.map((i) => (
          <div key={i.productoId} className="caja-item">
            <div><b>{i.nombre}</b><small className="suave">{i.unidad ? `${i.cantidad} ${i.unidad}${i.cantidad === 1 ? '' : 's'} · ${dinero(i.precio, moneda)} c/u` : `${dinero(i.precio, moneda)} c/u`}</small></div>
            <div className="caja-cant">
              <button className="btn btn-borde" aria-label={`Quitar uno de ${i.nombre}`} onClick={() => cambiar(i.productoId, -1)}>−</button>
              <b>{i.cantidad}</b>
              <button className="btn btn-borde" aria-label={`Agregar uno de ${i.nombre}`} onClick={() => cambiar(i.productoId, 1)}>+</button>
            </div>
            <b style={{ minWidth: 80, textAlign: 'right' }}>{dinero(i.precio * i.cantidad, moneda)}</b>
          </div>
        ))}
        {carrito.length > 0 && (
          <>
            <div className="campos">
              <label className="campo" htmlFor="caja-desc">Descuento ({moneda})<input id="caja-desc" type="number" inputMode="decimal" min={0} value={descuento} onChange={(e) => setDescuento(e.target.value)} placeholder="0" /></label>
            </div>
            {tiene('puntos') && (clienteVenta
              ? <div className="fila" style={{ alignItems: 'center' }}><span style={{ flex: 1 }}>⭐ Cliente: <b>{clienteVenta.nombre}</b> ({total >= puntos.minimo ? 'suma 1 estrella' : `suma estrella desde ${dinero(puntos.minimo, moneda)}`})</span><button className="btn btn-borde" aria-label="Quitar cliente" onClick={() => setClienteVenta(null)}>✕</button></div>
              : <button className="btn btn-borde" onClick={() => setEligiendo(true)}>⭐ Cliente con tarjeta (sumar estrella)</button>)}
            <p className="caja-total">Total: {dinero(total, moneda)}</p>
            <div className="chips" role="radiogroup" aria-label="Forma de pago">
              {(Object.keys(METODOS) as MetodoPago[]).map((m) => (
                <button key={m} role="radio" aria-checked={metodo === m} className={`btn ${metodo === m ? 'btn-principal' : 'btn-borde'}`} onClick={() => setMetodo(m)}>{METODOS[m]}</button>
              ))}
            </div>
            {metodo === 'efectivo' && (
              <div className="campos">
                <label className="campo" htmlFor="caja-recibido">Te pagó con ({moneda})<input id="caja-recibido" type="number" inputMode="decimal" min={0} value={recibido} onChange={(e) => setRecibido(e.target.value)} placeholder="Opcional" /></label>
                {vuelto !== null && <p className={vuelto < 0 ? 'error' : ''} style={{ alignSelf: 'end' }}>{vuelto < 0 ? `Faltan ${dinero(-vuelto, moneda)}` : <>Vuelto: <b>{dinero(vuelto, moneda)}</b></>}</p>}
              </div>
            )}
            <div className="fila">
              <button className="btn btn-principal" disabled={cobrando} onClick={cobrar}>{cobrando ? 'Guardando…' : `Cobrar ${dinero(total, moneda)}`}</button>
              <button className="btn btn-borde" onClick={() => { setCarrito([]); setError('') }}>Vaciar</button>
            </div>
          </>
        )}
      </div>

      <div className="panel">
        <h3>Ventas de hoy</h3>
        <dl className="resumen-g">
          <dt>Ventas</dt><dd><b>{activas.length}</b></dd>
          <dt>Total del día</dt><dd><b>{dinero(totalHoy, moneda)}</b></dd>
          {porMetodo.map(([m, n]) => <Fragment key={m}><dt>{METODOS[m]}</dt><dd>{dinero(n, moneda)}</dd></Fragment>)}
        </dl>
        {ventasHoy.length === 0 && <Vacio>Todavía no hay ventas hoy.</Vacio>}
        {ventasHoy.map((v) => <FilaVenta key={v.id} v={v} ctx={ctx} />)}
      </div>
    </section>
  )
}

function FilaVenta({ v, ctx }: { v: VentaCaja; ctx: Contexto }) {
  const [error, setError] = useState('')
  const moneda = ctx.ajustes.moneda
  // Anular devuelve las unidades al inventario. Solo el dueño.
  async function anular() {
    if (!confirm(`¿Anular esta venta de ${dinero(v.total, moneda)}? Las unidades vuelven al inventario.`)) return
    try {
      const lote = writeBatch(db)
      lote.update(doc(db, 'ventasCaja', v.id), { anulada: true, anuladaPor: ctx.nombre || 'Dueño' })
      for (const i of v.items) {
        if (ctx.productos.some((p) => p.id === i.productoId)) lote.update(doc(db, 'productos', i.productoId), { cantidad: increment(i.cantidad), actualizado: serverTimestamp() })
      }
      await lote.commit()
    } catch (e) { setError(mensajeError(e)) }
  }
  return (
    <div className="caja-item" style={v.anulada ? { opacity: 0.55 } : undefined}>
      <div>
        <b>{v.items.map((i) => (i.unidad ? `${i.nombre} (${i.cantidad} ${i.unidad}${i.cantidad === 1 ? '' : 's'})` : `${i.cantidad} ${i.nombre}`)).join(', ')}</b>
        <small className="suave">{hora(v)} · {METODOS[v.metodo]} · {v.porNombre}{v.anulada ? ' · ANULADA' : ''}</small>
        {error && <small className="error">{error}</small>}
      </div>
      <b style={{ textDecoration: v.anulada ? 'line-through' : undefined }}>{dinero(v.total, moneda)}</b>
      {ctx.admin && !v.anulada && <button className="btn btn-borde btn-chico" onClick={anular}>Anular</button>}
    </div>
  )
}

export function recibo(v: Pick<VentaCaja, 'items' | 'total' | 'descuento' | 'metodo' | 'recibido'>, ctx: Contexto) {
  const m = ctx.ajustes.moneda
  return [
    `*${ctx.ajustes.nombreTienda}*`,
    `Recibo del ${new Date().toLocaleDateString('es-NI', { day: 'numeric', month: 'long', year: 'numeric' })}`,
    '',
    ...v.items.map((i) => (i.unidad ? `${i.nombre}: ${i.cantidad} ${i.unidad}${i.cantidad === 1 ? '' : 's'} x ${dinero(i.precio, m)} — ${dinero(i.precio * i.cantidad, m)}` : `${i.cantidad} x ${i.nombre} — ${dinero(i.precio * i.cantidad, m)}`)),
    ...(v.descuento ? [`Descuento: -${dinero(v.descuento, m)}`] : []),
    `*Total: ${dinero(v.total, m)}* (${METODOS[v.metodo]})`,
    ...(v.recibido ? [`Pagó con ${dinero(v.recibido, m)} · Vuelto ${dinero(v.recibido - v.total, m)}`] : []),
    '',
    '¡Gracias por tu compra!',
  ].join('\n')
}


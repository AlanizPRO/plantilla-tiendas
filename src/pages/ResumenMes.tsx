import { query, where } from 'firebase/firestore'
import { Fragment, useMemo, useState } from 'react'
import { tiene } from '../cliente'
import { Vacio } from '../componentes'
import { col, dinero, METODOS, todos, totalProforma, useLista, type MetodoPago, type Producto, type Proforma, type VentaCaja } from '../datos'
import { esServicio } from '../fotocopias'
import { T } from '../textos'
import type { Contexto } from './Tienda'

type Movimiento = { id: string; concepto: string; tipo: 'entrada' | 'salida'; monto: number; dia: string }
type Gasto = { id: string; monto: number; mes: string }
type Cobro = { id: string; tipo: 'servicio' | 'accesorio'; concepto: string; precio: number; cantidad: number; dia: string }

const mesDe = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
const etiquetaMes = (m: string) => { const [a, b] = m.split('-').map(Number); return new Date(a, b - 1, 1).toLocaleDateString('es-NI', { month: 'long', year: 'numeric' }) }
const fechaDe = (t: unknown): Date | null => (t as { toDate?: () => Date } | undefined)?.toDate?.() ?? null

// Resumen del mes: lo que ve el dueño y el colaborador. Lo de caja y gastos solo lo ve el dueño.
export default function ResumenMes({ ctx }: { ctx: Contexto }) {
  const productos = ctx.productos
  const proformas = useLista<Proforma>(todos('proformas')) ?? []
  const caja = useLista<Movimiento>(ctx.admin ? todos('caja') : null) ?? []
  const gastos = useLista<Gasto>(ctx.admin ? todos('gastos') : null) ?? []
  const cobros = useLista<Cobro>(todos('cobros')) ?? []
  const [mes, setMes] = useState(mesDe(new Date()))
  const moneda = ctx.ajustes.moneda
  const existencias = tiene('existencias')
  const ventasCaja = (useLista<VentaCaja>(existencias ? query(col('ventasCaja'), where('dia', '>=', `${mes}-01`), where('dia', '<=', `${mes}-31`)) : null, [mes, existencias]) ?? []).filter((v) => !v.anulada)
  const costos = useLista<{ id: string; costo: number }>(ctx.admin && existencias ? todos('costos') : null) ?? []

  const meses = useMemo(() => {
    const lista = new Set<string>([mesDe(new Date())])
    productos.forEach((p) => { const f = fechaDe(p.vendidoEn); if (f) lista.add(mesDe(f)) })
    proformas.forEach((p) => { const f = fechaDe(p.vendidaEn); if (f) lista.add(mesDe(f)) })
    // Con la caja, los últimos 12 meses (las ventas de cada mes se leen al elegirlo).
    if (existencias) for (let i = 1; i < 12; i++) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); lista.add(mesDe(d)) }
    return [...lista].sort().reverse()
  }, [productos, proformas, existencias])

  const vendidos = productos.filter((p: Producto) => p.estado === 'vendido' && fechaDe(p.vendidoEn) && mesDe(fechaDe(p.vendidoEn)!) === mes)
  const ventasProforma = proformas.filter((p) => p.estado === 'vendida' && fechaDe(p.vendidaEn) && mesDe(fechaDe(p.vendidaEn)!) === mes)
  const totalVentas = vendidos.reduce((s, p) => s + (Number(p.precio) || 0), 0)
  const cajaMes = caja.filter((m) => m.dia.startsWith(mes))
  const efectivo = cajaMes.reduce((s, m) => s + (m.tipo === 'entrada' ? 1 : -1) * (Number(m.monto) || 0), 0)
  const saldoCaja = caja.reduce((s, m) => s + (m.tipo === 'entrada' ? 1 : -1) * (Number(m.monto) || 0), 0)
  const gastosMes = gastos.filter((g) => g.mes === mes).reduce((s, g) => s + (Number(g.monto) || 0), 0)
  const cobrosMes = cobros.filter((c) => c.dia.startsWith(mes))
  const servicios = cobrosMes.filter((c) => c.tipo === 'servicio').reduce((s, c) => s + (Number(c.precio) || 0) * (Number(c.cantidad) || 1), 0)
  const accesorios = cobrosMes.filter((c) => c.tipo === 'accesorio').reduce((s, c) => s + (Number(c.precio) || 0) * (Number(c.cantidad) || 1), 0)
  const totalCaja = ventasCaja.reduce((s, v) => s + (Number(v.total) || 0), 0)
  const totalGeneral = totalVentas + servicios + accesorios + totalCaja
  // Lo más vendido y la ganancia (precio cobrado menos costo actual del producto; el descuento se resta aparte).
  const masVendidos = useMemo(() => {
    const m = new Map<string, { nombre: string; unidades: number; monto: number }>()
    for (const v of ventasCaja) for (const i of v.items.filter((x) => !esServicio(x.productoId))) {
      const x = m.get(i.productoId) ?? { nombre: i.nombre, unidades: 0, monto: 0 }
      x.unidades += i.cantidad; x.monto += i.precio * i.cantidad; m.set(i.productoId, x)
    }
    return [...m.entries()].sort((a, b) => b[1].unidades - a[1].unidades)
  }, [ventasCaja])
  const costoDe = new Map(costos.map((c) => [c.id, Number(c.costo) || 0]))
  const sinCosto = masVendidos.filter(([id]) => !costoDe.get(id)).length
  const costoVendido = ventasCaja.reduce((s, v) => s + v.items.reduce((t, i) => t + (costoDe.get(i.productoId) ?? 0) * i.cantidad, 0), 0)
  const gananciaCaja = totalCaja - costoVendido
  const servicioItems = ventasCaja.flatMap((v) => v.items.filter((i) => esServicio(i.productoId)))
  const totalCopias = servicioItems.reduce((s, i) => s + i.precio * i.cantidad, 0)
  const carasCopias = servicioItems.filter((i) => i.unidad === 'cara').reduce((s, i) => s + i.cantidad, 0)
  const porMetodo = (Object.keys(METODOS) as MetodoPago[]).map((k) => [k, ventasCaja.filter((v) => v.metodo === k).reduce((s, v) => s + v.total, 0)] as const).filter(([, n]) => n > 0)
  const cambio = Number(ctx.ajustes.tipoCambio) || 0
  const enDolares = cambio > 0 ? totalGeneral / cambio : null

  return (
    <section className="pantalla">
      <div className="top"><div><h1>Resumen del mes</h1><p className="suave">{ctx.admin ? 'Lo ve el dueño y los colaboradores.' : 'Lo que se ha vendido este mes.'}</p></div></div>
      <label className="campo" htmlFor="mes-r">Mes
        <select id="mes-r" value={mes} onChange={(e) => setMes(e.target.value)}>
          {meses.map((m) => <option key={m} value={m}>{etiquetaMes(m)}</option>)}
        </select>
      </label>

      {existencias && (
        <div className="panel">
          <h3>Ventas de la caja</h3>
          <dl className="resumen-g">
            <dt>Ventas</dt><dd><b>{ventasCaja.length}</b></dd>
            <dt>Unidades vendidas</dt><dd>{masVendidos.reduce((s, [, x]) => s + x.unidades, 0)}</dd>
            <dt>Total cobrado</dt><dd><b>{dinero(totalCaja, moneda)}</b></dd>
            {porMetodo.map(([k, n]) => <Fragment key={k}><dt>{METODOS[k]}</dt><dd>{dinero(n, moneda)}</dd></Fragment>)}
            {servicioItems.length > 0 && <><dt>Fotocopias y servicios</dt><dd>{dinero(totalCopias, moneda)}{carasCopias ? ` · ${carasCopias} caras` : ''}</dd></>}
            {ctx.admin && <><dt>Costo de lo vendido</dt><dd>{dinero(costoVendido, moneda)}</dd><dt>Ganancia</dt><dd><b>{dinero(gananciaCaja, moneda)}</b></dd></>}
          </dl>
          {ctx.admin && sinCosto > 0 && <p className="suave chico">{sinCosto} {sinCosto === 1 ? `${T.producto} vendido no tiene` : `${T.productos} vendidos no tienen`} costo: ponlo en {T.Productos} → Editar para que la ganancia salga exacta.</p>}
          {masVendidos.length > 0 && <h4>Lo más vendido</h4>}
          {masVendidos.slice(0, 10).map(([id, x]) => (
            <div key={id} className="fila" style={{ justifyContent: 'space-between' }}><span>{x.nombre} <small className="suave">· {x.unidades} {x.unidades === 1 ? 'unidad' : 'unidades'}</small></span><b>{dinero(x.monto, moneda)}</b></div>
          ))}
          {ventasCaja.length === 0 && <Vacio>No hay ventas de caja en {etiquetaMes(mes)}.</Vacio>}
        </div>
      )}

      {!existencias && <div className="panel">
        <h3>1. Ventas</h3>
        <dl className="resumen-g">
          <dt>{T.Productos} vendidos</dt><dd><b>{vendidos.length}</b> {vendidos.length === 1 ? 'unidad' : 'unidades'}</dd>
          <dt>Proformas vendidas</dt><dd><b>{ventasProforma.length}</b></dd>
          <dt>Total de los {T.productos} vendidos</dt><dd><b>{dinero(totalVentas, moneda)}</b></dd>
          <dt>Servicios cobrados</dt><dd>{dinero(servicios, moneda)}</dd>
          <dt>Accesorios vendidos</dt><dd>{dinero(accesorios, moneda)}</dd>
        </dl>
        {vendidos.length === 0 && <Vacio>No hay ventas registradas en {etiquetaMes(mes)}.</Vacio>}
        {ventasProforma.length > 0 && (
          <div className="lista">
            {ventasProforma.map((p) => (
              <div key={p.id} className="fila" style={{ justifyContent: 'space-between' }}>
                <span>{p.cliente.nombre || 'Sin nombre'} <small className="suave">· {p.numero}</small></span>
                <b>{dinero(totalProforma(p), p.moneda)}</b>
              </div>
            ))}
          </div>
        )}
      </div>}

      {ctx.admin && (
        <div className="panel">
          <h3>2. Control de efectivo</h3>
          <dl className="resumen-g">
            <dt>Movimiento de caja del mes</dt><dd><b className={efectivo < 0 ? 'error' : ''}>{dinero(efectivo, moneda)}</b></dd>
            <dt>Dinero disponible en caja</dt><dd><b className={saldoCaja < 0 ? 'error' : ''}>{dinero(saldoCaja, moneda)}</b></dd>
            <dt>Gastos del mes</dt><dd>{dinero(gastosMes, moneda)}</dd>
          </dl>
          <p className="suave chico">Solo tú ves la caja chica y los gastos.</p>
        </div>
      )}

      <div className="panel">
        <h3>{ctx.admin ? '3' : '2'}. Resumen general</h3>
        <dl className="resumen-g">
          {!existencias && <><dt>{T.Productos} vendidos</dt><dd>{vendidos.length}</dd>
          <dt>Proformas vendidas</dt><dd>{ventasProforma.length}</dd></>}
          <dt>{existencias ? 'Total vendido' : 'Total vendido (incluye servicios y accesorios)'}</dt><dd>{dinero(totalGeneral, moneda)}</dd>
          {enDolares !== null && <><dt>Equivalente en US$ (a {cambio})</dt><dd>US$ {enDolares.toLocaleString('es-NI', { maximumFractionDigits: 2 })}</dd></>}
        </dl>
        {enDolares === null && <p className="suave chico">Para ver el equivalente en dólares, el dueño pone el tipo de cambio en Ajustes.</p>}
      </div>
    </section>
  )
}

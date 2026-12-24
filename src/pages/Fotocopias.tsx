import { useState } from 'react'
import { Hoja } from '../componentes'
import { dinero, type ItemVenta } from '../datos'
import { clave, PREFIJO_SERVICIO, precioPorHojas, preciosDe, rangosOrdenados, TAMANOS, TINTAS, TIPOS, type Extra, type ModoExtra, type Tamano, type Tinta, type TipoCopia } from '../fotocopias'
import type { Contexto } from './Tienda'

// Ventana para cobrar fotocopias, impresiones y extras (escaneo, enmicado…) en la Caja.
// Se elige qué es, tamaño, color y caras; se escriben las páginas y cuántas copias de cada una, y la app saca el precio.
function Contador({ id, etiqueta, valor, poner }: { id: string; etiqueta: string; valor: number; poner: (n: number) => void }) {
  return (
    <label className="campo" htmlFor={id}>{etiqueta}
      <div className="caja-cant" style={{ justifyContent: 'flex-start' }}>
        <button type="button" className="btn btn-borde" aria-label={`Menos ${etiqueta}`} onClick={() => poner(Math.max(1, valor - 1))}>−</button>
        <input id={id} type="number" inputMode="numeric" min={1} value={valor || ''} onChange={(e) => poner(Math.max(0, Math.floor(Number(e.target.value) || 0)))} style={{ width: 80, textAlign: 'center' }} />
        <button type="button" className="btn btn-borde" aria-label={`Más ${etiqueta}`} onClick={() => poner(valor + 1)}>+</button>
      </div>
    </label>
  )
}

function Opciones<K extends string>({ nombre, opciones, valor, poner }: { nombre: string; opciones: Record<K, string>; valor: K; poner: (k: K) => void }) {
  return (
    <div className="chips" role="radiogroup" aria-label={nombre}>
      {(Object.keys(opciones) as K[]).map((k) => (
        <button key={k} type="button" role="radio" aria-checked={valor === k} className={`btn ${valor === k ? 'btn-principal' : 'btn-borde'}`} onClick={() => poner(k)}>{opciones[k]}</button>
      ))}
    </div>
  )
}

export default function Fotocopias({ ctx, onAgregar, onCerrar }: { ctx: Contexto; onAgregar: (i: ItemVenta) => void; onCerrar: () => void }) {
  const p = preciosDe(ctx.ajustes.copias)
  const moneda = ctx.ajustes.moneda
  // 'copia', 'impresion' o 'x' + número del extra (con letra para que salgan en orden).
  const [que, setQue] = useState<string>('copia')
  const [tamano, setTamano] = useState<Tamano>('carta')
  const [tinta, setTinta] = useState<Tinta>('bn')
  const [doble, setDoble] = useState(false)
  const [paginas, setPaginas] = useState(1)
  const [juegos, setJuegos] = useState(1)
  const [cantidad, setCantidad] = useState(1)
  const [otroPrecio, setOtroPrecio] = useState('')
  const [opcion, setOpcion] = useState(0)          // tamaño elegido (enmicado)
  const [hojasDoc, setHojasDoc] = useState(1)      // hojas del documento (engargolado)

  const extra = que === 'copia' || que === 'impresion' ? null : p.extras[Number(que.slice(1))]
  const tipo = que as TipoCopia
  const opcionElegida = extra?.modo === 'opciones' ? extra.opciones?.[opcion] : undefined
  const rs = extra?.modo === 'rangos' ? rangosOrdenados(extra) : []
  const pasaDelUltimo = rs.length > 0 && hojasDoc > rs[rs.length - 1].hasta
  const base = extra
    ? opcionElegida ? opcionElegida.precio : rs.length ? precioPorHojas(extra, hojasDoc) : extra.precio
    : p.precios[clave(tipo, tamano, tinta)] ?? 0
  const precio = otroPrecio !== '' ? Math.max(0, Number(otroPrecio) || 0) : base
  const caras = paginas * juegos
  const hojas = doble ? Math.ceil(paginas / 2) * juegos : caras
  const unidades = extra ? cantidad : caras
  const total = precio * unidades

  function agregar() {
    if (!unidades || !precio) return
    if (extra) {
      const detalle = opcionElegida ? ` ${opcionElegida.nombre.toLowerCase()}` : rs.length ? ` (${hojasDoc} hojas)` : ''
      onAgregar({ productoId: `${PREFIJO_SERVICIO}extra-${que}-${opcionElegida ? opcion : rs.length ? hojasDoc : ''}-${precio}`, nombre: extra.nombre + detalle, precio, cantidad, unidad: extra.unidad })
    } else {
      const nombre = `${TIPOS[tipo]} ${tinta === 'bn' ? 'B/N' : 'color'} ${TAMANOS[tamano].toLowerCase()}${doble ? ', doble cara' : ''}`
      onAgregar({ productoId: `${PREFIJO_SERVICIO}${clave(tipo, tamano, tinta)}-${doble ? 2 : 1}-${precio}`, nombre, precio, cantidad: caras, unidad: 'cara' })
    }
  }

  const opcionesQue: Record<string, string> = { copia: 'Fotocopia', impresion: 'Impresión', ...Object.fromEntries(p.extras.map((e, i) => [`x${i}`, e.nombre])) }
  return (
    <Hoja titulo="Fotocopias" onCerrar={onCerrar}>
      <Opciones nombre="Servicio" opciones={opcionesQue} valor={que} poner={(k) => { setQue(k); setOtroPrecio(''); setOpcion(0); setHojasDoc(1) }} />
      {!extra && (
        <>
          <Opciones nombre="Tamaño" opciones={TAMANOS} valor={tamano} poner={(k) => { setTamano(k); setOtroPrecio('') }} />
          <Opciones nombre="Tinta" opciones={TINTAS} valor={tinta} poner={(k) => { setTinta(k); setOtroPrecio('') }} />
          <Opciones nombre="Caras" opciones={{ una: 'Una cara', doble: 'Doble cara' }} valor={doble ? 'doble' : 'una'} poner={(k) => setDoble(k === 'doble')} />
          <div className="campos">
            <Contador id="fc-paginas" etiqueta="Páginas del original" valor={paginas} poner={setPaginas} />
            <Contador id="fc-juegos" etiqueta="Copias de cada una" valor={juegos} poner={setJuegos} />
          </div>
        </>
      )}
      {extra?.modo === 'opciones' && (extra.opciones?.length ?? 0) > 0 && (
        <Opciones nombre="Tamaño" opciones={Object.fromEntries(extra.opciones!.map((o, i) => [`o${i}`, `${o.nombre} · ${dinero(o.precio, moneda)}`]))} valor={`o${opcion}`} poner={(k) => { setOpcion(Number(k.slice(1))); setOtroPrecio('') }} />
      )}
      {rs.length > 0 && (
        <>
          <Contador id="fc-hojasdoc" etiqueta="Hojas del documento" valor={hojasDoc} poner={(n) => { setHojasDoc(n); setOtroPrecio('') }} />
          <p className="suave chico">{rs.map((r, i) => `${i ? rs[i - 1].hasta + 1 : 1} a ${r.hasta} hojas: ${dinero(r.precio, moneda)}`).join(' · ')}</p>
          {pasaDelUltimo && <p className="error">Tiene más de {rs[rs.length - 1].hasta} hojas: revisa el precio.</p>}
        </>
      )}
      {extra && <Contador id="fc-cantidad" etiqueta={`Cuántas (${extra.unidad}s)`} valor={cantidad} poner={setCantidad} />}
      <label className="campo" htmlFor="fc-precio">Precio por {extra ? extra.unidad : 'cara'} ({moneda})
        <input id="fc-precio" type="number" inputMode="decimal" min={0} value={otroPrecio} onChange={(e) => setOtroPrecio(e.target.value)} placeholder={String(base)} />
      </label>
      <div className="panel destacado" style={{ margin: 0 }}>
        {extra
          ? <p>{cantidad} {extra.unidad}{cantidad === 1 ? '' : 's'} × {dinero(precio, moneda)}</p>
          : <p>{caras} {caras === 1 ? 'cara' : 'caras'} · {hojas} {hojas === 1 ? 'hoja' : 'hojas'} de papel · {dinero(precio, moneda)} por cara</p>}
        <p className="caja-total" style={{ margin: 0 }}>Total: {dinero(total, moneda)}</p>
        {!precio && <p className="error">Falta el precio. Escríbelo arriba{ctx.admin ? ' o ponlo en Ajustes → Precios de fotocopias' : ''}.</p>}
      </div>
      <button className="btn btn-principal" disabled={!unidades || !precio} onClick={agregar}>Agregar a la venta</button>
    </Hoja>
  )
}

// Panel de Ajustes para que el dueño cambie los precios.
export function PreciosFotocopias({ valor, poner }: { valor: ReturnType<typeof preciosDe>; poner: (v: ReturnType<typeof preciosDe>) => void }) {
  const precio = (k: string, n: string) => poner({ ...valor, precios: { ...valor.precios, [k]: Math.max(0, Number(n) || 0) } })
  const extra = (i: number, cambio: Partial<Extra>) => poner({ ...valor, extras: valor.extras.map((e, j) => (j === i ? { ...e, ...cambio } : e)) })
  return (
    <div className="panel">
      <h3>Precios de fotocopias</h3>
      <p className="suave chico">Precio por cada cara. Una hoja a doble cara cuenta como 2 caras.</p>
      {(Object.keys(TIPOS) as TipoCopia[]).map((t) => (
        <div key={t}>
          <h4>{TIPOS[t]}</h4>
          <div className="campos">
            {(Object.keys(TAMANOS) as Tamano[]).flatMap((tm) => (Object.keys(TINTAS) as Tinta[]).map((ti) => {
              const k = clave(t, tm, ti)
              return <label key={k} className="campo" htmlFor={`pc-${k}`}>{TAMANOS[tm]}, {ti === 'bn' ? 'B/N' : 'color'}<input id={`pc-${k}`} type="number" inputMode="decimal" min={0} value={valor.precios[k] || ''} placeholder="0" onChange={(e) => precio(k, e.target.value)} /></label>
            }))}
          </div>
        </div>
      ))}
      <h4>Otros servicios</h4>
      <p className="suave chico">Cada servicio puede tener un solo precio, un precio por tamaño (enmicado carnet, carta…) o por cantidad de hojas (engargolado de 1 a 20 hojas, de 21 a 40…).</p>
      {valor.extras.map((e, i) => <EditarExtra key={i} i={i} e={e} cambiar={(c) => extra(i, c)} quitar={() => poner({ ...valor, extras: valor.extras.filter((_, j) => j !== i) })} />)}
      <button type="button" className="btn btn-borde" onClick={() => poner({ ...valor, extras: [...valor.extras, { nombre: '', precio: 0, unidad: 'unidad', modo: 'fijo' }] })}>+ Otro servicio</button>
    </div>
  )
}

const MODOS: Record<ModoExtra, string> = { fijo: 'Un solo precio', opciones: 'Por tamaño o tipo', rangos: 'Por cantidad de hojas' }
const num = (v: string) => Math.max(0, Number(v) || 0)

function EditarExtra({ i, e, cambiar, quitar }: { i: number; e: Extra; cambiar: (c: Partial<Extra>) => void; quitar: () => void }) {
  const modo = e.modo ?? 'fijo'
  const opciones = e.opciones ?? []
  const rangos = e.rangos ?? []
  return (
    <div className="panel" style={{ margin: '8px 0' }}>
      <div className="campos">
        <label className="campo" htmlFor={`px-n-${i}`}>Servicio<input id={`px-n-${i}`} value={e.nombre} onChange={(x) => cambiar({ nombre: x.target.value })} /></label>
        <label className="campo" htmlFor={`px-m-${i}`}>Cómo se cobra
          <select id={`px-m-${i}`} value={modo} onChange={(x) => {
            const m = x.target.value as ModoExtra
            cambiar({ modo: m, ...(m === 'opciones' && !opciones.length ? { opciones: [{ nombre: '', precio: e.precio }] } : {}), ...(m === 'rangos' && !rangos.length ? { rangos: [{ hasta: 20, precio: e.precio }] } : {}) })
          }}>
            {(Object.keys(MODOS) as ModoExtra[]).map((m) => <option key={m} value={m}>{MODOS[m]}</option>)}
          </select>
        </label>
      </div>
      {modo === 'fijo' && <label className="campo" htmlFor={`px-p-${i}`}>Precio por {e.unidad}<input id={`px-p-${i}`} type="number" inputMode="decimal" min={0} value={e.precio || ''} placeholder="0" onChange={(x) => cambiar({ precio: num(x.target.value) })} /></label>}
      {modo === 'opciones' && (
        <>
          {opciones.map((o, j) => (
            <div key={j} className="fila" style={{ flexWrap: 'nowrap', alignItems: 'end' }}>
              <label className="campo" style={{ flex: 2 }} htmlFor={`px-o-${i}-${j}`}>Tamaño o tipo<input id={`px-o-${i}-${j}`} value={o.nombre} placeholder="Ej. Carnet" onChange={(x) => cambiar({ opciones: opciones.map((y, k) => (k === j ? { ...y, nombre: x.target.value } : y)) })} /></label>
              <label className="campo" style={{ flex: 1 }} htmlFor={`px-op-${i}-${j}`}>Precio<input id={`px-op-${i}-${j}`} type="number" inputMode="decimal" min={0} value={o.precio || ''} placeholder="0" onChange={(x) => cambiar({ opciones: opciones.map((y, k) => (k === j ? { ...y, precio: num(x.target.value) } : y)) })} /></label>
              <button type="button" className="btn btn-borde" aria-label={`Quitar ${o.nombre || 'tamaño'}`} onClick={() => cambiar({ opciones: opciones.filter((_, k) => k !== j) })}>✕</button>
            </div>
          ))}
          <button type="button" className="btn btn-borde" onClick={() => cambiar({ opciones: [...opciones, { nombre: '', precio: 0 }] })}>+ Otro tamaño</button>
        </>
      )}
      {modo === 'rangos' && (
        <>
          {rangos.map((r, j) => {
            const desde = Math.max(0, ...rangos.filter((y) => y.hasta < r.hasta).map((y) => y.hasta)) + 1
            return (
              <div key={j} className="fila" style={{ flexWrap: 'nowrap', alignItems: 'end' }}>
                <label className="campo" style={{ flex: 1 }} htmlFor={`px-h-${i}-${j}`}>De {desde} hasta (hojas)<input id={`px-h-${i}-${j}`} type="number" inputMode="numeric" min={1} value={r.hasta || ''} placeholder="20" onChange={(x) => cambiar({ rangos: rangos.map((y, k) => (k === j ? { ...y, hasta: Math.floor(num(x.target.value)) } : y)) })} /></label>
                <label className="campo" style={{ flex: 1 }} htmlFor={`px-rp-${i}-${j}`}>Precio<input id={`px-rp-${i}-${j}`} type="number" inputMode="decimal" min={0} value={r.precio || ''} placeholder="0" onChange={(x) => cambiar({ rangos: rangos.map((y, k) => (k === j ? { ...y, precio: num(x.target.value) } : y)) })} /></label>
                <button type="button" className="btn btn-borde" aria-label="Quitar rango" onClick={() => cambiar({ rangos: rangos.filter((_, k) => k !== j) })}>✕</button>
              </div>
            )
          })}
          <button type="button" className="btn btn-borde" onClick={() => cambiar({ rangos: [...rangos, { hasta: (Math.max(0, ...rangos.map((y) => y.hasta)) || 0) + 20, precio: 0 }] })}>+ Otro rango</button>
        </>
      )}
      <button type="button" className="btn btn-borde btn-chico" onClick={quitar}>Quitar este servicio</button>
    </div>
  )
}

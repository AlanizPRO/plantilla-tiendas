import { useState } from 'react'
import { Hoja } from '../componentes'
import { dinero, type ItemVenta } from '../datos'
import { clave, PREFIJO_SERVICIO, preciosDe, TAMANOS, TINTAS, TIPOS, type Tamano, type Tinta, type TipoCopia } from '../fotocopias'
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

  const extra = que === 'copia' || que === 'impresion' ? null : p.extras[Number(que.slice(1))]
  const tipo = que as TipoCopia
  const base = extra ? extra.precio : p.precios[clave(tipo, tamano, tinta)] ?? 0
  const precio = otroPrecio !== '' ? Math.max(0, Number(otroPrecio) || 0) : base
  const caras = paginas * juegos
  const hojas = doble ? Math.ceil(paginas / 2) * juegos : caras
  const unidades = extra ? cantidad : caras
  const total = precio * unidades

  function agregar() {
    if (!unidades || !precio) return
    if (extra) {
      onAgregar({ productoId: `${PREFIJO_SERVICIO}extra-${que}-${precio}`, nombre: extra.nombre, precio, cantidad, unidad: extra.unidad })
    } else {
      const nombre = `${TIPOS[tipo]} ${tinta === 'bn' ? 'B/N' : 'color'} ${TAMANOS[tamano].toLowerCase()}${doble ? ', doble cara' : ''}`
      onAgregar({ productoId: `${PREFIJO_SERVICIO}${clave(tipo, tamano, tinta)}-${doble ? 2 : 1}-${precio}`, nombre, precio, cantidad: caras, unidad: 'cara' })
    }
  }

  const opcionesQue: Record<string, string> = { copia: 'Fotocopia', impresion: 'Impresión', ...Object.fromEntries(p.extras.map((e, i) => [`x${i}`, e.nombre])) }
  return (
    <Hoja titulo="Fotocopias" onCerrar={onCerrar}>
      <Opciones nombre="Servicio" opciones={opcionesQue} valor={que} poner={(k) => { setQue(k); setOtroPrecio('') }} />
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
  const extra = (i: number, cambio: Partial<{ nombre: string; precio: number; unidad: string }>) => poner({ ...valor, extras: valor.extras.map((e, j) => (j === i ? { ...e, ...cambio } : e)) })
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
      {valor.extras.map((e, i) => (
        <div key={i} className="campos">
          <label className="campo" htmlFor={`px-n-${i}`}>Servicio<input id={`px-n-${i}`} value={e.nombre} onChange={(x) => extra(i, { nombre: x.target.value })} /></label>
          <label className="campo" htmlFor={`px-p-${i}`}>Precio por {e.unidad}<input id={`px-p-${i}`} type="number" inputMode="decimal" min={0} value={e.precio || ''} placeholder="0" onChange={(x) => extra(i, { precio: Math.max(0, Number(x.target.value) || 0) })} /></label>
          <button type="button" className="btn btn-borde btn-chico" style={{ alignSelf: 'end' }} onClick={() => poner({ ...valor, extras: valor.extras.filter((_, j) => j !== i) })}>Quitar</button>
        </div>
      ))}
      <button type="button" className="btn btn-borde" onClick={() => poner({ ...valor, extras: [...valor.extras, { nombre: '', precio: 0, unidad: 'unidad' }] })}>+ Otro servicio</button>
    </div>
  )
}

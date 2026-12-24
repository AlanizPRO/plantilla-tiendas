import { addDoc, arrayUnion, deleteDoc, deleteField, doc, getDoc, increment, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, TouchEvent } from 'react'
import { tiene } from '../cliente'
import { Hoja, Vacio } from '../componentes'
import {
  agotado, col, compararProductos, dinero, ESTADOS, mensajeError, minimoDe, MINIMO_INICIAL, nombreProducto, porAgotarse, quedan, useDoc, type Estado, type Foto, type Producto, type Vitrina,
} from '../datos'
import { db } from '../firebase'
import { prepararFoto } from '../fotos'
import { ICONOS } from '../iconos'
import Camara from '../camara'
import { INSTRUCCION_IA, leerDatosPegados, type DatosPegados, type Pegado } from '../pegarDatos'
import { BotonEscanear } from '../escaner'
import ListaEstandar, { listasDeTienda } from './ListaEstandar'
import { AvisarDueno } from '../avisoVenta'
import { T } from '../textos'
import { BarraSeleccion, HojaMover } from './MoverVarios'
import type { Contexto } from './Tienda'

export const lugarDe = (p: Producto, vitrinas: Vitrina[]) => {
  if (p.estado !== 'exhibicion') return ESTADOS[p.estado][0]
  const v = vitrinas.find((x) => x.id === p.vitrinaId)
  return v ? `${v.nombre}${p.segmento ? ` · ${p.segmento}` : ''}` : `Sin ${T.ubicacion}`
}

export function Tarjeta({ p, ctx, onClick, marcado }: { p: Producto; ctx: Contexto; onClick: () => void; marcado?: boolean }) {
  const [texto, pill] = ESTADOS[p.estado]
  return (
    <button className={`tarjeta ${marcado ? 'marcada' : ''}`} onClick={onClick} aria-pressed={marcado}>
      {p.miniatura ? <img src={p.miniatura} alt="" /> : <span className="sin-foto">{ICONOS.camara}</span>}
      {marcado && <span className="check-marca" aria-hidden="true">✓</span>}
      <b>{nombreProducto(p)}</b>
      {p.color && <small className="suave">{p.color}</small>}
      <small>{dinero(p.precio, ctx.ajustes.moneda)}</small>
      {tiene('existencias') && p.estado !== 'vendido'
        ? <span className={`pill ${agotado(p) ? 'p-rosa' : porAgotarse(p) ? 'p-amarillo' : 'p-verde'}`}>{agotado(p) ? 'Agotado' : `${quedan(p)} ${quedan(p) === 1 ? 'unidad' : 'unidades'}`}</span>
        : <span className={`pill ${pill}`}>{p.estado === 'exhibicion' ? lugarDe(p, ctx.vitrinas) : texto}</span>}
    </button>
  )
}

// Buscador con filtros que usan Inventario y la nueva selección.
// Con existencias se filtra por cuántas quedan: hay, se están acabando o agotados.
type FiltroEstado = Estado | 'todos' | 'disponibles' | 'pocas' | 'agotados'
const pasaEstado = (p: Producto, estado: FiltroEstado) => {
  if (estado === 'todos') return true
  if (tiene('existencias')) {
    if (p.estado === 'vendido' || p.estado === 'apartado') return estado === p.estado
    if (estado === 'disponibles') return !agotado(p)
    if (estado === 'pocas') return porAgotarse(p)
    if (estado === 'agotados') return agotado(p)
  }
  return estado === 'disponibles' ? p.estado === 'exhibicion' || p.estado === 'bodega' : p.estado === estado
}
export function useFiltro(productos: Producto[], inicial: FiltroEstado = 'disponibles') {
  const [buscar, setBuscar] = useState('')
  const [estado, setEstado] = useState<FiltroEstado>(inicial)
  const [estilo, setEstilo] = useState('')
  const lista = useMemo(() => productos
    .filter((p) => pasaEstado(p, estado))
    .filter((p) => !estilo || p.estilo === estilo)
    .filter((p) => `${p.marca} ${p.modelo} ${p.codigo ?? ''} ${p.color ?? ''} ${p.material ?? ''}`.toLowerCase().includes(buscar.trim().toLowerCase()))
    .sort(compararProductos), [productos, buscar, estado, estilo])
  return { lista, buscar, setBuscar, estado, setEstado, estilo, setEstilo }
}

export function Filtros({ f, estilos, conEstados = true }: { f: ReturnType<typeof useFiltro>; estilos: string[]; conEstados?: boolean }) {
  return (
    <>
      <div className="fila">
        <label className="campo" style={{ flex: '2 1 180px', minWidth: 0 }} htmlFor="buscar"><span hidden>Buscar</span>
          <input id="buscar" value={f.buscar} onChange={(e) => f.setBuscar(e.target.value)} placeholder={`Buscar ${T.marca}, ${T.modelo} o código`} />
        </label>
        <label className="campo" style={{ flex: '1 1 140px', minWidth: 0 }} htmlFor="estilo"><span hidden>{T.Estilo}</span>
          <select id="estilo" value={f.estilo} onChange={(e) => f.setEstilo(e.target.value)}>
            <option value="">{T.Estilos}: todos</option>
            {estilos.map((e) => <option key={e} value={e}>{e}</option>)}
          </select>
        </label>
      </div>
      {conEstados && (
        <div className="tabs" role="tablist">
          {(tiene('existencias')
            ? [['disponibles', 'Hay'], ['pocas', 'Se están acabando'], ['agotados', 'Agotados'], ['todos', 'Todos']] as const
            : [['disponibles', 'Disponibles'], ['exhibicion', 'En exhibición'], ['bodega', 'Bodega'], ['apartado', 'Apartados'], ['vendido', 'Vendidos'], ['todos', 'Todos']] as const).map(([id, n]) => (
            <button key={id} className="tab" role="tab" aria-selected={f.estado === id} onClick={() => f.setEstado(id)}>{n}</button>
          ))}
        </div>
      )}
    </>
  )
}

// Lo que vale lo que todavía no se ha vendido: precio de venta de cada pieza (una pieza = una fila), sin costos.
// Con existencias, cada producto vale su precio por las unidades que quedan.
export const valorInventario = (productos: Producto[]) => productos.filter((p) => p.estado !== 'vendido')
  .reduce((s, p) => s + (Number(p.precio) || 0) * (tiene('existencias') ? quedan(p) : 1), 0)

export default function Inventario({ ctx, nuevo: abrirNuevo }: { ctx: Contexto; nuevo?: boolean }) {
  const f = useFiltro(ctx.productos)
  const [abierto, setAbierto] = useState<string | null>(null)
  const [nuevo, setNuevo] = useState(!!abrirNuevo)
  const [eligiendo, setEligiendo] = useState(false)
  const [elegidos, setElegidos] = useState<string[]>([])
  const [moviendo, setMoviendo] = useState(false)
  const [aviso, setAviso] = useState('')
  const [conLista, setConLista] = useState(false)
  const producto = ctx.productos.find((p) => p.id === abierto)
  // Solo se mueven los que siguen a la vista con el filtro actual.
  const aMover = f.lista.filter((p) => elegidos.includes(p.id))
  const salir = () => { setEligiendo(false); setElegidos([]) }

  return (
    <section className={`pantalla ${eligiendo ? 'con-barra' : ''}`}>
      <div className="top">
        <div><h1>{T.Productos}</h1><p className="suave">{f.lista.length} de {ctx.productos.length}</p>
          {ctx.admin && <p className="suave chico">Valor del inventario (solo tú lo ves): <b>{dinero(valorInventario(ctx.productos), ctx.ajustes.moneda)}</b></p>}</div>
        <div className="fila">
          {ctx.productos.length > 0 && <button className="btn btn-borde" onClick={() => { if (eligiendo) salir(); else { setEligiendo(true); setAviso('') } }}>{eligiendo ? 'Cancelar' : 'Mover varios'}</button>}
          {!eligiendo && listasDeTienda().length > 0 && <button className="btn btn-acento" onClick={() => setConLista(true)}>{T.lista}</button>}
          {!eligiendo && <button className="btn btn-principal" onClick={() => setNuevo(true)}>+ Nuevo</button>}
        </div>
      </div>
      <Filtros f={f} estilos={ctx.ajustes.estilos} />
      {aviso && <p className="ok">{aviso}</p>}
      {f.lista.length === 0 && <Vacio>{ctx.productos.length === 0 ? `Todavía no hay ${T.productos}. Toca "+ Nuevo" para agregar con foto.` : 'No hay nada con ese filtro.'}</Vacio>}
      <div className="rejilla">
        {f.lista.map((p) => <Tarjeta key={p.id} p={p} ctx={ctx} marcado={eligiendo ? elegidos.includes(p.id) : undefined}
          onClick={() => eligiendo ? setElegidos((v) => v.includes(p.id) ? v.filter((x) => x !== p.id) : [...v, p.id]) : setAbierto(p.id)} />)}
      </div>
      {eligiendo && <BarraSeleccion flotante cuantos={aMover.length} total={f.lista.length}
        onTodos={() => setElegidos(f.lista.map((p) => p.id))} onCancelar={() => setElegidos([])} onMover={() => setMoviendo(true)} />}
      {moviendo && <HojaMover ctx={ctx} productos={aMover} onCerrar={() => setMoviendo(false)}
        onListo={(n, a) => { setMoviendo(false); salir(); setAviso(`${n} ${n === 1 ? T.producto : T.productos} movid${T.p}${n === 1 ? '' : 's'} a ${a} ✓`) }} />}
      {nuevo && <FormProducto ctx={ctx} onCerrar={() => setNuevo(false)} />}
      {conLista && <ListaEstandar ctx={ctx} onCerrar={() => setConLista(false)} onListo={(n) => { setConLista(false); setAviso(`Se agregaron ${n} ${n === 1 ? T.producto : T.productos} de la lista ✓`) }} />}
      {producto && <HojaProducto p={producto} ctx={ctx} onCerrar={() => setAbierto(null)} />}
    </section>
  )
}

// Fotos grandes: se cargan solo al abrir el producto.
export function useFotos(ids: string[] = []) {
  const [fotos, setFotos] = useState<Record<string, string>>({})
  const clave = ids.join(',')
  useEffect(() => {
    let vivo = true
    for (const id of ids) {
      getDoc(doc(db, 'fotos', id)).then((s) => { if (vivo && s.exists()) setFotos((f) => ({ ...f, [id]: (s.data() as Foto).datos })) }).catch(() => {})
    }
    return () => { vivo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave])
  return fotos
}

/** Deslizar el dedo a la izquierda o derecha para pasar de foto. */
function useDeslizar(total: number, setI: (f: (i: number) => number) => void, setDir: (d: number) => void) {
  const inicio = useRef<{ x: number; y: number } | null>(null)
  const movido = useRef(false)
  const [dx, setDx] = useState(0)
  const ir = (paso: number) => { setDir(paso); setI((i) => Math.min(total - 1, Math.max(0, i + paso))) }
  return {
    dx,
    /** true si el último toque fue un deslizamiento (para no abrir la foto). */
    fueDeslizar: () => movido.current,
    eventos: {
      onTouchStart: (e: TouchEvent) => {
        // Con dos dedos es zoom, no deslizar.
        if (e.touches.length > 1) { inicio.current = null; movido.current = false; setDx(0); return }
        const t = e.touches[0]
        inicio.current = { x: t.clientX, y: t.clientY }
        movido.current = false
      },
      onTouchMove: (e: TouchEvent) => {
        if (!inicio.current || total < 2 || e.touches.length > 1) return
        const t = e.touches[0]
        const x = t.clientX - inicio.current.x
        const y = t.clientY - inicio.current.y
        if (!movido.current && Math.abs(x) > 10 && Math.abs(x) > Math.abs(y)) movido.current = true
        if (movido.current) setDx(x)
      },
      onTouchEnd: () => {
        if (movido.current && Math.abs(dx) > 40) ir(dx < 0 ? 1 : -1)
        inicio.current = null
        setDx(0)
      },
      onTouchCancel: () => { inicio.current = null; setDx(0) },
    },
    ir,
  }
}

type Punto = { x: number; y: number }
const distancia = (a: Punto, b: Punto) => Math.hypot(a.x - b.x, a.y - b.y)
const puntos = (e: TouchEvent) => Array.from(e.touches).map((t) => ({ x: t.clientX, y: t.clientY }))

/**
 * Foto en pantalla completa: pellizcar con dos dedos o tocar dos veces para hacer zoom,
 * arrastrar para moverse cuando hay zoom, y deslizar para cambiar de foto cuando no hay zoom.
 */
function FotoAmpliada({ src, entrada, contador, ir, onCerrar }: {
  src: string; entrada: string; contador: string; ir: (paso: number) => void; onCerrar: () => void
}) {
  const [escala, setEscala] = useState(1)
  const [pos, setPos] = useState<Punto>({ x: 0, y: 0 })
  const [dx, setDx] = useState(0)
  const [tocando, setTocando] = useState(false)
  const g = useRef<{ modo: 'nada' | 'zoom' | 'mover' | 'deslizar' | 'quizas'; d0: number; e0: number; p0: Punto; pos0: Punto; ultimoToque: number; finToque: number; toque: boolean }>({ modo: 'nada', d0: 1, e0: 1, p0: { x: 0, y: 0 }, pos0: { x: 0, y: 0 }, ultimoToque: 0, finToque: 0, toque: false })
  const limitar = (e: number) => Math.min(5, Math.max(1, e))

  const inicio = (e: TouchEvent) => {
    const p = puntos(e)
    setTocando(true)
    if (p.length >= 2) {
      g.current = { ...g.current, modo: 'zoom', d0: distancia(p[0], p[1]), e0: escala, toque: false, ultimoToque: 0 }
      setDx(0)
      return
    }
    g.current = { ...g.current, modo: escala > 1 ? 'mover' : 'quizas', p0: p[0], pos0: pos, toque: true }
  }
  const mover = (e: TouchEvent) => {
    const p = puntos(e)
    const k = g.current
    if (k.modo === 'zoom' && p.length >= 2) { setEscala(limitar(k.e0 * distancia(p[0], p[1]) / k.d0)); return }
    if (!p.length) return
    const x = p[0].x - k.p0.x
    const y = p[0].y - k.p0.y
    if (k.modo === 'mover') setPos({ x: k.pos0.x + x, y: k.pos0.y + y })
    else if (k.modo === 'quizas' && Math.abs(x) > 10 && Math.abs(x) > Math.abs(y)) k.modo = 'deslizar'
    if (k.modo === 'deslizar') setDx(x)
    if (Math.abs(x) > 10 || Math.abs(y) > 10) { k.toque = false; k.ultimoToque = 0 }
  }
  const fin = (e: TouchEvent) => {
    const k = g.current
    if (e.touches.length) {
      // Quedó un dedo después de pellizcar: seguir moviendo desde ahí.
      if (k.modo === 'zoom') g.current = { ...k, modo: escala > 1 ? 'mover' : 'nada', p0: puntos(e)[0], pos0: pos }
      return
    }
    setTocando(false)
    const ahora = Date.now()
    k.finToque = ahora
    if (k.toque) {
      // Doble toque: acercar o volver al tamaño normal.
      if (ahora - k.ultimoToque < 300) {
        k.ultimoToque = 0
        k.toque = false
        k.modo = 'nada'
        if (escala > 1) { setEscala(1); setPos({ x: 0, y: 0 }) } else setEscala(2.5)
        return
      }
      k.ultimoToque = ahora
    }
    k.toque = false
    if (k.modo === 'deslizar' && Math.abs(dx) > 40) ir(dx < 0 ? 1 : -1)
    setDx(0)
    if (escala < 1.05) { setEscala(1); setPos({ x: 0, y: 0 }) }
    k.modo = 'nada'
  }

  const transform = escala > 1 ? `translate(${pos.x}px, ${pos.y}px) scale(${escala})` : dx ? `translateX(${dx}px)` : undefined
  return (
    <div className="foto-ampliada" role="dialog" aria-label="Foto ampliada" onClick={(e) => { if (e.target === e.currentTarget) onCerrar() }}
      onTouchStart={inicio} onTouchMove={mover} onTouchEnd={fin} onTouchCancel={fin}>
      <img className={escala > 1 || dx ? '' : entrada} src={src} alt="" draggable={false}
        style={transform ? { transform, transition: tocando ? 'none' : undefined } : undefined}
        onDoubleClick={() => { if (Date.now() - g.current.finToque < 1000) return; if (escala > 1) { setEscala(1); setPos({ x: 0, y: 0 }) } else setEscala(2.5) }} />
      <p className="foto-contador">{escala > 1 ? 'Toca dos veces para alejar' : `${contador ? `${contador} · ` : ''}Pellizca o toca dos veces para acercar`}</p>
      <button className="btn btn-principal" onClick={onCerrar}>Cerrar</button>
    </div>
  )
}

export function Galeria({ ids, miniatura }: { ids?: string[]; miniatura?: string }) {
  const fotos = useFotos(ids)
  const total = ids?.length ?? 0
  const [i, setI] = useState(0)
  useEffect(() => { if (i > 0 && i >= total) setI(0) }, [i, total])
  const actual = ids?.[i]
  const src = (actual && fotos[actual]) || (i === 0 ? miniatura : undefined)
  const [ampliada, setAmpliada] = useState(false)
  const [dir, setDir] = useState(0)
  const desl = useDeslizar(total, setI, setDir)
  const entrada = dir > 0 ? 'entra-derecha' : dir < 0 ? 'entra-izquierda' : ''
  const mover = desl.dx ? { transform: `translateX(${desl.dx}px)`, transition: 'none' } : undefined
  const teclas = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') desl.ir(-1)
    if (e.key === 'ArrowRight') desl.ir(1)
  }
  return (
    <div className="galeria" onKeyDown={teclas}>
      <div className="galeria-marco" {...desl.eventos}>
        {src ? <img key={i} className={`foto-grande ${entrada}`} style={mover} src={src} alt="" draggable={false} role="button" tabIndex={0} title={total > 1 ? 'Desliza para ver otra foto · toca para ampliar' : 'Toca para ampliar'} onClick={() => { if (!desl.fueDeslizar()) setAmpliada(true) }} onKeyDown={(e) => { if (e.key === 'Enter') setAmpliada(true) }} /> : <div className="foto-grande sin-foto" style={mover}>{ICONOS.camara}</div>}
      </div>
      {ampliada && src && (
        <FotoAmpliada key={i} src={src} entrada={entrada} contador={total > 1 ? `${i + 1} de ${total}` : ''} ir={desl.ir} onCerrar={() => setAmpliada(false)} />
      )}
      {total > 1 && (
        <div className="fila">
          {ids!.map((id, j) => (
            <button key={id} className={`punto-foto ${j === i ? 'activo' : ''}`} aria-label={`Foto ${j + 1}`} onClick={() => { setDir(j > i ? 1 : -1); setI(() => j) }} />
          ))}
        </div>
      )}
    </div>
  )
}

function SelectorLugar({ ctx, estado, vitrinaId, segmento, onCambiar }: {
  ctx: Contexto; estado: Estado; vitrinaId?: string; segmento?: string
  onCambiar: (v: { estado: Estado; vitrinaId: string; segmento: string }) => void
}) {
  const valor = estado === 'exhibicion' ? `${vitrinaId ?? ''}|${segmento ?? ''}` : estado
  const opciones = ctx.vitrinas.flatMap((v) => (v.segmentos.length ? v.segmentos : ['']).map((s) => [`${v.id}|${s}`, `${v.nombre}${s ? ` · ${s}` : ''}`]))
  return (
    <label className="campo" htmlFor="lugar">Dónde está
      <select id="lugar" value={valor} onChange={(e) => {
        const v = e.target.value
        if (v.includes('|')) { const [vid, seg] = v.split('|'); onCambiar({ estado: 'exhibicion', vitrinaId: vid, segmento: seg }) }
        else onCambiar({ estado: v as Estado, vitrinaId: '', segmento: '' })
      }}>
        {tiene('ubicaciones') && opciones.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
        {(!tiene('ubicaciones') || opciones.length === 0) && <option value="|">En exhibición</option>}
        <option value="bodega">En bodega</option>
        <option value="apartado">Apartado</option>
        <option value="vendido">Vendido</option>
      </select>
    </label>
  )
}

export function HojaProducto({ p, ctx, onCerrar }: { p: Producto; ctx: Contexto; onCerrar: () => void }) {
  const [editando, setEditando] = useState(false)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const costo = useDoc<{ costo: number }>(ctx.admin ? `costos/${p.id}` : null)
  if (editando) return <FormProducto ctx={ctx} p={p} onCerrar={() => setEditando(false)} />

  async function mover(v: { estado: Estado; vitrinaId: string; segmento: string }) {
    setError('')
    const antes = lugarDe(p, ctx.vitrinas)
    const despues = lugarDe({ ...p, ...v }, ctx.vitrinas)
    try {
      const lote = writeBatch(db)
      const venta = v.estado === 'vendido' && p.estado !== 'vendido' ? { vendidoEn: serverTimestamp(), estadoAntes: p.estado }
        : v.estado !== 'vendido' && p.estado === 'vendido' ? { vendidoEn: deleteField(), estadoAntes: deleteField() } : {}
      lote.update(doc(db, 'productos', p.id), { ...v, actualizado: serverTimestamp(), ...venta })
      lote.set(doc(col('movimientos')), { productoId: p.id, de: antes, a: despues, por: ctx.uid, porNombre: ctx.nombre, fecha: serverTimestamp() })
      await lote.commit()
      if (!ctx.admin && v.estado === 'vendido' && p.estado !== 'vendido') {
        setAviso(`Venta en ${ctx.ajustes.nombreTienda}: ${ctx.nombre || 'un vendedor'} vendió ${nombreProducto(p)}${p.codigo ? ` (código ${p.codigo})` : ''} por ${dinero(p.precio, ctx.ajustes.moneda)}.`)
      } else setAviso('')
    } catch (e) { setError(mensajeError(e)) }
  }
  async function borrar() {
    if (!confirm(`¿Borrar ${nombreProducto(p)}? No se puede deshacer.`)) return
    try {
      const lote = writeBatch(db)
      for (const id of p.fotos ?? []) lote.delete(doc(db, 'fotos', id))
      lote.delete(doc(db, 'costos', p.id))
      lote.delete(doc(db, 'productos', p.id))
      await lote.commit(); onCerrar()
    } catch (e) { setError(mensajeError(e)) }
  }

  return (
    <Hoja titulo={nombreProducto(p)} onCerrar={onCerrar}>
      <Galeria ids={p.fotos} miniatura={p.miniatura} />
      <div className="fila"><span className={`pill ${ESTADOS[p.estado][1]}`}>{lugarDe(p, ctx.vitrinas)}</span>{p.estilo && <span className="pill p-gris">{p.estilo}</span>}</div>
      <div className="panel">
        <p style={{ fontSize: '1.3rem', fontWeight: 800 }}>{dinero(p.precio, ctx.ajustes.moneda)}</p>
        {ctx.admin && costo?.costo ? <p className="suave chico">Costo: {dinero(costo.costo, ctx.ajustes.moneda)} · Ganancia: {dinero(p.precio - costo.costo, ctx.ajustes.moneda)}</p> : null}
        {[['Código', p.codigo], ['Material', p.material], ['Color', p.color]].filter(([, v]) => v).map(([k, v]) => <p key={k}><b>{k}:</b> {v}</p>)}
        {p.descripcion && <p className="suave">{p.descripcion}</p>}
        {p.codigo && <Variantes p={p} ctx={ctx} />}
      </div>
      {tiene('existencias') && <Existencias p={p} ctx={ctx} />}
      <SelectorLugar ctx={ctx} estado={p.estado} vitrinaId={p.vitrinaId} segmento={p.segmento} onCambiar={mover} />
      {error && <p className="error">{error}</p>}
      {aviso && <AvisarDueno ajustes={ctx.ajustes} texto={aviso} onListo={() => setAviso('')} />}
      {!ctx.admin && <FotosProducto p={p} onListo={onCerrar} />}
      {ctx.admin && (
        <div className="fila">
          <button className="btn btn-borde" onClick={() => setEditando(true)}>Editar</button>
          <button className="btn btn-rosa" onClick={borrar}>Borrar</button>
        </div>
      )}
    </Hoja>
  )
}

type FotoNueva = { grande: string; miniatura: string }

function FormProducto({ ctx, p, onCerrar }: { ctx: Contexto; p?: Producto; onCerrar: () => void }) {
  const [f, setF] = useState({
    marca: p?.marca ?? '', modelo: p?.modelo ?? '', codigo: p?.codigo ?? '', estilo: p?.estilo ?? '', material: p?.material ?? '',
    color: p?.color ?? '', descripcion: p?.descripcion ?? '', precio: p ? String(p.precio) : '',
    cantidad: p ? String(quedan(p)) : '', minimo: p ? String(minimoDe(p)) : String(MINIMO_INICIAL),
  })
  const costoGuardado = useDoc<{ costo: number }>(p ? `costos/${p.id}` : null)
  const [costo, setCosto] = useState<string | null>(null)
  const primeraVitrina = ctx.vitrinas[0]
  const [lugar, setLugar] = useState<{ estado: Estado; vitrinaId: string; segmento: string }>(p
    ? { estado: p.estado, vitrinaId: p.vitrinaId ?? '', segmento: p.segmento ?? '' }
    : primeraVitrina ? { estado: 'exhibicion', vitrinaId: primeraVitrina.id, segmento: primeraVitrina.segmentos[0] ?? '' } : { estado: 'bodega', vitrinaId: '', segmento: '' })
  const [fotosViejas, setFotosViejas] = useState<string[]>(p?.fotos ?? [])
  const [fotosNuevas, setFotosNuevas] = useState<FotoNueva[]>([])
  const [procesando, setProcesando] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const poner = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }))
  // Crear una categoría nueva sin salir del producto (queda en Ajustes para todos).
  const [nuevaCat, setNuevaCat] = useState<string | null>(null)
  async function crearCategoria() {
    const n = (nuevaCat ?? '').trim()
    if (!n) return
    const ya = ctx.ajustes.estilos.find((e) => e.toLowerCase() === n.toLowerCase())
    try {
      if (!ya) await setDoc(doc(db, 'ajustes', 'general'), { estilos: arrayUnion(n) }, { merge: true })
      poner('estilo', ya ?? n); setNuevaCat(null)
    } catch (e) { setError(mensajeError(e)) }
  }

  const [camara, setCamara] = useState(false)
  async function agregarFotos(archivos: FileList | File[] | null) {
    if (!archivos?.length) return
    setProcesando(true); setError('')
    try {
      const listas: FotoNueva[] = []
      for (const a of Array.from(archivos).slice(0, 6)) listas.push(await prepararFoto(a))
      setFotosNuevas((x) => [...x, ...listas].slice(0, 6))
    } catch (e) { setError((e as Error).message) } finally { setProcesando(false) }
  }

  async function guardar() {
    if (!f.marca.trim() && !f.modelo.trim()) { setError(`Escribe ${T.marca} o ${T.modelo}.`); return }
    if (!(Number(f.precio) > 0)) { setError('Escribe el precio.'); return }
    setGuardando(true); setError('')
    try {
      const ref = p ? doc(db, 'productos', p.id) : doc(col('productos'))
      const idsNuevos: string[] = []
      for (const foto of fotosNuevas) {
        const r = await addDoc(col('fotos'), { datos: foto.grande, productoId: ref.id })
        idsNuevos.push(r.id)
      }
      for (const id of (p?.fotos ?? []).filter((x) => !fotosViejas.includes(x))) await deleteDoc(doc(db, 'fotos', id))
      const fotos = [...fotosViejas, ...idsNuevos]
      const miniatura = fotosViejas.length ? p?.miniatura ?? '' : fotosNuevas[0]?.miniatura ?? ''
      const datos = {
        marca: f.marca.trim(), modelo: f.modelo.trim(), codigo: f.codigo.trim(), estilo: f.estilo, material: f.material.trim(),
        color: f.color.trim(), descripcion: f.descripcion.trim(), precio: Number(f.precio), fotos, miniatura,
        ...lugar, actualizado: serverTimestamp(),
        ...(tiene('existencias') ? { cantidad: Math.max(0, Math.floor(Number(f.cantidad) || 0)), minimo: Math.max(0, Math.floor(Number(f.minimo) || 0)) } : {}),
      }
      if (p) await updateDoc(ref, datos)
      else await setDoc(ref, { ...datos, creado: serverTimestamp(), creadoPor: ctx.uid, creadoPorNombre: ctx.nombre })
      if (costo !== null && ctx.admin) await setDoc(doc(db, 'costos', ref.id), { costo: Number(costo) || 0 })
      onCerrar()
    } catch (e) { setError(mensajeError(e)); setGuardando(false) }
  }

  return (
    <Hoja titulo={p ? `Editar ${T.producto}` : T.nuevoProducto} onCerrar={onCerrar}>
      <div className="fotos-form">
        {fotosViejas.map((id, i) => (
          <div key={id} className="foto-mini"><span className="suave chico">Foto {i + 1}</span>
            <button aria-label="Quitar foto" onClick={() => setFotosViejas((x) => x.filter((y) => y !== id))}>×</button></div>
        ))}
        {fotosNuevas.map((foto, i) => (
          <div key={i} className="foto-mini"><img src={foto.miniatura} alt="" />
            <button aria-label="Quitar foto" onClick={() => setFotosNuevas((x) => x.filter((_, j) => j !== i))}>×</button></div>
        ))}
        {fotosViejas.length + fotosNuevas.length < 6 && (
          <button type="button" className="foto-mini agregar" onClick={() => setCamara(true)} disabled={procesando}>{procesando ? '…' : ICONOS.camara}<span>Tomar</span></button>
        )}
        {fotosViejas.length + fotosNuevas.length < 6 && (
          <label className="foto-mini agregar" htmlFor="p-fotos">{ICONOS.camara}<span>Galería</span>
            <input id="p-fotos" type="file" accept="image/*" multiple hidden onChange={(e) => { agregarFotos(e.target.files); e.target.value = '' }} />
          </label>
        )}
        {camara && <Camara onFoto={(f) => agregarFotos([f])} onCerrar={() => setCamara(false)} />}
      </div>
      <PegarDeIA estilos={ctx.ajustes.estilos} onLlenar={({ categoriaNueva, ...d }) => { setF((x) => ({ ...x, ...Object.fromEntries(Object.entries(d).filter(([, v]) => v)) })); if (categoriaNueva && ctx.admin) setNuevaCat(categoriaNueva) }} />
      <div className="campos">
        <label className="campo" htmlFor="p-marca">{T.Marca}<input id="p-marca" value={f.marca} onChange={(e) => poner('marca', e.target.value)} placeholder={T.marca === 'marca' && T.producto === 'reloj' ? 'Ej. Casio' : ''} /></label>
        <label className="campo" htmlFor="p-modelo">{T.Modelo}<input id="p-modelo" value={f.modelo} onChange={(e) => poner('modelo', e.target.value)} placeholder={T.producto === 'reloj' ? 'Ej. Edifice EFR-526' : ''} /></label>
        <label className="campo" htmlFor="p-precio">Precio de venta *<input id="p-precio" type="number" inputMode="decimal" min={0} value={f.precio} onChange={(e) => poner('precio', e.target.value)} /></label>
        {ctx.admin && <label className="campo" htmlFor="p-costo">Costo (solo tú lo ves)<input id="p-costo" type="number" inputMode="decimal" min={0}
          value={costo ?? (costoGuardado?.costo ? String(costoGuardado.costo) : '')} onChange={(e) => setCosto(e.target.value)} /></label>}
        {tiene('existencias') && <label className="campo" htmlFor="p-cantidad">Cantidad que hay<input id="p-cantidad" type="number" inputMode="numeric" min={0} value={f.cantidad} onChange={(e) => poner('cantidad', e.target.value)} placeholder="Ej. 24" /></label>}
        {tiene('existencias') && <label className="campo" htmlFor="p-minimo">Avisar cuando queden<input id="p-minimo" type="number" inputMode="numeric" min={0} value={f.minimo} onChange={(e) => poner('minimo', e.target.value)} /></label>}
        <label className="campo" htmlFor="p-estilo">{T.Estilo}
          <select id="p-estilo" value={f.estilo} onChange={(e) => (e.target.value === '__nueva' ? setNuevaCat('') : poner('estilo', e.target.value))}>
            <option value="">Sin {T.estilo}</option>
            {ctx.ajustes.estilos.map((e) => <option key={e} value={e}>{e}</option>)}
            {f.estilo && !ctx.ajustes.estilos.includes(f.estilo) && <option value={f.estilo}>{f.estilo}</option>}
            {ctx.admin && <option value="__nueva">+ Crear {T.estilo} nueva…</option>}
          </select>
        </label>
        {nuevaCat !== null && (
          <div className="fila" style={{ flexWrap: 'nowrap', alignItems: 'end' }}>
            <label className="campo" style={{ flex: 1 }} htmlFor="p-nuevacat">{T.Estilo} nueva<input id="p-nuevacat" autoFocus value={nuevaCat} onChange={(e) => setNuevaCat(e.target.value)} placeholder="Ej. Pulseras" /></label>
            <button type="button" className="btn btn-acento" disabled={!nuevaCat.trim()} onClick={crearCategoria}>Crear</button>
            <button type="button" className="btn btn-borde" aria-label="Cancelar" onClick={() => setNuevaCat(null)}>✕</button>
          </div>
        )}
        <label className="campo" htmlFor="p-codigo">{tiene('existencias') ? 'Código de barras (opcional)' : 'Código (opcional)'}<span className="fila" style={{ flexWrap: 'nowrap' }}><input id="p-codigo" style={{ flex: 1 }} value={f.codigo} onChange={(e) => poner('codigo', e.target.value)} />
          {tiene('existencias') && <BotonEscanear onCodigo={(c) => poner('codigo', c)} />}</span></label>
        <label className="campo" htmlFor="p-material">Material<input id="p-material" value={f.material} onChange={(e) => poner('material', e.target.value)} placeholder={T.producto === 'reloj' ? 'Ej. Acero inoxidable' : ''} /></label>
        <label className="campo" htmlFor="p-color">Color<input id="p-color" value={f.color} onChange={(e) => poner('color', e.target.value)} placeholder={T.producto === 'reloj' ? 'Ej. Plateado' : ''} /></label>
      </div>
      <SelectorLugar ctx={ctx} {...lugar} onCambiar={setLugar} />
      <label className="campo" htmlFor="p-desc">Descripción (la ve el cliente)<textarea id="p-desc" value={f.descripcion} onChange={(e) => poner('descripcion', e.target.value)} placeholder={T.producto === 'reloj' ? 'Ej. Resistente al agua 100 m, cristal de zafiro' : ''} /></label>
      {error && <p className="error">{error}</p>}
      <button className="btn btn-principal boton-fijo" disabled={guardando || procesando} onClick={guardar}>{guardando ? 'Guardando…' : 'Guardar'}</button>
    </Hoja>
  )
}

// Fotos del producto para el vendedor (no puede cambiar precio ni datos del reloj).
function FotosProducto({ p, onListo }: { p: Producto; onListo: () => void }) {
  const [viejas, setViejas] = useState<string[]>(p.fotos ?? [])
  const [nuevas, setNuevas] = useState<FotoNueva[]>([])
  const [procesando, setProcesando] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const total = viejas.length + nuevas.length

  const [camara, setCamara] = useState(false)
  async function agregar(archivos: FileList | File[] | null) {
    if (!archivos?.length) return
    setProcesando(true); setError('')
    try {
      const listas: FotoNueva[] = []
      for (const a of Array.from(archivos).slice(0, 6 - total)) listas.push(await prepararFoto(a))
      setNuevas((x) => [...x, ...listas].slice(0, 6 - viejas.length))
    } catch (e) { setError((e as Error).message) } finally { setProcesando(false) }
  }

  async function guardar() {
    setGuardando(true); setError('')
    try {
      const idsNuevos: string[] = []
      for (const foto of nuevas) {
        const r = await addDoc(col('fotos'), { datos: foto.grande, productoId: p.id })
        idsNuevos.push(r.id)
      }
      for (const id of (p.fotos ?? []).filter((x) => !viejas.includes(x))) await deleteDoc(doc(db, 'fotos', id))
      const fotos = [...viejas, ...idsNuevos]
      const miniatura = viejas.length ? p.miniatura ?? '' : nuevas[0]?.miniatura ?? ''
      await updateDoc(doc(db, 'productos', p.id), { fotos, miniatura, actualizado: serverTimestamp() })
      onListo()
    } catch (e) { setError(mensajeError(e)); setGuardando(false) }
  }

  return (
    <div className="panel">
      <h3>Fotos</h3>
      <div className="fotos-form">
        {viejas.map((id, i) => (
          <div key={id} className="foto-mini"><span className="suave chico">Foto {i + 1}</span>
            <button aria-label="Quitar foto" onClick={() => setViejas((x) => x.filter((y) => y !== id))}>×</button></div>
        ))}
        {nuevas.map((foto, i) => (
          <div key={i} className="foto-mini"><img src={foto.miniatura} alt="" />
            <button aria-label="Quitar foto" onClick={() => setNuevas((x) => x.filter((_, j) => j !== i))}>×</button></div>
        ))}
        {total < 6 && (
          <button type="button" className="foto-mini agregar" onClick={() => setCamara(true)} disabled={procesando}>{procesando ? '…' : ICONOS.camara}<span>Tomar</span></button>
        )}
        {total < 6 && (
          <label className="foto-mini agregar" htmlFor="v-fotos">{ICONOS.camara}<span>Galería</span>
            <input id="v-fotos" type="file" accept="image/*" multiple hidden onChange={(e) => { agregar(e.target.files); e.target.value = '' }} />
          </label>
        )}
      </div>
      {camara && <Camara onFoto={(f) => agregar([f])} onCerrar={() => setCamara(false)} />}
      {error && <p className="error">{error}</p>}
      <button className="btn btn-principal" disabled={guardando || procesando} onClick={guardar}>{guardando ? 'Guardando…' : 'Guardar fotos'}</button>
    </div>
  )
}

// Variantes: otras piezas con el mismo código (mismo modelo en otro color), para ver cuántas hay de cada color.
function Variantes({ p, ctx }: { p: Producto; ctx: Contexto }) {
  const mismas = ctx.productos.filter((x) => x.id !== p.id && x.codigo === p.codigo && x.estado !== 'vendido')
  if (mismas.length === 0) return null
  const colores = new Map<string, number>()
  mismas.forEach((x) => { const c = x.color || 'Sin color'; colores.set(c, (colores.get(c) ?? 0) + 1) })
  return (
    <p className="suave chico"><b>Mismo código ({p.codigo}):</b> {mismas.length} más — {[...colores.entries()].map(([c, n]) => `${c} ${n}`).join(', ')}</p>
  )
}

// Unidades que hay de un producto. El equipo suma las que llegan (compra al proveedor); el dueño también puede corregir el conteo.
function Existencias({ p, ctx }: { p: Producto; ctx: Contexto }) {
  const [llegaron, setLlegaron] = useState('')
  const [conteo, setConteo] = useState('')
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  async function sumar() {
    const n = Math.floor(Number(llegaron))
    if (!(n > 0)) { setError('Escribe cuántas unidades llegaron.'); return }
    setError('')
    try {
      const lote = writeBatch(db)
      lote.update(doc(db, 'productos', p.id), { cantidad: increment(n), actualizado: serverTimestamp() })
      lote.set(doc(col('movimientos')), { productoId: p.id, de: `${quedan(p)} unidades`, a: `+${n} llegaron`, por: ctx.uid, porNombre: ctx.nombre, fecha: serverTimestamp() })
      await lote.commit()
      setLlegaron(''); setOk(`Se sumaron ${n} ✓`)
    } catch (e) { setError(mensajeError(e)) }
  }
  async function corregir() {
    const n = Math.floor(Number(conteo))
    if (conteo.trim() === '' || !(n >= 0)) { setError('Escribe cuántas unidades contaste.'); return }
    setError('')
    try {
      const lote = writeBatch(db)
      lote.update(doc(db, 'productos', p.id), { cantidad: n, actualizado: serverTimestamp() })
      lote.set(doc(col('movimientos')), { productoId: p.id, de: `${quedan(p)} unidades`, a: `conteo: ${n}`, por: ctx.uid, porNombre: ctx.nombre, fecha: serverTimestamp() })
      await lote.commit()
      setConteo(''); setOk(`Ahora hay ${n} ✓`)
    } catch (e) { setError(mensajeError(e)) }
  }
  return (
    <div className="panel">
      <h3>Unidades</h3>
      <p><b style={{ fontSize: '1.3rem' }}>{quedan(p)}</b> {quedan(p) === 1 ? 'unidad' : 'unidades'}{' '}
        {agotado(p) ? <span className="pill p-rosa">Agotado</span> : porAgotarse(p) ? <span className="pill p-amarillo">Se está acabando</span> : null}</p>
      <p className="suave chico">Se avisa cuando quedan {minimoDe(p)} o menos. Cada venta en la Caja las resta sola.</p>
      <div className="fila">
        <label className="campo" style={{ flex: 1 }} htmlFor="e-llegaron">Llegaron<input id="e-llegaron" type="number" inputMode="numeric" min={1} value={llegaron} onChange={(e) => setLlegaron(e.target.value)} placeholder="Ej. 12" /></label>
        <button className="btn btn-principal" onClick={sumar}>Sumar</button>
      </div>
      {ctx.admin && (
        <div className="fila">
          <label className="campo" style={{ flex: 1 }} htmlFor="e-conteo">Contaste y hay<input id="e-conteo" type="number" inputMode="numeric" min={0} value={conteo} onChange={(e) => setConteo(e.target.value)} /></label>
          <button className="btn btn-borde" onClick={corregir}>Corregir</button>
        </div>
      )}
      {error && <p className="error">{error}</p>}
      {ok && <p className="ok">{ok}</p>}
    </div>
  )
}

// Llenar el producto pegando lo que respondió Gemini al ver la foto de la caja.
const NOMBRES_CAMPOS: Record<keyof DatosPegados, string> = { modelo: T.modelo, marca: T.marca, estilo: T.estilo, descripcion: 'descripción', color: 'color', material: 'material', codigo: 'código' }
function PegarDeIA({ estilos, onLlenar }: { estilos: string[]; onLlenar: (d: Pegado) => void }) {
  const [abierto, setAbierto] = useState(false)
  const [texto, setTexto] = useState('')
  const [aviso, setAviso] = useState('')
  async function copiar() {
    try { await navigator.clipboard.writeText(INSTRUCCION_IA); setAviso('Instrucción copiada ✓ Ábrela en Gemini, pégala y súbele la foto de la caja.') }
    catch { setAviso('No se pudo copiar. Mantén presionado el texto de abajo para copiarlo.'); setTexto(INSTRUCCION_IA) }
  }
  function llenar() {
    const d = leerDatosPegados(texto, estilos)
    const puestos = (Object.keys(NOMBRES_CAMPOS) as (keyof DatosPegados)[]).filter((k) => d[k])
    if (!puestos.length) { setAviso('No encontré datos en ese texto. Pega la respuesta completa de Gemini.'); return }
    onLlenar(d)
    setAviso(`Listo: ${puestos.map((k) => NOMBRES_CAMPOS[k]).join(', ')}.${d.categoriaNueva ? ` La ${T.estilo} "${d.categoriaNueva}" no existe todavía: puedes crearla abajo.` : ''} Revisa y pon el precio${tiene('existencias') ? ' y la cantidad' : ''}.`)
    setTexto('')
  }
  if (!abierto) return <button type="button" className="btn btn-borde" onClick={() => setAbierto(true)}>✨ Llenar con la foto de la caja (Gemini)</button>
  return (
    <div className="panel destacado" style={{ margin: 0 }}>
      <h3>Llenar con Gemini</h3>
      <ol className="chico" style={{ margin: '0 0 8px 18px', padding: 0, lineHeight: 1.5 }}>
        <li>Toca "Copiar instrucción".</li>
        <li>Abre Gemini, pega la instrucción y súbele la foto de la caja o etiqueta.</li>
        <li>Copia lo que responde, pégalo aquí y toca "Llenar los campos".</li>
      </ol>
      <div className="fila">
        <button type="button" className="btn btn-acento" onClick={copiar}>Copiar instrucción</button>
        <a className="btn btn-borde" href="https://gemini.google.com/app" target="_blank" rel="noreferrer">Abrir Gemini</a>
      </div>
      <label className="campo" htmlFor="p-pegar">Respuesta de Gemini<textarea id="p-pegar" rows={6} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={'Nombre: …\nMarca: …\nDescripción: …'} /></label>
      {aviso && <p className="chico" role="status">{aviso}</p>}
      <div className="fila">
        <button type="button" className="btn btn-principal" disabled={!texto.trim()} onClick={llenar}>Llenar los campos</button>
        <button type="button" className="btn btn-borde" onClick={() => { setAbierto(false); setAviso('') }}>Cerrar</button>
      </div>
    </div>
  )
}

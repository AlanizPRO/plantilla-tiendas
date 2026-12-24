import { addDoc, deleteDoc, doc, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore'
import { useMemo, useState } from 'react'
import { Hoja, Vacio } from '../componentes'
import { col, enlaceWhatsApp, mensajeError, todos, useLista } from '../datos'
import { db } from '../firebase'
import { tiene } from '../cliente'
import { BotonEscanear } from '../escaner'
import { Estrellas } from '../Estrellas'
import { asegurarTarjeta, codigoDeTarjeta, entregarRegalia, mensajeTarjeta, puntosDe, sumarEstrellas } from '../puntos'
import { ICONOS } from '../iconos'
import type { Contexto } from './Tienda'

// Clientes de la tienda: se agregan a mano o desde los contactos del teléfono (los mismos que usa WhatsApp),
// y se eligen al hacer una proforma o un enlace.
export type Cliente = { id: string; nombre: string; telefono: string; nota?: string; estrellas?: number; canjes?: number; tarjeta?: string }

type Contactos = { select: (p: string[], o: { multiple: boolean }) => Promise<{ name?: string[]; tel?: string[] }[]> }
export const agendaTelefono = (): Contactos | undefined => (navigator as unknown as { contacts?: Contactos }).contacts
const normal = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
const soloNumeros = (t: string) => t.replace(/\D/g, '').replace(/^505(?=\d{8}$)/, '')

export function useClientes() {
  return (useLista<Cliente>(todos('clientes')) ?? []).sort((a, b) => a.nombre.localeCompare(b.nombre))
}

// Guarda un cliente si su número todavía no está en la lista (al guardar una proforma, por ejemplo).
export async function guardarSiEsNuevo(clientes: Cliente[], c: { nombre: string; telefono?: string }, uid: string) {
  const tel = soloNumeros(c.telefono ?? '')
  if (!c.nombre.trim() || !tel || clientes.some((x) => soloNumeros(x.telefono) === tel)) return
  await addDoc(col('clientes'), { nombre: c.nombre.trim(), telefono: (c.telefono ?? '').trim(), nota: '', creadoPor: uid, creado: serverTimestamp() })
}

export default function Clientes({ ctx, onProforma }: { ctx: Contexto; onProforma: (c: Cliente) => void }) {
  const clientes = useClientes()
  const [buscar, setBuscar] = useState('')
  const [editando, setEditando] = useState<Cliente | 'nuevo' | null>(null)
  const [abierto, setAbierto] = useState<Cliente | null>(null)
  const [aviso, setAviso] = useState('')
  const [error, setError] = useState('')
  const puntos = puntosDe(ctx.ajustes)
  const b = normal(buscar)
  const lista = useMemo(() => clientes.filter((c) => !b || normal(`${c.nombre} ${c.telefono} ${c.nota ?? ''}`).includes(b) || soloNumeros(c.telefono).includes(b.replace(/\D/g, '') || '¬')), [clientes, b])

  // Varios contactos de una vez (Android). Los que ya están (mismo número) no se repiten.
  async function importar() {
    setError(''); setAviso('')
    try {
      const elegidos = await agendaTelefono()!.select(['name', 'tel'], { multiple: true })
      const ya = new Set(clientes.map((c) => soloNumeros(c.telefono)))
      const nuevos = elegidos.map((c) => ({ nombre: (c.name?.[0] ?? '').trim(), telefono: (c.tel?.[0] ?? '').trim() }))
        .filter((c) => c.nombre && c.telefono && !ya.has(soloNumeros(c.telefono)) && (ya.add(soloNumeros(c.telefono)), true))
      if (!nuevos.length) { setAviso(elegidos.length ? 'Esos contactos ya estaban en tus clientes.' : ''); return }
      const lote = writeBatch(db)
      for (const c of nuevos.slice(0, 400)) lote.set(doc(col('clientes')), { ...c, nota: '', creadoPor: ctx.uid, creado: serverTimestamp() })
      await lote.commit()
      setAviso(`Se agregaron ${nuevos.length} ${nuevos.length === 1 ? 'cliente' : 'clientes'} ✓`)
    } catch (e) { setError(e instanceof Error && e.name === 'AbortError' ? '' : 'No se pudieron abrir los contactos. Agrégalos con "+ Nuevo".') }
  }

  return (
    <section className="pantalla">
      <div className="top">
        <div><h1>Clientes</h1><p className="suave">{clientes.length} {clientes.length === 1 ? 'cliente' : 'clientes'}</p></div>
        <button className="btn btn-principal" onClick={() => setEditando('nuevo')}>+ Nuevo</button>
      </div>
      {agendaTelefono()
        ? <button className="btn btn-acento" onClick={importar}>{ICONOS.whatsapp} Traer de mis contactos</button>
        : <p className="suave chico">Para traerlos de los contactos del teléfono, abre la app en un Android. En iPhone se agregan con "+ Nuevo".</p>}
      {aviso && <p className="ok" role="status">{aviso}</p>}
      {error && <p className="error">{error}</p>}
      <label className="campo" htmlFor="cli-buscar"><span hidden>Buscar</span>
        <input id="cli-buscar" value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar por nombre o número" />
      </label>
      {clientes.length === 0 && <Vacio>Todavía no hay clientes. Toca "+ Nuevo"{agendaTelefono() ? ' o "Traer de mis contactos"' : ''}. También se guardan solos al hacer una proforma con su WhatsApp.</Vacio>}
      {clientes.length > 0 && lista.length === 0 && <p className="suave">No encontré "{buscar}".</p>}
      <div className="lista">
        {lista.map((c) => (
          <button key={c.id} className="fila-item" onClick={() => setAbierto(c)}>
            <span className="ini">{c.nombre.charAt(0).toUpperCase()}</span>
            <div><b>{c.nombre}</b><small>{c.telefono}{c.nota ? ` · ${c.nota}` : ''}</small>
              {tiene('puntos') && <small>{(c.estrellas ?? 0) >= puntos.meta ? '🎁 Ganó su regalía' : `⭐ ${c.estrellas ?? 0} de ${puntos.meta}`}</small>}</div>
            <span aria-hidden="true">›</span>
          </button>
        ))}
      </div>
      {abierto && (
        <Hoja titulo={abierto.nombre} onCerrar={() => setAbierto(null)}>
          <p>{abierto.telefono}{abierto.nota ? <><br /><span className="suave">{abierto.nota}</span></> : null}</p>
          {tiene('puntos') && <TarjetaCliente ctx={ctx} c={clientes.find((x) => x.id === abierto.id) ?? abierto} />}
          <button className="btn btn-principal" onClick={() => onProforma(abierto)}>Hacer proforma</button>
          <a className="btn btn-whatsapp" href={enlaceWhatsApp(abierto.telefono, `Hola ${abierto.nombre.split(' ')[0]}, `)} target="_blank" rel="noreferrer">{ICONOS.whatsapp}Escribirle por WhatsApp</a>
          <div className="fila">
            <button className="btn btn-borde" onClick={() => { setEditando(abierto); setAbierto(null) }}>Editar</button>
            {ctx.admin && <button className="btn btn-rosa" onClick={async () => {
              if (!confirm(`¿Borrar a ${abierto.nombre} de tus clientes?`)) return
              try { await deleteDoc(doc(db, 'clientes', abierto.id)); setAbierto(null) } catch (e) { setError(mensajeError(e)) }
            }}>Borrar</button>}
          </div>
        </Hoja>
      )}
      {editando && <EditarCliente ctx={ctx} c={editando === 'nuevo' ? undefined : editando} clientes={clientes} onCerrar={() => setEditando(null)} />}
    </section>
  )
}

function EditarCliente({ ctx, c, clientes, onCerrar, onNuevo }: { ctx: Contexto; c?: Cliente; clientes: Cliente[]; onCerrar: () => void; onNuevo?: (c: Cliente) => void }) {
  const [nombre, setNombre] = useState(c?.nombre ?? '')
  const [telefono, setTelefono] = useState(c?.telefono ?? '')
  const [nota, setNota] = useState(c?.nota ?? '')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  async function deContactos() {
    try {
      const [x] = await agendaTelefono()!.select(['name', 'tel'], { multiple: false })
      if (x) { if (x.name?.[0]) setNombre(x.name[0]); if (x.tel?.[0]) setTelefono(x.tel[0]) }
    } catch { /* el usuario cerró los contactos */ }
  }
  async function guardar() {
    if (!nombre.trim()) { setError('Escribe el nombre.'); return }
    const tel = soloNumeros(telefono)
    const otro = tel && clientes.find((x) => x.id !== c?.id && soloNumeros(x.telefono) === tel)
    if (otro) { setError(`Ese número ya es de ${otro.nombre}.`); return }
    setGuardando(true); setError('')
    try {
      const datos = { nombre: nombre.trim(), telefono: telefono.trim(), nota: nota.trim() }
      if (c) await updateDoc(doc(db, 'clientes', c.id), datos)
      else {
        const ref = await addDoc(col('clientes'), { ...datos, creadoPor: ctx.uid, creado: serverTimestamp() })
        onNuevo?.({ id: ref.id, ...datos, estrellas: 0 })
      }
      onCerrar()
    } catch (e) { setError(mensajeError(e)); setGuardando(false) }
  }
  return (
    <Hoja titulo={c ? 'Editar cliente' : 'Nuevo cliente'} onCerrar={onCerrar}>
      {agendaTelefono() && <button type="button" className="btn btn-borde" onClick={deContactos}>{ICONOS.whatsapp} Elegir de mis contactos</button>}
      <label className="campo" htmlFor="cli-nombre">Nombre *<input id="cli-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="off" /></label>
      <label className="campo" htmlFor="cli-tel">WhatsApp<input id="cli-tel" type="tel" inputMode="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="Ej. 8888 8888" /></label>
      <label className="campo" htmlFor="cli-nota">Nota (opcional)<input id="cli-nota" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ej. le gustan los aretes dorados" /></label>
      {error && <p className="error">{error}</p>}
      <button className="btn btn-principal" disabled={guardando} onClick={guardar}>{guardando ? 'Guardando…' : 'Guardar'}</button>
    </Hoja>
  )
}

// Avance de la tarjeta de estrellas de un cliente (lo ven las dueñas y el equipo).
function TarjetaCliente({ ctx, c }: { ctx: Contexto; c: Cliente }) {
  const p = puntosDe(ctx.ajustes)
  const n = c.estrellas ?? 0
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  const hacer = (f: () => Promise<unknown>) => async () => {
    setOcupado(true); setError('')
    try { await f() } catch (e) { setError(mensajeError(e)) } finally { setOcupado(false) }
  }
  const mandar = hacer(async () => {
    const codigo = await asegurarTarjeta(c)
    window.open(enlaceWhatsApp(c.telefono, mensajeTarjeta(c.nombre, ctx.ajustes.nombreTienda, codigo, n, p, ctx.ajustes.moneda)), '_blank')
  })
  return (
    <div className="panel">
      <h3>Tarjeta de estrellas</h3>
      <Estrellas n={n} meta={p.meta} />
      <p><b>{Math.min(n, p.meta)} de {p.meta}</b>{(c.canjes ?? 0) > 0 ? <span className="suave"> · regalías entregadas: {c.canjes}</span> : null}</p>
      {n >= p.meta && <p className="premio-listo">🎁 Ganó su regalía: {p.premio}</p>}
      {n >= p.meta && ctx.admin && <button className="btn btn-principal" disabled={ocupado} onClick={hacer(() => entregarRegalia(c, p.meta))}>Entregar regalía (la tarjeta baja {p.meta})</button>}
      <div className="fila">
        <button className="btn btn-acento" disabled={ocupado} onClick={hacer(() => sumarEstrellas(c, 1))}>+1 estrella</button>
        {n > 0 && ctx.admin && <button className="btn btn-borde" disabled={ocupado} onClick={hacer(() => sumarEstrellas(c, -1))}>Quitar 1</button>}
      </div>
      <button className="btn btn-whatsapp" disabled={ocupado} onClick={mandar}>{ICONOS.whatsapp}Mandarle su tarjeta por WhatsApp</button>
      {error && <p className="error">{error}</p>}
    </div>
  )
}

// Elegir el cliente de una venta: de la lista o escaneando el QR de su tarjeta.
export function ElegirCliente({ ctx, clientes, onElegir, onCerrar }: { ctx: Contexto; clientes: Cliente[]; onElegir: (c: Cliente) => void; onCerrar: () => void }) {
  const [buscar, setBuscar] = useState('')
  const [nuevo, setNuevo] = useState(false)
  const [error, setError] = useState('')
  const b = normal(buscar)
  const lista = clientes.filter((c) => !b || normal(`${c.nombre} ${c.telefono}`).includes(b)).slice(0, 30)
  function leido(t: string) {
    const codigo = codigoDeTarjeta(t)
    const c = codigo && clientes.find((x) => x.tarjeta === codigo)
    if (c) onElegir(c); else setError('Ese código no es una tarjeta de esta tienda.')
  }
  // Cliente nuevo desde la Caja: se registra y queda elegido para esta venta.
  if (nuevo) return <EditarCliente ctx={ctx} clientes={clientes} onCerrar={() => setNuevo(false)} onNuevo={onElegir} />
  return (
    <Hoja titulo="¿Quién compra?" onCerrar={onCerrar}>
      <div className="fila" style={{ flexWrap: 'nowrap' }}>
        <label className="campo" style={{ flex: 1 }} htmlFor="ec-buscar"><span hidden>Buscar</span>
          <input id="ec-buscar" value={buscar} autoComplete="off" onChange={(e) => setBuscar(e.target.value)} placeholder="Nombre o número" /></label>
        <BotonEscanear onCodigo={leido} texto="Tarjeta" />
      </div>
      {error && <p className="error">{error}</p>}
      <button type="button" className="btn btn-acento" onClick={() => setNuevo(true)}>+ Nuevo cliente</button>
      <div className="lista">
        {lista.map((c) => (
          <button key={c.id} className="fila-item" onClick={() => onElegir(c)}>
            <span className="ini">{c.nombre.charAt(0).toUpperCase()}</span>
            <div><b>{c.nombre}</b><small>⭐ {c.estrellas ?? 0} · {c.telefono}</small></div>
          </button>
        ))}
      </div>
      {clientes.length === 0 && <p className="suave">Todavía no hay clientes. Toca "+ Nuevo cliente" para registrar a esta persona.</p>}
      {clientes.length > 0 && lista.length === 0 && <p className="suave">No encontré "{buscar}".</p>}
    </Hoja>
  )
}

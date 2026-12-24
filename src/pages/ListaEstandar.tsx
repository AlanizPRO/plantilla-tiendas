import { arrayRemove, arrayUnion, doc, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore'
import { useMemo, useState } from 'react'
import { cliente, tiene } from '../cliente'
import { Hoja } from '../componentes'
import { col, compararTexto, mensajeError, MINIMO_INICIAL } from '../datos'
import { db } from '../firebase'
import { LISTAS } from '../listasEstandar'
import { T } from '../textos'
import type { Contexto } from './Tienda'

const normal = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

// Listas que eligió la tienda (cliente.json → "listas").
export const listasDeTienda = () => {
  const ids = (cliente as { listas?: string[] }).listas ?? []
  return LISTAS.filter((l) => ids.includes(l.id))
}

type Elegido = { lista: string; precio: string; cantidad: string; nombre: string; descripcion: string }

// Lista estándar: marca los productos que vende la tienda, pon precio y cantidad, y se agregan todos de una vez.
export default function ListaEstandar({ ctx, onCerrar, onListo }: { ctx: Contexto; onCerrar: () => void; onListo: (n: number) => void }) {
  const listas = listasDeTienda()
  const [buscar, setBuscar] = useState('')
  const [lista, setLista] = useState('')
  const [elegidos, setElegidos] = useState<Record<string, Elegido>>({})
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  // Lo que la tienda no vende: el dueño lo quita de la lista y queda guardado en Ajustes.
  const [quitados, setQuitados] = useState<string[]>(ctx.ajustes.listaQuitados ?? [])
  const [verQuitados, setVerQuitados] = useState(false)
  const existencias = tiene('existencias')
  const yaHay = useMemo(() => new Set(ctx.productos.map((p) => normal(`${p.marca} ${p.modelo}`))), [ctx.productos])
  const b = normal(buscar)
  const filas = listas
    .filter((l) => !lista || l.id === lista)
    .flatMap((l) => l.productos.map((nombre) => ({ nombre, lista: l })))
    .filter((f) => !b || normal(f.nombre).includes(b))
    .filter((f) => quitados.includes(f.nombre) === verQuitados)
    .sort((x, y) => compararTexto(x.nombre, y.nombre))
  const marcados = Object.entries(elegidos)
  const poner = (nombre: string, k: 'precio' | 'cantidad' | 'nombre' | 'descripcion', v: string) => setElegidos((e) => ({ ...e, [nombre]: { ...e[nombre], [k]: v } }))
  const marcar = (nombre: string, listaId: string) => setElegidos((e) => {
    if (e[nombre]) { const resto = { ...e }; delete resto[nombre]; return resto }
    return { ...e, [nombre]: { lista: listaId, precio: '', cantidad: '', nombre, descripcion: '' } }
  })

  async function quitar(nombre: string, sacar: boolean) {
    setError('')
    setQuitados((q) => (sacar ? [...q, nombre] : q.filter((x) => x !== nombre)))
    if (sacar) setElegidos((e) => { const resto = { ...e }; delete resto[nombre]; return resto })
    try {
      await setDoc(doc(db, 'ajustes', 'general'), { listaQuitados: sacar ? arrayUnion(nombre) : arrayRemove(nombre) }, { merge: true })
    } catch (e) {
      setQuitados((q) => (sacar ? q.filter((x) => x !== nombre) : [...q, nombre]))
      setError(mensajeError(e))
    }
  }

  async function agregar() {
    const sinPrecio = marcados.filter(([, e]) => !(Number(e.precio) > 0)).map(([n]) => n)
    if (sinPrecio.length) { setError(`Falta el precio de: ${sinPrecio.slice(0, 3).join(', ')}${sinPrecio.length > 3 ? ` y ${sinPrecio.length - 3} más` : ''}.`); return }
    setGuardando(true); setError('')
    try {
      const estilos = new Map(ctx.ajustes.estilos.map((e) => [normal(e), e]))
      for (let i = 0; i < marcados.length; i += 400) {
        const lote = writeBatch(db)
        for (const [nombre, e] of marcados.slice(i, i + 400)) {
          const l = LISTAS.find((x) => x.id === e.lista)
          lote.set(doc(col('productos')), {
            marca: '', modelo: e.nombre.trim() || nombre, codigo: '', estilo: estilos.get(normal(l?.categoria ?? '')) ?? '', material: '', color: '', descripcion: e.descripcion.trim(),
            precio: Number(e.precio), fotos: [], miniatura: '', estado: 'exhibicion', vitrinaId: '', segmento: '',
            ...(existencias ? { cantidad: Math.max(0, Math.floor(Number(e.cantidad) || 0)), minimo: MINIMO_INICIAL } : {}),
            origen: 'lista', creado: serverTimestamp(), actualizado: serverTimestamp(), creadoPor: ctx.uid, creadoPorNombre: ctx.nombre,
          })
        }
        await lote.commit()
      }
      onListo(marcados.length)
    } catch (e) { setError(mensajeError(e)); setGuardando(false) }
  }

  return (
    <Hoja titulo={T.lista} onCerrar={onCerrar}>
      <p className="suave chico">Marca los {T.productos} que vendes. Puedes cambiar el nombre, agregar una descripción y escribir su precio{existencias ? ' y cuántos hay' : ''}. Después puedes agregarles foto y código de barras.{ctx.admin ? ' Si algo no lo venden, tócale la ✕ y ya no sale en la lista.' : ''}</p>
      <label className="campo" htmlFor="lista-buscar"><span hidden>Buscar</span>
        <input id="lista-buscar" value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar, por ejemplo: cuaderno, aretes, labial" />
      </label>
      {listas.length > 1 && (
        <div className="chips">
          <button className={`btn btn-chico ${!lista ? 'btn-principal' : 'btn-borde'}`} onClick={() => setLista('')}>Todas</button>
          {listas.map((l) => <button key={l.id} className={`btn btn-chico ${lista === l.id ? 'btn-principal' : 'btn-borde'}`} onClick={() => setLista(l.id)}>{l.nombre}</button>)}
        </div>
      )}
      {ctx.admin && (quitados.length > 0 || verQuitados) && (
        <button className="btn btn-borde btn-chico" onClick={() => setVerQuitados(!verQuitados)}>
          {verQuitados ? '← Volver a la lista' : `Ver los que quitaste (${quitados.length})`}
        </button>
      )}
      {verQuitados && <p className="suave chico">Estos no salen en la lista. Toca "Devolver" si ahora sí los venden.</p>}
      {filas.length === 0 && <p className="suave">{verQuitados ? 'No hay nada quitado.' : `No encontré "${buscar}" en la lista. Puedes agregarlo con "+ Nuevo".`}</p>}
      <div>
        {filas.map(({ nombre, lista: l }) => {
          const esta = yaHay.has(normal(nombre))
          const e = elegidos[nombre]
          return (
            <div key={`${l.id}-${nombre}`} style={{ padding: '10px 0', borderBottom: '1px solid var(--linea)' }}>
              <label className="fila" style={{ flexWrap: 'nowrap', gap: 10, cursor: esta ? 'default' : 'pointer' }}>
                {!verQuitados && <input type="checkbox" style={{ width: 22, height: 22, flexShrink: 0, accentColor: 'var(--principal)' }} disabled={esta} checked={!!e} onChange={() => marcar(nombre, l.id)} />}
                <span style={{ flex: 1, minWidth: 0 }}>{nombre}{esta && <small className="suave"> · ya está</small>}{!lista && listas.length > 1 && <small className="suave"> · {l.nombre}</small>}</span>
                {ctx.admin && !esta && (verQuitados
                  ? <button className="btn btn-borde btn-chico" onClick={(x) => { x.preventDefault(); quitar(nombre, false) }}>Devolver</button>
                  : <button className="btn btn-chico" aria-label={`Quitar ${nombre} de la lista`} title="No lo vendemos: quitar de la lista" style={{ background: 'transparent', border: 0, color: 'var(--suave, #888)', fontSize: '1.2rem', padding: '0 6px', flexShrink: 0 }} onClick={(x) => { x.preventDefault(); quitar(nombre, true) }}>✕</button>)}
              </label>
              {e && (
                <div style={{ display: 'grid', gridTemplateColumns: existencias ? '1fr 1fr' : '1fr', gap: 8, paddingLeft: 32, marginTop: 8 }}>
                  <label className="campo" style={{ minWidth: 0, gridColumn: '1 / -1' }}>Nombre (puedes cambiarlo o agregar la marca)
                    <input value={e.nombre} onChange={(x) => poner(nombre, 'nombre', x.target.value)} placeholder={nombre} />
                  </label>
                  <label className="campo" style={{ minWidth: 0, gridColumn: '1 / -1' }}>Descripción (opcional)
                    <input value={e.descripcion} onChange={(x) => poner(nombre, 'descripcion', x.target.value)} placeholder="Ej. color, tamaño o material" />
                  </label>
                  <label className="campo" style={{ minWidth: 0 }}>Precio ({ctx.ajustes.moneda})
                    <input type="number" inputMode="decimal" min={0} value={e.precio} onChange={(x) => poner(nombre, 'precio', x.target.value)} />
                  </label>
                  {existencias && <label className="campo" style={{ minWidth: 0 }}>Cantidad
                    <input type="number" inputMode="numeric" min={0} value={e.cantidad} onChange={(x) => poner(nombre, 'cantidad', x.target.value)} />
                  </label>}
                </div>
              )}
            </div>
          )
        })}
      </div>
      <div style={{ position: 'sticky', bottom: 0, background: 'var(--card)', paddingTop: 10 }}>
        {error && <p className="error">{error}</p>}
        <button className="btn btn-principal" style={{ width: '100%' }} disabled={!marcados.length || guardando} onClick={agregar}>
          {guardando ? 'Agregando…' : marcados.length ? `Agregar ${marcados.length} ${marcados.length === 1 ? T.producto : T.productos}` : `Marca los ${T.productos} que vendes`}
        </button>
      </div>
    </Hoja>
  )
}

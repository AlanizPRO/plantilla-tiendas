import { useState } from 'react'
import { tiene } from '../cliente'
import { agotado, fechaCorta, nombreProducto, porAgotarse, quedan, type Seleccion } from '../datos'
import { T } from '../textos'
import type { Contexto } from './Tienda'

export default function Inicio({ ctx, selecciones, onIr }: { ctx: Contexto; selecciones: Seleccion[]; onIr: (v: string, accion?: string) => void }) {
  const { productos, admin, uid } = ctx
  const enVitrina = productos.filter((p) => p.estado === 'exhibicion').length
  const enBodega = productos.filter((p) => p.estado === 'bodega').length
  const inicioMes = new Date(); inicioMes.setDate(1); inicioMes.setHours(0, 0, 0, 0)
  const vendidosMes = productos.filter((p) => p.estado === 'vendido' && (p.vendidoEn?.toMillis() ?? 0) >= +inicioMes).length
  const mias = selecciones.filter((s) => admin || s.vendedorUid === uid)
  const respondidas = mias.filter((s) => s.estado === 'respondida')
  const existencias = tiene('existencias')
  const [guiaVista, setGuiaVista] = useState(() => localStorage.getItem('guia-vista') === '1')
  const conCantidad = productos.filter((p) => p.estado !== 'vendido')
  const acabandose = existencias ? conCantidad.filter((p) => porAgotarse(p) || agotado(p)).sort((a, b) => quedan(a) - quedan(b)) : []
  const unidades = conCantidad.reduce((s, p) => s + quedan(p), 0)

  return (
    <section className="pantalla">
      <div><h1>Hola{ctx.nombre ? `, ${ctx.nombre.split(' ')[0]}` : ''}</h1><p className="suave">{ctx.ajustes.nombreTienda}</p></div>
      {!guiaVista && (
        <div className="panel destacado">
          <h3>¿Primera vez en la app?</h3>
          <p>Mira el tutorial: son unos pasos cortos con botones para ir a cada parte.</p>
          <div className="fila">
            <button className="btn btn-acento" onClick={() => onIr('guia')}>Ver cómo usar la app</button>
            <button className="btn" style={{ color: 'inherit', background: 'transparent', border: '2px solid currentColor' }} onClick={() => { localStorage.setItem('guia-vista', '1'); setGuiaVista(true) }}>Ya la conozco</button>
          </div>
        </div>
      )}
      {existencias && (
        <div className="stats">
          <button className="stat" onClick={() => onIr('inventario')} style={{ textAlign: 'left' }}><b>{conCantidad.length}</b><span>{T.Productos}</span></button>
          <button className="stat" onClick={() => onIr('inventario')} style={{ textAlign: 'left' }}><b>{unidades}</b><span>Unidades</span></button>
          <button className="stat" onClick={() => onIr('inventario')} style={{ textAlign: 'left' }}><b>{acabandose.length}</b><span>Por reponer</span></button>
        </div>
      )}
      {existencias && (
        <div className="panel">
          <h3>Vender</h3>
          <p className="suave chico">Busca o escanea los {T.productos}, cobra y la app resta las unidades sola.</p>
          <button className="btn btn-principal" onClick={() => onIr('vender')}>Abrir la caja</button>
        </div>
      )}
      {acabandose.length > 0 && (
        <div className="panel">
          <h3>Se están acabando</h3>
          <p className="suave chico">Para pedir al proveedor.</p>
          <div className="lista">
            {acabandose.slice(0, 12).map((p) => (
              <div key={p.id} className="fila" style={{ justifyContent: 'space-between' }}>
                <span>{nombreProducto(p)}</span>
                <span className={`pill ${agotado(p) ? 'p-rosa' : 'p-amarillo'}`}>{agotado(p) ? 'Agotado' : `Quedan ${quedan(p)}`}</span>
              </div>
            ))}
          </div>
          {acabandose.length > 12 && <p className="suave chico">Y {acabandose.length - 12} más en {T.Productos} → Se están acabando.</p>}
        </div>
      )}
      {!existencias && <div className="stats">
        <button className="stat" onClick={() => onIr(tiene('ubicaciones') ? 'vitrinas' : 'inventario')} style={{ textAlign: 'left' }}><b>{enVitrina}</b><span>En {T.ubicaciones}</span></button>
        <button className="stat" onClick={() => onIr('inventario')} style={{ textAlign: 'left' }}><b>{enBodega}</b><span>En bodega</span></button>
        <button className="stat" onClick={() => onIr('inventario')} style={{ textAlign: 'left' }}><b>{vendidosMes}</b><span>Vendid{T.p}s este mes</span></button>
      </div>}

      {respondidas.length > 0 && (
        <div className="panel">
          <h3>Clientes que ya eligieron</h3>
          <div className="lista">
            {respondidas.map((s) => {
              const elegidos = s.items.filter((i) => s.elegidos.includes(i.id))
              return (
                <button key={s.id} className="fila-item" onClick={() => onIr('ventas', `seleccion:${s.id}`)}>
                  {elegidos[0]?.miniatura ? <img className="mini" src={elegidos[0].miniatura} alt="" /> : <span className="ini">♥</span>}
                  <div><b>{s.cliente.nombre}</b><small>Le gustó: {elegidos.map(nombreProducto).join(', ') || 'ninguno'}{s.respondida ? ` · ${fechaCorta(s.respondida.toDate())}` : ''}</small></div>
                  <span className="pill p-rosa">Nuevo</span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {(tiene('selecciones') || tiene('proformas')) && <div className="panel">
        <h3>Atender a un cliente</h3>
        <p className="suave chico">Elige unos {T.productos}, mándale el enlace por WhatsApp y él marca el que le gustó. Después le haces la proforma.</p>
        <div className="fila">
          {tiene('selecciones') && <button className="btn btn-principal" onClick={() => onIr('ventas', 'nueva-seleccion')}>Nueva selección</button>}
          {tiene('proformas') && <button className="btn btn-borde" onClick={() => onIr('ventas', 'nueva-proforma')}>Nueva proforma</button>}
          <button className="btn btn-borde" onClick={() => onIr('inventario', 'nuevo')}>{T.nuevoProducto}</button>
        </div>
      </div>}

      {admin && productos.length === 0 && (
        <div className="panel destacado">
          <h3>Primeros pasos</h3>
          <p className="suave">{existencias
            ? `1. Pon el teléfono y las ${T.estilos} en Ajustes. 2. Agrega tus ${T.productos} con su cantidad y su código de barras. 3. Vende desde la Caja. 4. Invita a tus colaboradores.`
            : `1. Pon el teléfono y los ${T.estilos} en Ajustes. 2. Crea tus ${T.ubicaciones}. 3. Agrega tus ${T.productos} con foto. 4. Invita a tus colaboradores.`}</p>
        </div>
      )}
    </section>
  )
}

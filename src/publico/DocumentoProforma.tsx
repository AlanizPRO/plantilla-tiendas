import { Logo } from '../componentes'
import { dinero, sumarDias, totalProforma, type Ajustes, type Proforma } from '../datos'

const fechaLarga = (d: Date) => d.toLocaleDateString('es-NI', { day: 'numeric', month: 'long', year: 'numeric' })

// Lo que hace falta para dibujar la proforma (sirve también para la vista previa, antes de guardarla).
export type ProformaVista = Pick<Proforma, 'numero' | 'cliente' | 'items' | 'descuento' | 'moneda' | 'validezDias' | 'garantia' | 'nota' | 'vendedorNombre' | 'estado'>
  & { creada?: Proforma['creada'] }

// La proforma tal como la ve el cliente. La usan el enlace público y la vista previa.
export default function DocumentoProforma({ p, ajustes, vistaPrevia = false }: { p: ProformaVista; ajustes: Ajustes; vistaPrevia?: boolean }) {
  const fecha = p.creada?.toDate() ?? new Date()
  const subtotal = p.items.reduce((s, i) => s + i.precio * i.cantidad, 0)
  const telefono = ajustes.telefono
  return (
    <div className="proforma panel" style={vistaPrevia ? { margin: 0 } : undefined}>
      <div className="top">
        <div className="marca"><Logo ancho /><div><h2>{ajustes.nombreTienda}</h2>
          <small className="suave">{[ajustes.direccion, telefono].filter(Boolean).join(' · ')}</small></div></div>
        <div style={{ textAlign: 'right' }}><span className="etiqueta">Proforma</span><p><b>{p.numero || (vistaPrevia ? 'Se asigna al guardar' : '')}</b></p></div>
      </div>
      {p.estado === 'anulada' && <p className="error">Esta proforma fue anulada.</p>}
      {p.estado === 'vendida' && <p className="ok">Venta realizada. ¡Gracias por tu compra!</p>}
      <div className="fila" style={{ justifyContent: 'space-between' }}>
        <span><span className="suave">Cliente:</span> <b>{p.cliente.nombre || '—'}</b></span>
        <span><span className="suave">Fecha:</span> {fechaLarga(fecha)}</span>
      </div>
      <table className="tabla">
        <thead><tr><th>Descripción</th><th>Cant.</th><th>Precio</th><th>Total</th></tr></thead>
        <tbody>
          {p.items.map((i, n) => (
            <tr key={n}>
              <td><div className="fila" style={{ flexWrap: 'nowrap' }}>{i.miniatura && <img className="mini" src={i.miniatura} alt="" />}<span>{i.descripcion}</span></div></td>
              <td>{i.cantidad}</td><td>{dinero(i.precio, p.moneda)}</td><td>{dinero(i.precio * i.cantidad, p.moneda)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          {p.descuento > 0 && <tr><td colSpan={3}>Subtotal</td><td>{dinero(subtotal, p.moneda)}</td></tr>}
          {p.descuento > 0 && <tr><td colSpan={3}>Descuento</td><td>− {dinero(p.descuento, p.moneda)}</td></tr>}
          <tr className="total"><td colSpan={3}>Total</td><td>{dinero(totalProforma(p), p.moneda)}</td></tr>
        </tfoot>
      </table>
      <div className="chico">
        {p.estado !== 'vendida' && <p>Válida hasta el {fechaLarga(sumarDias(fecha, p.validezDias))}.</p>}
        {p.garantia && <p>Garantía: {p.garantia}</p>}
        {p.nota && <p className="suave" style={{ whiteSpace: 'pre-wrap' }}>{p.nota}</p>}
        <p className="suave">Te atendió: {p.vendedorNombre}</p>
      </div>
    </div>
  )
}

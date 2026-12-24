import { doc, getDoc, onSnapshot } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { Logo } from '../componentes'
import { AJUSTES_INICIALES, enlaceWhatsApp, type Ajustes } from '../datos'
import { Estrellas } from '../Estrellas'
import { db } from '../firebase'
import { ICONOS } from '../iconos'
import { enlaceTarjeta, puntosDe, qrSvg, textoCompra } from '../puntos'

type Tarjeta = { nombre: string; estrellas: number; canjes?: number }

// Tarjeta de estrellas que ve el cliente con su enlace. Se actualiza sola cuando la tienda le suma una estrella.
export default function TarjetaPublica({ codigo }: { codigo: string }) {
  const [t, setT] = useState<Tarjeta | null | undefined>(undefined)
  const [ajustes, setAjustes] = useState<Ajustes>(AJUSTES_INICIALES)
  useEffect(() => {
    getDoc(doc(db, 'ajustes', 'general')).then((d) => { if (d.exists()) setAjustes({ ...AJUSTES_INICIALES, ...d.data() }) }).catch(() => {})
    return onSnapshot(doc(db, 'tarjetas', codigo), (d) => setT(d.exists() ? (d.data() as Tarjeta) : null), () => setT(null))
  }, [codigo])

  if (t === undefined) return <div className="entrada"><p className="suave">Cargando…</p></div>
  if (t === null) return <div className="entrada"><div className="panel"><Logo /><h2>No encontramos esta tarjeta</h2><p className="suave">Revisa el enlace o pide uno nuevo a la tienda.</p></div></div>

  const p = puntosDe(ajustes)
  const n = Math.max(0, Number(t.estrellas) || 0)
  const faltan = Math.max(0, p.meta - n)
  return (
    <div className="entrada">
      <div className="panel" style={{ textAlign: 'center', maxWidth: 420, margin: '0 auto' }}>
        <Logo />
        <p className="suave">Tarjeta de estrellas</p>
        <h2>{t.nombre}</h2>
        <Estrellas n={n} meta={p.meta} grande />
        <p style={{ fontSize: '1.2rem' }}><b>{Math.min(n, p.meta)} de {p.meta}</b></p>
        {faltan === 0
          ? <p className="premio-listo">¡Ganaste tu regalía! 🎁 {p.premio}. Pídela en tu próxima visita.</p>
          : <p>Te {faltan === 1 ? 'falta 1 estrella' : `faltan ${faltan} estrellas`} para: <b>{p.premio}</b></p>}
        <div className="tarjeta-qr" dangerouslySetInnerHTML={{ __html: qrSvg(enlaceTarjeta(codigo)) }} />
        <p className="suave chico">Muestra este código al pagar y te sumamos una estrella por cada {textoCompra(p, ajustes.moneda)}.</p>
        {(t.canjes ?? 0) > 0 && <p className="suave chico">Regalías recibidas: {t.canjes}</p>}
        {ajustes.telefono && <a className="btn btn-whatsapp" href={enlaceWhatsApp(ajustes.telefono, 'Hola, tengo una consulta sobre mi tarjeta de estrellas.')} target="_blank" rel="noreferrer">{ICONOS.whatsapp}Escribir a la tienda</a>}
      </div>
    </div>
  )
}

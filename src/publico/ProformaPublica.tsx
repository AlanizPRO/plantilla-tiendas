import { doc, getDoc } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { Logo } from '../componentes'
import { AJUSTES_INICIALES, enlaceWhatsApp, type Ajustes, type Proforma } from '../datos'
import { db } from '../firebase'
import { ICONOS } from '../iconos'
import DocumentoProforma from './DocumentoProforma'

// Proforma que ve el cliente; se puede imprimir o guardar como PDF.
export default function ProformaPublica({ codigo }: { codigo: string }) {
  const [p, setP] = useState<Proforma | null | undefined>(undefined)
  const [ajustes, setAjustes] = useState<Ajustes>(AJUSTES_INICIALES)

  useEffect(() => {
    getDoc(doc(db, 'ajustes', 'general')).then((d) => { if (d.exists()) setAjustes({ ...AJUSTES_INICIALES, ...d.data() }) }).catch(() => {})
    getDoc(doc(db, 'proformas', codigo)).then((d) => setP(d.exists() ? ({ id: d.id, ...d.data() } as Proforma) : null)).catch(() => setP(null))
  }, [codigo])

  if (p === undefined) return <div className="entrada"><p className="suave">Cargando…</p></div>
  if (p === null) return <div className="entrada"><div className="panel"><Logo /><h2>No encontramos esta proforma</h2><p className="suave">Revisa el enlace o pide uno nuevo a la tienda.</p></div></div>

  const telefono = ajustes.telefono

  return (
    <div className="app publico">
      <DocumentoProforma p={p} ajustes={ajustes} />
      <div className="fila no-imprimir">
        <button className="btn btn-principal" onClick={() => print()}>{ICONOS.imprimir}Imprimir o guardar PDF</button>
        {telefono && <a className="btn btn-whatsapp" href={enlaceWhatsApp(telefono, `Hola, tengo una consulta sobre la proforma ${p.numero}.`)} target="_blank" rel="noreferrer">{ICONOS.whatsapp}Escribir a la tienda</a>}
      </div>
    </div>
  )
}

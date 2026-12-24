import { useEffect, type ReactNode } from 'react'
import { cliente } from './cliente'
import { iniciales } from './datos'
import { ICONOS } from './iconos'

// Logotipo de la empresa (lo sube el dueño en la super app). Si no hay, se muestran las iniciales.
// ancho: en la pantalla de entrada y en la proforma se usa el logo horizontal (cliente.json → logoAncho, archivo en public/) si existe.
export function Logo({ ancho = false }: { ancho?: boolean } = {}) {
  const largo = (cliente as { logoAncho?: string }).logoAncho
  if (ancho && largo) return <img className="logo-ancho" src={largo} alt={cliente.nombreApp} />
  const logo = (cliente as { proforma?: { logo?: string } }).proforma?.logo
  if (logo?.startsWith('data:image/')) return <img className="logo" src={logo} alt="" />
  return <div className="logo" aria-hidden="true">{iniciales(cliente.nombreApp)}</div>
}

export function Encabezado({ subtitulo, derecha, avatar }: { subtitulo: string; derecha: ReactNode; avatar?: ReactNode }) {
  return (
    <header className="top">
      <div className="marca">
        <Logo />
        <div style={{ minWidth: 0 }}><h3>{cliente.nombreApp}</h3><small className="suave fila-titulo">{avatar}{subtitulo}</small></div>
      </div>
      <div className="fila" style={{ flexWrap: 'nowrap' }}>{derecha}</div>
    </header>
  )
}

export type Pestana = { id: string; nombre: string; icono: string; punto?: boolean }

export function Barra({ pestanas, actual, onIr }: { pestanas: Pestana[]; actual: string; onIr: (id: string) => void }) {
  return (
    <nav className="nav" aria-label="Secciones">
      <div className="nav-in">
        {pestanas.map((p) => (
          <button key={p.id} onClick={() => onIr(p.id)} aria-current={actual === p.id ? 'page' : undefined}>
            {ICONOS[p.icono]}{p.nombre}{p.punto && <span className="punto" aria-label="pendiente" />}
          </button>
        ))}
      </div>
    </nav>
  )
}

// Ventana que sube desde abajo, cómoda en el celular.
export function Hoja({ titulo, onCerrar, children }: { titulo: string; onCerrar: () => void; children: ReactNode }) {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') onCerrar() }
    addEventListener('keydown', tecla)
    document.body.style.overflow = 'hidden'
    return () => { removeEventListener('keydown', tecla); document.body.style.overflow = '' }
  }, [onCerrar])
  return (
    <div className="fondo-hoja" onClick={onCerrar}>
      <div className="hoja" role="dialog" aria-modal="true" aria-label={titulo} onClick={(e) => e.stopPropagation()}>
        <div className="cabeza"><h2>{titulo}</h2><button className="btn btn-borde btn-chico" onClick={onCerrar}>Cerrar</button></div>
        {children}
      </div>
    </div>
  )
}

export function Vacio({ children }: { children: ReactNode }) {
  return <div className="panel vacio">{children}</div>
}

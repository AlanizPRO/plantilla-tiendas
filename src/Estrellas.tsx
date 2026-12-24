// Fila de estrellas de la tarjeta: llenas las que ya tiene, vacías las que faltan para la meta.
export function Estrellas({ n, meta, grande }: { n: number; meta: number; grande?: boolean }) {
  const llenas = Math.max(0, Math.min(meta, n))
  return (
    <div className={`estrellas${grande ? ' grande' : ''}`} role="img" aria-label={`${llenas} de ${meta} estrellas`}>
      {Array.from({ length: meta }, (_, i) => <span key={i} className={i < llenas ? 'llena' : ''}>★</span>)}
    </div>
  )
}

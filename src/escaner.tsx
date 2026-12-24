import { useEffect, useRef, useState } from 'react'
import { ICONOS } from './iconos'

// Lector de código de barras con la cámara del teléfono.
// Android (Chrome) ya trae el lector; en iPhone se carga uno propio (zxing) que viene dentro de la app.
// Un lector de mano (USB o Bluetooth) no necesita esto: escribe el código en el buscador como un teclado.
type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> }
const FORMATOS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'code_93', 'itf', 'codabar', 'qr_code']

let detectorListo: Promise<Detector> | null = null
function crearDetector(): Promise<Detector> {
  if (detectorListo) return detectorListo
  detectorListo = (async () => {
    const nativo = (globalThis as { BarcodeDetector?: { new (o: { formats: string[] }): Detector; getSupportedFormats?: () => Promise<string[]> } }).BarcodeDetector
    if (nativo) {
      const soportados = (await nativo.getSupportedFormats?.()) ?? FORMATOS
      const formatos = FORMATOS.filter((f) => soportados.includes(f))
      if (formatos.length) return new nativo({ formats: formatos })
    }
    const [{ BarcodeDetector, setZXingModuleOverrides }, { default: wasm }] = await Promise.all([
      import('barcode-detector/ponyfill'),
      import('zxing-wasm/reader/zxing_reader.wasm?url'),
    ])
    setZXingModuleOverrides({ locateFile: (ruta: string, prefijo: string) => (ruta.endsWith('.wasm') ? wasm : prefijo + ruta) })
    return new BarcodeDetector({ formats: FORMATOS as never }) as unknown as Detector
  })()
  detectorListo.catch(() => { detectorListo = null })
  return detectorListo
}

export function Escaner({ onCodigo, onCerrar }: { onCodigo: (codigo: string) => void; onCerrar: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState('')
  // Las funciones cambian en cada pintada; se guardan aparte para no reabrir la cámara.
  const avisar = useRef({ onCodigo, onCerrar })
  useEffect(() => { avisar.current = { onCodigo, onCerrar } })

  useEffect(() => {
    let flujo: MediaStream | null = null
    let vivo = true
    let leyendo = 0
    if (!navigator.mediaDevices?.getUserMedia) { setError('Este navegador no deja abrir la cámara aquí. Escribe el código a mano.'); return }
    Promise.all([
      navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false }),
      crearDetector(),
    ]).then(([s, detector]) => {
      if (!vivo) { s.getTracks().forEach((t) => t.stop()); return }
      flujo = s
      const v = video.current
      if (!v) return
      v.srcObject = s
      v.play().catch(() => {})
      const mirar = async () => {
        if (!vivo) return
        if (v.readyState >= 2) {
          try {
            const hallados = await detector.detect(v)
            const codigo = hallados.find((h) => h.rawValue)?.rawValue
            if (codigo && vivo) { vivo = false; navigator.vibrate?.(80); avisar.current.onCodigo(codigo.trim()); avisar.current.onCerrar(); return }
          } catch { /* se intenta con el siguiente cuadro */ }
        }
        leyendo = window.setTimeout(mirar, 180)
      }
      mirar()
    }).catch(() => setError('No pude abrir la cámara. Revisa que la app tenga permiso de cámara, o escribe el código a mano.'))
    return () => { vivo = false; clearTimeout(leyendo); flujo?.getTracks().forEach((t) => t.stop()) }
  }, [])

  return (
    <div className="camara-fondo" role="dialog" aria-label="Escanear código de barras">
      <div className="camara-caja">
        {error ? <p className="error">{error}</p> : (
          <div className="camara-marco escaner">
            <video ref={video} playsInline muted autoPlay />
            <div className="escaner-linea" aria-hidden="true" />
          </div>
        )}
        <p style={{ color: '#fff', textAlign: 'center', margin: 0 }}>Pon el código de barras dentro del cuadro</p>
        <button className="btn btn-borde" onClick={onCerrar}>Cancelar</button>
      </div>
    </div>
  )
}

export function BotonEscanear({ onCodigo, texto }: { onCodigo: (codigo: string) => void; texto?: string }) {
  const [abierto, setAbierto] = useState(false)
  return (
    <>
      <button type="button" className="btn btn-borde" aria-label="Escanear código de barras" onClick={() => setAbierto(true)}>{ICONOS.camara}{texto ? ` ${texto}` : ''}</button>
      {abierto && <Escaner onCodigo={onCodigo} onCerrar={() => setAbierto(false)} />}
    </>
  )
}

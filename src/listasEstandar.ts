// Listas de productos comunes por tipo de tienda, para no escribir cada uno a mano.
// cliente.json → "listas": ["libreria", "joyeria", ...] elige cuáles salen en Productos → "Lista estándar".
// categoria: la categoría (estilo) que se le pone si existe en Ajustes con ese nombre.
export type Lista = { id: string; nombre: string; categoria: string; productos: string[] }

export const LISTAS: Lista[] = [
  { id: 'libreria', nombre: 'Útiles escolares', categoria: 'Útiles escolares', productos: [
    'Cuaderno 100 hojas rayado', 'Cuaderno 100 hojas cuadriculado', 'Cuaderno 200 hojas rayado', 'Cuaderno 200 hojas cuadriculado',
    'Cuaderno de dibujo', 'Cuaderno de caligrafía', 'Cuaderno espiral profesional', 'Libreta pequeña',
    'Lápiz de grafito No. 2', 'Lápiz bicolor rojo y azul', 'Portaminas', 'Minas para portaminas',
    'Lapicero azul', 'Lapicero negro', 'Lapicero rojo', 'Lapiceros de colores (paquete)',
    'Borrador blanco', 'Sacapuntas', 'Sacapuntas con depósito', 'Corrector líquido', 'Corrector de cinta',
    'Regla 30 cm', 'Regla 15 cm', 'Juego de escuadras', 'Transportador', 'Compás', 'Juego geométrico',
    'Tijera escolar', 'Pegamento en barra', 'Goma blanca (resistol)', 'Silicón líquido', 'Barras de silicón',
    'Colores 12 unidades', 'Colores 24 unidades', 'Crayolas 12 unidades', 'Marcadores 12 unidades', 'Plumones de colores',
    'Resaltador', 'Marcador permanente', 'Marcador de pizarra', 'Borrador de pizarra',
    'Témperas 6 colores', 'Acuarelas', 'Pinceles (juego)', 'Plastilina', 'Block de dibujo',
    'Papel bond tamaño carta (resma)', 'Papel bond tamaño carta (paquete 100)', 'Hojas de colores (paquete)',
    'Cartulina', 'Papel crespón', 'Papel lustre', 'Papel de regalo', 'Foami', 'Foami escarchado', 'Papelógrafo',
    'Folder tamaño carta', 'Folder con fastener', 'Fastener', 'Sobre manila', 'Carpeta de argollas', 'Portafolio plástico',
    'Cinta adhesiva transparente', 'Cinta masking tape', 'Engrapadora', 'Grapas (caja)', 'Clips (caja)', 'Chinches',
    'Calculadora básica', 'Calculadora científica', 'Estuche (lapicera)', 'Mochila escolar', 'Lonchera', 'Pachón (botella)',
    'Diccionario escolar', 'Forro para cuaderno', 'Etiquetas escolares', 'Stickers',
  ] },
  { id: 'joyeria', nombre: 'Joyería y bisutería', categoria: 'Joyería', productos: [
    'Aretes', 'Aretes de argolla', 'Aretes de botón', 'Aretes largos', 'Ear cuff', 'Juego de aretes',
    'Collar', 'Gargantilla', 'Cadena', 'Dije', 'Juego de collar y aretes',
    'Pulsera', 'Pulsera tejida', 'Esclava', 'Brazalete', 'Tobillera',
    'Anillo', 'Anillo ajustable', 'Juego de anillos', 'Reloj de dama', 'Reloj de niña',
    'Broche', 'Llavero', 'Joyero (caja)', 'Bolsa de regalo',
  ] },
  { id: 'cosmeticos', nombre: 'Cosméticos y cuidado', categoria: 'Cosméticos', productos: [
    'Labial', 'Labial líquido mate', 'Brillo labial (gloss)', 'Bálsamo labial', 'Delineador de labios',
    'Base de maquillaje', 'Corrector de ojeras', 'Polvo compacto', 'Polvo suelto', 'Rubor', 'Bronceador', 'Iluminador', 'Primer',
    'Paleta de sombras', 'Delineador de ojos', 'Rímel (máscara de pestañas)', 'Pestañas postizas', 'Pegamento para pestañas', 'Lápiz para cejas', 'Gel para cejas',
    'Brochas de maquillaje (juego)', 'Esponja de maquillaje', 'Desmaquillante', 'Agua micelar', 'Toallitas desmaquillantes',
    'Esmalte de uñas', 'Brillo para uñas (top coat)', 'Removedor de esmalte', 'Uñas postizas', 'Lima de uñas', 'Cortaúñas',
    'Crema corporal', 'Crema de manos', 'Crema facial', 'Protector solar', 'Mascarilla facial', 'Splash corporal', 'Perfume', 'Colonia', 'Desodorante',
    'Shampoo', 'Acondicionador', 'Crema para peinar', 'Tinte para cabello',
  ] },
  { id: 'cabello', nombre: 'Accesorios para el cabello', categoria: 'Accesorios para el cabello', productos: [
    'Colitas (paquete)', 'Scrunchie (coletero de tela)', 'Diadema', 'Diadema con moño', 'Vincha', 'Pinza de cabello (garra)', 'Pinzas pequeñas (paquete)',
    'Ganchos de cabello (paquete)', 'Prensas de cabello', 'Moño', 'Lazo', 'Turbante', 'Pañoleta', 'Peineta', 'Cepillo de cabello', 'Peine',
  ] },
  { id: 'accesorios', nombre: 'Otros accesorios', categoria: 'Accesorios', productos: [
    'Cartera', 'Bolso', 'Billetera', 'Monedero', 'Cosmetiquera', 'Lentes de sol', 'Estuche para lentes', 'Funda de celular',
    'Audífonos', 'Cargador de celular', 'Cable USB', 'Sombrilla', 'Gorra', 'Bufanda', 'Cinturón', 'Calcetines', 'Peluche', 'Tarjeta de regalo',
  ] },
]

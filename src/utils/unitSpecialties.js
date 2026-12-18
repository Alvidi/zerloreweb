const normalizeKey = (value) =>
  String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

const UNIT_SPECIALTIES = [
  {
    es: { name: 'Poca pericia', description: 'Esta unidad no tiene habilidad especial.' },
  },
  {
    es: { name: 'Zafarse', description: 'En combate. Causa 1 impacto directo salvable por cada miniatura a la unidad con la que está trabada y después se retira.' },
  },
  {
    es: { name: 'Empujón', description: 'En combate. Empuja 3" en línea recta, alejándola, a una unidad enemiga en contacto. No vale contra Criatura ni Blindado.' },
  },
  {
    es: { name: 'A quemarropa', description: 'Causa 2 impactos directos salvables por cada miniatura a cada unidad enemiga a 6" o menos y en línea de visión.' },
  },
  {
    es: { name: 'Cadena', description: 'Arrastra hasta el contacto a una unidad enemiga a 6" o menos y en línea de visión, que no sea de rol Criatura ni Blindado, y le causa 3 impactos directos salvables por cada miniatura. Las dos quedan trabadas.' },
  },
  {
    es: { name: 'Exploración', description: 'En el despliegue. Puede desplegarse a 9" o menos de un puesto de mando aliado.' },
  },
  {
    es: { name: 'Golpe y fuga', description: 'En combate. Causa 3 impactos directos salvables por cada miniatura a una unidad en contacto y después se retira.' },
  },
  {
    es: { name: 'Golpe alto', description: 'Causa 4 impactos directos salvables a una unidad enemiga a 3" o menos, sin necesidad de estar en contacto con ella.' },
  },
  {
    es: { name: 'Transporte', description: 'En el despliegue. Una vez por partida, puedes desplegar una unidad de tu Reserva en contacto con esta unidad, como si fuera un puesto de mando. No puede ser de rol Criatura ni Blindado.' },
  },
  {
    es: { name: 'Arrollar', description: 'Mueve hasta 6" en línea recta, atravesando unidades. Cada unidad enemiga que atraviese pierde 1D3 Vidas, sin salvación; una escuadra las pierde una sola vez. No afecta a Criatura ni Blindado. No puede terminar sobre otra unidad.' },
  },
  {
    es: { name: 'Discordia', description: 'Traza una línea recta de 18" desde el Titán. Cada unidad enemiga que toque sufre 5 impactos directos salvables.' },
  },
  {
    es: { name: 'Recolocación', description: 'Puede moverse 3".' },
  },
  {
    es: { name: 'Arma recalentada', description: 'Una unidad enemiga a 32" o menos y en línea de visión pierde 1D3 Vidas por cada miniatura, sin salvación. Después, esta unidad pierde 1 Vida por cada miniatura.' },
  },
  {
    es: { name: 'Curación', description: 'Una unidad aliada a 3" o menos recupera 1D3 Vidas por cada miniatura. No puede curarse a sí misma.' },
  },
  {
    es: { name: 'Telequinesis', description: 'Mueve hasta 3" a una unidad enemiga a 12" o menos que no sea de rol Criatura ni Blindado. No puede dejarla a menos de 1" de otra unidad.' },
  },
]

const buildSpecialtyLookup = (specialties) => {
  const lookup = new Map()
  specialties.forEach((specialty) => {
    lookup.set(normalizeKey(specialty.es.name), specialty)
    lookup.set(normalizeKey(specialty.es.description), specialty)
  })
  return lookup
}

const UNIT_SPECIALTY_LOOKUP = buildSpecialtyLookup(UNIT_SPECIALTIES)

export const getUnitSpecialtyEntry = (value) => {
  const key = normalizeKey(value)
  return key ? UNIT_SPECIALTY_LOOKUP.get(key) || null : null
}

export const getUnitSpecialtyDescription = (value) =>
  getUnitSpecialtyEntry(value)?.es?.description || ''

export const resolveUnitSpecialtyDescription = (value) =>
  getUnitSpecialtyDescription(value) || String(value || '').trim()

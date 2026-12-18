import { getUnidad, isHeroe } from './catalogUtils.js'

// Ejércitos de inicio: el azar elige una lista completa y coherente.
// La base repite perfiles y añade apoyos: 3, 4 y 5 tipos según el Valor.
// El Héroe se añade a esos tipos de tropa.
export const ARMY_STYLES = [
  { id: "balanced", label: "Equilibrado", icon: "infantes", description: "Una línea de combate y otra de disparo.",
    variants: [
      {
        name: "Línea y cobertura",
        hero: "heroe-el-estandarte",
        plan: "Los Infantes avanzan hacia los puestos y los Hostigadores los apoyan desde atrás. Con El Estandarte, tus Soldados cuentan el doble de Valor dentro de un puesto, y con ¡A la carga! se lleva consigo a las unidades que tenga a 3\" o menos.",
        builds: {
          70: { units: [["infantes", 3], ["hostigadores", 4], ["asaltante", 1]], supportPlan: "El Asaltante busca un flanco o un puesto alejado." },
          150: { units: [["infantes", 6], ["hostigadores", 6], ["asaltante", 4], ["bastion", 2]], supportPlan: "Los Asaltantes buscan flancos y los Bastiones refuerzan el fuego de la línea." },
          200: { units: [["infantes", 7], ["hostigadores", 7], ["asaltante", 4], ["bastion", 3], ["soporte", 4]], supportPlan: "Los Asaltantes buscan flancos, los Bastiones refuerzan el fuego y los Soportes recuperan Vidas de aliados cercanos." },
        },
      },
      {
        name: "Avance protegido",
        hero: "heroe-la-egida",
        plan: "Los Paladines disputan el frente y los Infantes los acompañan. Con La Égida, tus unidades de rol Élite repiten un dado de Defensa cada vez que reciben un ataque. Con Relevo, ella ocupa el sitio de una unidad aliada trabada.",
        builds: {
          70: { units: [["paladin", 2], ["infantes", 2], ["soporte", 2]], supportPlan: "Los Soportes recuperan Vidas de La Égida o de otra unidad cercana." },
          150: { units: [["paladin", 4], ["bastion", 3], ["infantes", 5], ["soporte", 2]], supportPlan: "Los Bastiones dan fuego de apoyo y también repiten Defensa. Los Soportes recuperan Vidas." },
          200: { units: [["paladin", 5], ["bastion", 4], ["infantes", 5], ["soporte", 2], ["asaltante", 4]], supportPlan: "Los Bastiones dan fuego de apoyo, los Soportes recuperan Vidas y los Asaltantes alcanzan los puestos alejados de esta línea más lenta." },
        },
      },
    ],
  },
  { id: "shooting", label: "Disparo", icon: "hostigadores", description: "Apoya a tus tropas y concentra el fuego.",
    variants: [
      {
        name: "Fuego de apoyo",
        hero: "heroe-el-artificiero",
        plan: "Los Hostigadores disputan puestos y las Armas Pesadas castigan desde lejos. Con El Artificiero, tus unidades de rol Apoyo ignoran la cobertura al disparar, y su Bombardeo castiga a todo lo que haya dentro de un puesto de mando, también a tus unidades.",
        builds: {
          70: { units: [["hostigadores", 3], ["armas-pesadas", 2], ["explorador", 2]], supportPlan: "Los Exploradores se adelantan para disputar otros puestos." },
          150: { units: [["hostigadores", 6], ["armas-pesadas", 4], ["explorador", 3], ["artilleria", 2]], supportPlan: "Los Exploradores se adelantan. La Artillería aporta fuego desde retaguardia y apenas puede moverse." },
          200: { units: [["hostigadores", 7], ["armas-pesadas", 4], ["explorador", 3], ["artilleria", 2], ["bastion", 4]], supportPlan: "Los Exploradores se adelantan, la Artillería dispara desde retaguardia y los Bastiones sostienen los puestos." },
        },
      },
      {
        name: "Caza a distancia",
        hero: "heroe-el-espectro",
        plan: "Los Exploradores se adelantan para disputar puestos y los Hostigadores llegan después para sostenerlos. Con El Espectro, a tus unidades de rol Movilidad no se les puede disparar desde más de 18\".",
        builds: {
          70: { units: [["explorador", 4], ["hostigadores", 4], ["asaltante", 1]], supportPlan: "El Asaltante amenaza a los tiradores enemigos." },
          150: { units: [["explorador", 6], ["hostigadores", 8], ["asaltante", 4], ["bastion", 2]], supportPlan: "Los Asaltantes amenazan a los tiradores enemigos y los Bastiones refuerzan los puestos conquistados." },
          200: { units: [["explorador", 6], ["hostigadores", 8], ["asaltante", 5], ["bastion", 3], ["vehiculo-ligero", 2]], supportPlan: "Los Asaltantes amenazan a los tiradores enemigos, los Bastiones refuerzan los puestos y los Rompefilas aportan fuego y Transporte." },
        },
      },
    ],
  },
  { id: "assault", label: "Asalto", icon: "asaltante", description: "Avanza hacia los puestos y pelea de cerca.",
    variants: [
      {
        name: "Manada",
        hero: "heroe-el-leviathan",
        plan: "Los Monstruos abren paso y la Milicia ocupa los puestos. Con El Leviathan, tus unidades de rol Criatura ganan 1 dado de ataque al Cargar, y su Rugido aparta a los enemigos que tenga cerca.",
        builds: {
          70: { units: [["monstruo", 2], ["milicia", 5], ["asaltante", 1]], supportPlan: "El Asaltante busca un flanco o un puesto alejado." },
          150: { units: [["monstruo", 4], ["infantes", 4], ["asaltante", 3], ["milicia", 8]], supportPlan: "Los Infantes acompañan a los Monstruos y los Asaltantes buscan flancos." },
          200: { units: [["monstruo", 5], ["infantes", 5], ["asaltante", 4], ["milicia", 8], ["soporte", 2]], supportPlan: "Los Infantes acompañan a los Monstruos, los Asaltantes buscan flancos y los Soportes recuperan Vidas de aliados cercanos." },
        },
      },
      {
        name: "Marea",
        hero: "heroe-el-segador",
        plan: "La Milicia llena los puestos y los Infantes pelean en el frente. El Segador dispara desde atrás y recupera Vidas con Escudo humano a costa de una unidad de Reclutas cercana. Si el enemigo lo derrota, la unidad que lo hizo muere con él.",
        builds: {
          70: { units: [["milicia", 12], ["infantes", 3], ["paladin", 1]], supportPlan: "El Paladín puede atraer a un enemigo con Cadena y dejarlo trabado." },
          150: { units: [["milicia", 12], ["infantes", 6], ["paladin", 4], ["asaltante", 3]], supportPlan: "Los Paladines refuerzan el frente y los Asaltantes buscan flancos." },
          200: { units: [["milicia", 12], ["infantes", 7], ["paladin", 5], ["asaltante", 4], ["alimanas", 12]], supportPlan: "Los Paladines refuerzan el frente, los Asaltantes buscan flancos y las Alimañas añaden disparos baratos." },
        },
      },
    ],
  },
  { id: "vehicles", label: "Blindados", icon: "vehiculo-ligero", description: "Blindados y una tropa para conquistar puestos.",
    variants: [
      {
        name: "Convoy de apoyo",
        hero: "heroe-dreadnought",
        plan: "Los Rompefilas aportan fuego y pueden desplegar tropas con Transporte. Con el Dreadnought, tus unidades de rol Blindado ganan 1 dado de ataque a distancia. Los blindados actúan individualmente.",
        builds: {
          70: { units: [["vehiculo-ligero", 2], ["hostigadores", 2], ["alimanas", 3]], supportPlan: "Los Hostigadores y las Alimañas ocupan los puestos." },
          150: { units: [["vehiculo-ligero", 3], ["vehiculo-pesado", 2], ["hostigadores", 5], ["soporte", 2]], supportPlan: "Los Colosos refuerzan el fuego, los Hostigadores ocupan los puestos y los Soportes pueden reparar los blindados." },
          200: { units: [["vehiculo-ligero", 3], ["vehiculo-pesado", 3], ["hostigadores", 6], ["soporte", 2], ["infantes", 3]], supportPlan: "Los Colosos refuerzan el fuego y los Soportes reparan a los aliados. Los Infantes pueden salir con Transporte y disputar puestos de cerca." },
        },
      },
      {
        name: "Columna blindada",
        hero: "heroe-el-inepto",
        plan: "Los Colosos cubren el avance con sus armas y abren paso con Arrollar. El Inepto no da ninguna ventaja, pero es tan barato que deja Valor para más blindados. Los blindados siempre actúan individualmente.",
        builds: {
          70: { units: [["vehiculo-pesado", 1], ["vehiculo-ligero", 1], ["hostigadores", 5]], supportPlan: "El Rompefilas añade movilidad y Transporte, y los Hostigadores ocupan los puestos." },
          150: { units: [["vehiculo-pesado", 3], ["vehiculo-ligero", 2], ["hostigadores", 6], ["bastion", 2]], supportPlan: "Los Rompefilas facilitan el despliegue con Transporte. Los Bastiones acompañan a los Hostigadores." },
          200: { units: [["titan", 1], ["vehiculo-pesado", 2], ["vehiculo-ligero", 3], ["hostigadores", 6], ["bastion", 3]], supportPlan: "El Titán concentra el fuego y los Rompefilas facilitan el despliegue con Transporte. Conserva a los Hostigadores y Bastiones para sostener los puestos." },
        },
      },
    ],
  },
]
export const TEMPLATE_BUDGETS = [70, 150, 200]
const UNIT_TYPES_BY_BUDGET = { 70: 3, 150: 4, 200: 5 }

const hasCost = (value) => value !== null && value !== '' && Number.isFinite(Number(value)) && Number(value) >= 0
const validCount = (count) => Number.isInteger(count) && count > 0
const compositionKey = (counts) => [...counts].sort(([a], [b]) => a.localeCompare(b)).map(([id, count]) => `${id}:${count}`).join('|')

function resolveComposition(variant, budget) {
  const build = variant.builds[budget]
  if (!build) return null
  const counts = new Map()
  for (const [id, count] of [[variant.hero, 1], ...build.units]) {
    if (!validCount(count)) return null
    counts.set(id, (counts.get(id) || 0) + count)
  }
  const units = [...counts].map(([id, count]) => ({ unit: getUnidad(id), count }))
  if (units.some(({ unit }) => !unit || !hasCost(unit.perfil.valor))) return null
  if (units.filter(({ unit }) => !isHeroe(unit.id)).length !== UNIT_TYPES_BY_BUDGET[budget]) return null

  const unitTotal = units.reduce((sum, { unit, count }) => sum + Number(unit.perfil.valor) * count, 0)
  const total = unitTotal
  const heroes = units.filter(({ unit }) => isHeroe(unit.id))
  // Un cambio de catálogo nunca permite cargar una lista incompleta,
  // con varios Héroes o por encima del presupuesto.
  if (total > budget || heroes.length !== 1 || heroes[0].count !== 1 || heroes[0].unit.solo === true) return null
  // Todas las unidades aportan Valor a los puestos: basta con que haya tropa además del Héroe.
  if (units.reduce((n, { count }) => n + count, 0) < 2) return null
  const key = compositionKey(counts)
  return { name: variant.name, plan: [variant.plan, build.supportPlan].filter(Boolean).join(' '),
    units, unitTotal, total, key, budget }
}

export function getArmyTemplates(styleId, budget) {
  const style = ARMY_STYLES.find((candidate) => candidate.id === styleId)
  if (!style || !TEMPLATE_BUDGETS.includes(budget)) return []
  const proposals = style.variants.map((variant) => resolveComposition(variant, budget)).filter(Boolean)
  return [...new Map(proposals.map((proposal) => [proposal.key, proposal])).values()]
}

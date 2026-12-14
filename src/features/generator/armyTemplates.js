import { getUnidad, isHeroe } from './catalogUtils.js'

// Ejércitos de inicio: el azar elige una lista completa y coherente.
// La base repite perfiles y añade apoyos: 3, 4 y 5 tipos según el Valor.
// El Héroe se añade a esos tipos de tropa.
export const ARMY_STYLES = [
  { id: "balanced", label: "Equilibrado", icon: "infantes", description: "Una línea de combate y otra de disparo.",
    variants: [
      {
        name: "Línea y cobertura",
        hero: "heroe-centinela",
        plan: "Los Infantes avanzan hacia los puestos y los Hostigadores los apoyan desde atrás. El Centinela ayuda a defender los puestos que ya controlas.",
        builds: {
          70: { units: [["infantes", 3], ["hostigadores", 4], ["asaltante", 2]], supportPlan: "Los Asaltantes buscan flancos o puestos alejados." },
          150: { units: [["infantes", 5], ["hostigadores", 6], ["asaltante", 5], ["bastion", 3]], supportPlan: "Los Asaltantes buscan flancos y los Bastiones refuerzan el fuego de la línea." },
          200: { units: [["infantes", 7], ["hostigadores", 6], ["asaltante", 5], ["bastion", 5], ["soporte", 2]], supportPlan: "Los Asaltantes buscan flancos, los Bastiones refuerzan el fuego y los Soportes recuperan Vidas de aliados cercanos." },
        },
      },
      {
        name: "Avance protegido",
        hero: "heroe-guardian-campeon",
        plan: "Los Infantes disputan el frente y los Hostigadores dan apoyo a distancia. Mantén al Guardián cerca de la tropa que quieras proteger: puede recibir sus impactos.",
        builds: {
          70: { units: [["infantes", 3], ["hostigadores", 5], ["soporte", 1]], supportPlan: "El Soporte puede recuperar Vidas del Guardián o de otra unidad cercana." },
          150: { units: [["infantes", 7], ["hostigadores", 7], ["soporte", 2], ["paladin", 3]], supportPlan: "Los Paladines refuerzan el frente y los Soportes recuperan Vidas del Guardián o de otra unidad cercana." },
          200: { units: [["infantes", 6], ["hostigadores", 8], ["soporte", 2], ["paladin", 5], ["asaltante", 4]], supportPlan: "Los Paladines refuerzan el frente, los Soportes recuperan Vidas y los Asaltantes alcanzan los puestos alejados de esta línea más lenta." },
        },
      },
    ],
  },
  { id: "shooting", label: "Disparo", icon: "hostigadores", description: "Apoya a tus tropas y concentra el fuego.",
    variants: [
      {
        name: "Objetivo marcado",
        hero: "heroe-cazadora-furtiva",
        plan: "Dispara primero con la Cazadora para marcar un objetivo. Los Hostigadores disputan puestos y dan pie al Fuego de apoyo de Armas Pesadas si están a 6″ o menos. Armas Pesadas no aporta Valor al control de puestos.",
        builds: {
          70: { units: [["hostigadores", 5], ["armas-pesadas", 2], ["bastion", 1]], supportPlan: "El Bastión refuerza la defensa de los puestos y puede responder al fuego enemigo." },
          150: { units: [["hostigadores", 8], ["armas-pesadas", 4], ["bastion", 3], ["explorador", 3]], supportPlan: "Los Bastiones sostienen los puestos y los Exploradores se adelantan para disputar otros." },
          200: { units: [["hostigadores", 8], ["armas-pesadas", 4], ["bastion", 5], ["explorador", 2], ["artilleria", 2]], supportPlan: "Los Bastiones sostienen los puestos y los Exploradores se adelantan. La Artillería aporta fuego desde retaguardia: no puede moverse ni aporta Valor a los puestos." },
        },
      },
      {
        name: "Tomar y defender",
        hero: "heroe-centinela",
        plan: "Los Exploradores se adelantan para disputar puestos. Los Hostigadores llegan después para sostenerlos con el apoyo del Centinela.",
        builds: {
          70: { units: [["hostigadores", 4], ["explorador", 2], ["bastion", 2]], supportPlan: "Los Bastiones refuerzan la defensa de los puestos conquistados." },
          150: { units: [["hostigadores", 7], ["explorador", 5], ["bastion", 4], ["vehiculo-ligero", 2]], supportPlan: "Los Bastiones refuerzan la defensa y los Vehículos ligeros aportan fuego y Transporte. Los vehículos no aportan Valor a los puestos." },
          200: { units: [["hostigadores", 8], ["explorador", 5], ["bastion", 4], ["vehiculo-ligero", 3], ["armas-pesadas", 3]], supportPlan: "Los Bastiones refuerzan la defensa y los Vehículos ligeros aportan fuego y Transporte. Coloca Armas Pesadas a 6″ o menos de tus tiradores para aprovechar Fuego de apoyo. Los vehículos y Armas Pesadas no aportan Valor a los puestos." },
        },
      },
    ],
  },
  { id: "assault", label: "Asalto", icon: "asaltante", description: "Avanza hacia los puestos y pelea de cerca.",
    variants: [
      {
        name: "Primera línea",
        hero: "heroe-gran-caudillo",
        plan: "Los Infantes avanzan por el centro y aprovechan la mejora a las cargas de Soldados del Gran Caudillo. Los Asaltantes usan su movilidad para atacar desde otro ángulo o disputar un puesto.",
        builds: {
          70: { units: [["infantes", 5], ["asaltante", 1], ["paladin", 1]], supportPlan: "El Paladín puede atraer a un enemigo con Cadena para atacarlo de cerca. La mejora del Caudillo solo afecta a Soldados." },
          150: { units: [["infantes", 6], ["asaltante", 4], ["paladin", 4], ["monstruo", 1]], supportPlan: "Los Paladines refuerzan el frente y el Monstruo abre paso. El Monstruo no aporta Valor a los puestos; la mejora del Caudillo solo afecta a Soldados." },
          200: { units: [["infantes", 8], ["asaltante", 5], ["paladin", 4], ["monstruo", 2], ["soporte", 2]], supportPlan: "Los Paladines refuerzan el frente, los Monstruos abren paso y los Soportes recuperan Vidas de aliados cercanos. Los Monstruos no aportan Valor a los puestos; la mejora del Caudillo solo afecta a Soldados." },
        },
      },
      {
        name: "Acero en marcha",
        hero: "heroe-maestro-de-esgrima",
        plan: "Infantes y Paladines avanzan hacia los puestos. El Maestro mejora su Defensa frente al disparo porque no tienen arma a distancia. Usa a los Paladines para los enfrentamientos más duros.",
        builds: {
          70: { units: [["infantes", 3], ["paladin", 2], ["soporte", 1]], supportPlan: "El Soporte puede recuperar Vidas del Maestro o de otra unidad cercana." },
          150: { units: [["infantes", 6], ["paladin", 4], ["soporte", 2], ["monstruo", 2]], supportPlan: "Los Soportes recuperan Vidas y los Monstruos también aprovechan la protección del Maestro frente al disparo. Los Monstruos no aportan Valor a los puestos." },
          200: { units: [["infantes", 7], ["paladin", 5], ["soporte", 2], ["monstruo", 3], ["asaltante", 2]], supportPlan: "Los Soportes recuperan Vidas y los Monstruos abren paso, aunque no aportan Valor a los puestos. Los Asaltantes buscan flancos; como llevan arma a distancia, no reciben la mejora de Defensa del Maestro." },
        },
      },
    ],
  },
  { id: "vehicles", label: "Vehículos", icon: "vehiculo-ligero", description: "Blindados y una tropa para conquistar puestos.",
    variants: [
      {
        name: "Convoy de apoyo",
        hero: "heroe-centinela",
        plan: "Los Vehículos ligeros aportan fuego y pueden desplegar tropas con Transporte. Los Hostigadores y el Centinela se encargan de los puestos: los vehículos no aportan Valor a su control y actúan individualmente.",
        builds: {
          70: { units: [["vehiculo-ligero", 2], ["hostigadores", 5], ["soporte", 1]], supportPlan: "El Soporte puede reparar un vehículo o recuperar Vidas de otra unidad cercana; también aporta Valor a los puestos." },
          150: { units: [["vehiculo-ligero", 3], ["hostigadores", 9], ["soporte", 2], ["vehiculo-pesado", 2]], supportPlan: "Los Vehículos pesados refuerzan el fuego y los Soportes pueden reparar los blindados. Los Soportes también aportan Valor a los puestos." },
          200: { units: [["vehiculo-ligero", 3], ["hostigadores", 8], ["soporte", 2], ["vehiculo-pesado", 3], ["infantes", 5]], supportPlan: "Los Vehículos pesados refuerzan el fuego y los Soportes reparan a los aliados. Los Infantes pueden salir con Transporte y disputar puestos de cerca. Tanto Infantes como Soportes aportan Valor a los puestos." },
        },
      },
      {
        name: "Columna blindada",
        hero: "heroe-centinela",
        plan: "Los Vehículos pesados cubren el avance con sus armas. Protege a los Hostigadores y al Centinela: aportan Valor a los puestos. Los vehículos siempre actúan individualmente.",
        builds: {
          70: { units: [["vehiculo-pesado", 1], ["hostigadores", 5], ["vehiculo-ligero", 1]], supportPlan: "El Vehículo ligero añade movilidad y Transporte para desplegar tropas." },
          150: { units: [["vehiculo-pesado", 3], ["hostigadores", 8], ["vehiculo-ligero", 1], ["bastion", 2]], supportPlan: "El Vehículo ligero facilita el despliegue con Transporte. Los Bastiones acompañan a los Hostigadores y también aportan Valor a los puestos." },
          200: { units: [["vehiculo-pesado", 2], ["hostigadores", 6], ["vehiculo-ligero", 3], ["bastion", 3], ["titan", 1]], supportPlan: "El Titán concentra el fuego y los Vehículos ligeros facilitan el despliegue con Transporte. Conserva a los Hostigadores y Bastiones para conquistar puestos: el Titán tampoco aporta Valor a su control." },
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
  if (total > budget || heroes.length !== 1 || heroes[0].count !== 1 || heroes[0].unit.habilidad === 'Todo para uno') return null
  const scoresHeavy = heroes[0].unit.habilidad === 'Victoria sobre ruedas'
  const scoringCount = units.reduce((n, { unit, count }) => {
    const role = (unit.rol || '').split(',').at(-1).trim()
    return n + ((role !== 'Fuego pesado' && (role !== 'Pesado' || scoresHeavy)) ? count : 0)
  }, 0)
  if (scoringCount < 2) return null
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

import { getWeaponAbilityId, WEAPON_ABILITY_IDS as W } from '../../utils/weaponAbilities.js'

/**
 * Motor de tiradas del simulador. Resuelve UN ataque (o una Habilidad que hace
 * daño) siguiendo la Secuencia de ataque del reglamento:
 * dados de ataque → impactos → Defensa → Vidas.
 *
 * No sabe nada de React ni del catálogo: recibe números y devuelve cada dado
 * tirado, para que la página pueda animarlos o repetir la tirada miles de veces.
 */

// ─── Azar ─────────────────────────────────────────────────────────────────
/** Generador con semilla: la previsión da siempre el mismo número para la misma pareja. */
export const seededRng = (seed = 1) => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const die = (rng, sides = 6) => 1 + Math.floor(rng() * sides)

// ─── Lectura de valores de la ficha ───────────────────────────────────────
/** "4D" → 4 dados fijos; "1D6+3" → un D6 más 3 dados; "2D6" → dos D6 dados. */
export const parseAttacks = (value) => {
  const match = /^(\d+)\s*D\s*(\d+)?\s*(?:\+\s*(\d+))?$/i.exec(String(value || '').trim())
  if (!match) return null
  const count = Number(match[1])
  const sides = match[2] ? Number(match[2]) : 0
  const bonus = match[3] ? Number(match[3]) : 0
  return sides ? { fixed: bonus, rolls: count, sides } : { fixed: count, rolls: 0, sides: 0 }
}

/** "4+" → 4. Devuelve null si no es un valor de dado ("—"). */
export const parseTarget = (value) => {
  const match = /^(\d)\s*\+$/.exec(String(value || '').trim())
  return match ? Number(match[1]) : null
}

/** Ningún valor queda mejor que 2+ ni peor que 6+ (Modificadores · Límites). */
const clampTarget = (value) => Math.min(6, Math.max(2, value))

/** Dados que tira un arma: cada miniatura de la escuadra aporta los suyos. */
export const attackDiceRange = (attacks, minis, bonusDice = 0) => {
  const spec = parseAttacks(attacks)
  if (!spec) return { min: 0, max: 0 }
  return {
    min: (spec.fixed + spec.rolls) * minis + bonusDice,
    max: (spec.fixed + spec.rolls * spec.sides) * minis + bonusDice,
  }
}

const rollDiceCount = (spec, minis, rng) => {
  let total = 0
  for (let mini = 0; mini < minis; mini += 1) {
    total += spec.fixed
    for (let i = 0; i < spec.rolls; i += 1) total += die(rng, spec.sides)
  }
  return total
}

// ─── Defensa ──────────────────────────────────────────────────────────────
const NO_COVER_ROLES = new Set(['criatura', 'blindado'])
const plain = (value) => String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()

/** Las unidades de rol Criatura y Blindado nunca reciben cobertura. */
export const canTakeCover = (roles = []) => !roles.some((role) => NO_COVER_ROLES.has(plain(role)))

/**
 * Defensa que necesita el objetivo contra un impacto normal, con la cobertura
 * y Perforante aplicados.
 */
export const defenseTarget = ({ defense, cover = false, roles = [], piercing = false, ignoresCover = false }) => {
  let target = defense
  if (cover && !ignoresCover && canTakeCover(roles)) target -= 1
  if (piercing) target += 1
  return clampTarget(target)
}

/**
 * Tira la Defensa: un dado por cada impacto, todos a la vez, y después se
 * reparten como en la mesa. Un 6 puede parar un crítico; los demás éxitos solo
 * paran impactos normales. Los 6 que sobran también paran impactos normales.
 * Un impacto de Golpe crítico no se puede bloquear y no da dado.
 *
 * Devuelve los dados en el orden en que salieron y, para cada impacto, el dado
 * que lo para (`blockedBy`, índice en `dice`) o null si entra.
 */
const rollDefense = (hits, target, rng, { reroll = false } = {}) => {
  const blockable = hits.filter((hit) => !hit.unblockable)
  const dice = blockable.map(() => {
    const value = die(rng)
    return { value, success: value >= target, six: value === 6, used: false, rerolledFrom: null }
  })
  // Repetir un dado de Defensa: se vuelve a tirar un fallo, si lo hay.
  if (reroll) {
    const failed = dice.find((entry) => !entry.success)
    if (failed) {
      failed.rerolledFrom = failed.value
      failed.value = die(rng)
      failed.success = failed.value >= target
      failed.six = failed.value === 6
    }
  }

  const outcome = hits.map((hit) => ({ value: hit.value ?? null, crit: hit.crit, unblockable: Boolean(hit.unblockable), blockedBy: null }))
  const take = (wanted) => {
    const index = dice.findIndex((entry) => !entry.used && wanted(entry))
    if (index >= 0) dice[index].used = true
    return index >= 0 ? index : null
  }
  // Primero los críticos, que solo admiten un 6; después los normales, gastando
  // antes los éxitos que no son 6.
  outcome.filter((hit) => hit.crit && !hit.unblockable).forEach((hit) => { hit.blockedBy = take((entry) => entry.six) })
  outcome.filter((hit) => !hit.crit).forEach((hit) => {
    hit.blockedBy = take((entry) => entry.success && !entry.six) ?? take((entry) => entry.success)
  })

  const blocked = outcome.filter((hit) => hit.blockedBy !== null).length
  return { dice, outcome, blocked, wounds: hits.length - blocked }
}

/** Vidas que le quedan en total a una unidad: como mucho una miniatura está herida. */
export const livesPool = (defender) => (defender.minis - 1) * defender.lives + (defender.woundedLives ?? defender.lives)

/**
 * Reparte las Vidas perdidas entre las miniaturas: primero cae la que ya estaba
 * herida y después las demás, una a una. `after` es cómo queda la unidad.
 */
export const applyWounds = (wounds, defender) => {
  const wounded = defender.woundedLives ?? defender.lives
  const totalLives = livesPool(defender)
  const lost = Math.min(wounds, totalLives)
  let minisLost = 0
  let nextWounded = wounded - lost
  if (lost >= wounded) {
    const rest = lost - wounded
    minisLost = Math.min(defender.minis, 1 + Math.floor(rest / defender.lives))
    nextWounded = defender.lives - (rest % defender.lives)
  }
  return {
    lost,
    totalLives,
    remaining: totalLives - lost,
    minisLost,
    destroyed: lost >= totalLives,
    after: { minis: defender.minis - minisLost, woundedLives: lost >= totalLives ? 0 : nextWounded },
  }
}

// ─── Ataque con arma ──────────────────────────────────────────────────────
/** Ids de las habilidades de un arma. Con `useAbilities` a false el arma ataca "a pelo". */
export const weaponAbilityIds = (weapon, useAbilities = true) =>
  new Set(useAbilities ? (weapon?.habilidades_arma || []).map(getWeaponAbilityId).filter(Boolean) : [])

/**
 * Resuelve un ataque con arma.
 *
 * attacker: { minis, weapon }                 weapon = arma de la ficha
 * defender: { minis, lives, defense, roles }  defense = número (4 para "4+")
 * options:  { useAbilities, stationary, halfRange, cover, extraDice, ignoreCover, defenseReroll }
 *           (las tres últimas vienen de la Pasiva de un Héroe)
 */
export const resolveWeaponAttack = ({ attacker, defender, options = {} }, rng = Math.random) => {
  const {
    useAbilities = true, stationary = true, halfRange = false, cover = false,
    extraDice = 0, ignoreCover = false, defenseReroll = false,
  } = options
  const ids = weaponAbilityIds(attacker.weapon, useAbilities)
  const spec = parseAttacks(attacker.weapon.ataques)
  const direct = ids.has(W.direct) || parseTarget(attacker.weapon.precision) === null
  const precision = direct ? null : clampTarget(parseTarget(attacker.weapon.precision))

  // Pesada y Disparo certero añaden un dado al ataque conjunto, no uno por miniatura.
  let bonusDice = extraDice
  if (ids.has(W.heavy) && stationary) bonusDice += 1
  if (ids.has(W.preciseShot) && halfRange) bonusDice += 1

  const attackDice = []
  const rollOne = (source) => {
    if (direct) {
      attackDice.push({ value: null, hit: true, crit: false, source, discarded: false })
      return
    }
    let value = die(rng)
    let hit = value >= precision
    if (!hit && ids.has(W.relentless)) {
      // Implacable: el fallo se retira y se vuelve a tirar una sola vez.
      attackDice.push({ value, hit: false, crit: false, source, discarded: true })
      value = die(rng)
      hit = value >= precision
      attackDice.push({ value, hit, crit: hit && value === 6, source: 'reroll', discarded: false })
    } else {
      attackDice.push({ value, hit, crit: hit && value === 6, source, discarded: false })
    }
    // Ráfaga: cada impacto con un 6 añade un dado más, que también puede encadenar.
    if (hit && value === 6 && ids.has(W.burst)) rollOne('burst')
  }

  const baseDice = rollDiceCount(spec, attacker.minis, rng) + bonusDice
  for (let i = 0; i < baseDice; i += 1) rollOne('base')

  const hits = attackDice
    .filter((entry) => entry.hit && !entry.discarded)
    .map((entry) => ({ value: entry.value, crit: entry.crit, unblockable: entry.crit && ids.has(W.criticalHit) }))

  const target = defenseTarget({
    defense: defender.defense,
    cover,
    roles: defender.roles,
    piercing: ids.has(W.piercing),
    ignoresCover: ids.has(W.sure) || ignoreCover,
  })
  const defense = rollDefense(hits, target, rng, { reroll: defenseReroll })
  const wounds = defense.wounds

  return {
    kind: 'weapon',
    baseDice,
    bonusDice,
    attackDice,
    hits: hits.length,
    crits: hits.filter((hit) => hit.crit).length,
    defenseTarget: target,
    defenseDice: defense.dice,
    outcome: defense.outcome,
    blocked: defense.blocked,
    wounds,
    ...applyWounds(wounds, defender),
  }
}

// ─── Habilidades que hacen daño ───────────────────────────────────────────
/**
 * Lee del texto de una Habilidad cuánto daño hace. Se saca del propio texto de
 * la ficha para que, al cambiar un número allí, el simulador cambie solo.
 *
 * Devuelve null si la Habilidad no hace daño.
 */
export const readAbilityDamage = (text) => {
  const source = String(text || '')
  const notes = {
    inCombat: /^\s*en combate\b/i.test(source),
    // "cada unidad enemiga", "todas las unidades", "cada unidad dentro de ese puesto"…
    multiTarget: /\b(cada unidad|todas las unidades)\b/i.test(source),
    hitsAllies: /aliada o enemiga/i.test(source),
  }

  const direct = /(\d+)\s+impactos?\s+directos?\s+salvables?(\s+por cada miniatura)?/i.exec(source)
  if (direct) {
    return { type: 'directHits', amount: Number(direct[1]), perMini: Boolean(direct[2]), ...notes }
  }

  // "…una unidad enemiga… pierde 1D3 Vidas por cada miniatura, sin salvación".
  // Se exige que hable de un enemigo: Escudo humano quita la Vida a un aliado.
  const lost = /enemiga[^.]*?pierde\s+(\d+D\d+|\d+)\s+Vidas?(\s+por cada miniatura)?,\s*sin salvaci[oó]n/i.exec(source)
  if (lost) {
    const self = /esta unidad pierde\s+(\d+)\s+Vidas?(\s+por cada miniatura)?/i.exec(source)
    return {
      type: 'lostLives',
      amount: lost[1].toUpperCase(),
      perMini: Boolean(lost[2]),
      selfLoss: self ? { amount: Number(self[1]), perMini: Boolean(self[2]) } : null,
      ...notes,
    }
  }
  return null
}

const rollAmount = (amount, rng) => {
  const match = /^(\d+)D(\d+)$/.exec(String(amount))
  if (!match) return Number(amount)
  let total = 0
  for (let i = 0; i < Number(match[1]); i += 1) total += die(rng, Number(match[2]))
  return total
}

export const abilityAmountRange = (damage, minis) => {
  const times = damage.perMini ? minis : 1
  const match = /^(\d+)D(\d+)$/.exec(String(damage.amount))
  if (!match) return { min: Number(damage.amount) * times, max: Number(damage.amount) * times }
  return { min: Number(match[1]) * times, max: Number(match[1]) * Number(match[2]) * times }
}

/**
 * Resuelve una Habilidad contra un objetivo.
 * Los impactos directos no tiran Precisión, así que nunca son críticos.
 */
export const resolveAbility = ({ attacker, defender, damage, options = {} }, rng = Math.random) => {
  const { cover = false, defenseReroll = false } = options
  const times = damage.perMini ? attacker.minis : 1

  if (damage.type === 'directHits') {
    const hits = Array.from({ length: damage.amount * times }, () => ({ crit: false, unblockable: false }))
    const target = defenseTarget({ defense: defender.defense, cover, roles: defender.roles })
    const defense = rollDefense(hits, target, rng, { reroll: defenseReroll })
    const wounds = defense.wounds
    return {
      kind: 'directHits',
      attackDice: hits.map(() => ({ value: null, hit: true, crit: false, source: 'base', discarded: false })),
      hits: hits.length,
      crits: 0,
      defenseTarget: target,
      defenseDice: defense.dice,
      outcome: defense.outcome,
      blocked: defense.blocked,
      wounds,
      selfLoss: 0,
      ...applyWounds(wounds, defender),
    }
  }

  // Vidas que se pierden sin tirada de Defensa.
  const lossDice = []
  let wounds = 0
  for (let i = 0; i < times; i += 1) {
    const value = rollAmount(damage.amount, rng)
    lossDice.push({ value })
    wounds += value
  }
  const selfLoss = damage.selfLoss ? damage.selfLoss.amount * (damage.selfLoss.perMini ? attacker.minis : 1) : 0
  return {
    kind: 'lostLives',
    attackDice: [],
    lossDice,
    hits: 0,
    crits: 0,
    defenseTarget: null,
    defenseDice: [],
    outcome: [],
    blocked: 0,
    wounds,
    selfLoss,
    ...applyWounds(wounds, defender),
  }
}

// ─── Previsión ────────────────────────────────────────────────────────────
/**
 * Repite la tirada muchas veces y resume qué cabe esperar.
 * `resolve(rng)` es cualquiera de las dos funciones de arriba ya configurada.
 */
export const forecast = (resolve, { trials = 20000, seed = 20261218 } = {}) => {
  const rng = seededRng(seed)
  let sum = 0
  let any = 0
  let kills = 0
  let minis = 0
  let totalLives = 0
  const counts = []
  for (let i = 0; i < trials; i += 1) {
    const result = resolve(rng)
    totalLives = result.totalLives
    sum += result.lost
    if (result.lost > 0) any += 1
    if (result.destroyed) kills += 1
    minis += result.minisLost
    counts[result.lost] = (counts[result.lost] || 0) + 1
  }
  const distribution = Array.from({ length: totalLives + 1 }, (_, lost) => (counts[lost] || 0) / trials)
  return {
    average: sum / trials,
    anyDamage: any / trials,
    destroy: kills / trials,
    minisLost: minis / trials,
    totalLives,
    distribution,
  }
}

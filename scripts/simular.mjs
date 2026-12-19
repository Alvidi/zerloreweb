#!/usr/bin/env node
/**
 * Simulador de ataques de ZeroLore por línea de comandos.
 *
 * Usa el mismo motor y los mismos datos que la página «Simulación», así que lo
 * que dice aquí es lo que sale en la web. Sirve para revisar el balance sin
 * abrir el navegador.
 *
 *   node scripts/simular.mjs bastion infantes                 un ataque: previsión
 *   node scripts/simular.mjs bastion infantes --tirar         además, una tirada con sus dados
 *   node scripts/simular.mjs --habilidades                    cada Habilidad contra el ataque de su unidad
 *   node scripts/simular.mjs --tabla disparo                  todas las unidades contra todas
 *   node scripts/simular.mjs --lista                          ids de unidades y héroes
 *
 * Opciones de un ataque:
 *   --modo disparo|cac|habilidad   (por defecto, disparo si tiene; si no, cac)
 *   --minis N        miniaturas del atacante        --def-minis N   miniaturas del defensor
 *   --herida N       Vidas de la miniatura herida del defensor
 *   --cobertura      el defensor está en cobertura
 *   --movido         el atacante se ha movido (sin Pesada)
 *   --media          objetivo a media distancia (Disparo certero)
 *   --sin-cargar     no ha cargado (Furia de la manada)
 *   --sin-armas      sin habilidades de arma
 *   --heroe ID       Héroe del atacante             --def-heroe ID  Héroe del defensor
 *   --tiradas N      repeticiones de la previsión (20000)
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import {
  forecast, parseTarget, readAbilityDamage, resolveAbility, resolveWeaponAttack,
} from '../src/features/simulator/combatEngine.js'
import { attackerPassive, defenderPassive } from '../src/features/simulator/heroPassives.js'
import { resolveUnitSpecialtyDescription } from '../src/utils/unitSpecialties.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const load = (file) => JSON.parse(readFileSync(join(root, 'src/data/catalog', file), 'utf8'))
const UNIDADES = load('catalogo.json').unidades
const HEROES = load('heroes.json').heroes
const TODAS = [...UNIDADES, ...HEROES]
const esHeroe = (id) => id.startsWith('heroe-')

const plain = (value) => String(value).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
/** Acepta el id exacto, el id sin "heroe-" o el principio del nombre. */
const buscar = (texto) => {
  const key = plain(texto)
  const hit = TODAS.find((u) => u.id === key)
    || TODAS.find((u) => u.id === `heroe-${key}`)
    || TODAS.find((u) => plain(u.nombre) === key.replace(/-/g, ' '))
    || TODAS.find((u) => plain(u.nombre).startsWith(key.replace(/-/g, ' ')))
    || TODAS.find((u) => plain(u.nombre).includes(key.replace(/-/g, ' ')))
  if (!hit) {
    console.error(`No conozco la unidad «${texto}». Usa --lista para ver los ids.`)
    process.exit(1)
  }
  return hit
}

const roles = (u) => u.rol.split(',').map((r) => r.trim()).filter((r) => plain(r) !== 'heroe')
const textoHabilidad = (u) => (esHeroe(u.id) ? u.habilidad_descripcion || '' : resolveUnitSpecialtyDescription(u.habilidad))
const MODOS = { disparo: 'disparo', cac: 'cuerpo_a_cuerpo', cuerpo_a_cuerpo: 'cuerpo_a_cuerpo', habilidad: 'habilidad' }

/** Prepara una tirada. Devuelve null si ese ataque no existe (sin arma o sin daño). */
export const preparar = ({
  atacante, defensor, modo, minis = 1, defMinis = 1, herida, cobertura = false, movido = false,
  media = false, cargado = true, armas = true, heroe = '', defHeroe = '',
}) => {
  const perfilDefensor = {
    minis: defMinis,
    lives: Number(defensor.perfil.vidas),
    woundedLives: herida ?? Number(defensor.perfil.vidas),
    defense: parseTarget(defensor.perfil.defensa),
    roles: roles(defensor),
  }
  const heroeAtaque = esHeroe(atacante.id) ? atacante.id : heroe
  const heroeDefensa = esHeroe(defensor.id) ? defensor.id : defHeroe
  const mejora = modo === 'habilidad' ? null : attackerPassive({ heroId: heroeAtaque, roles: roles(atacante), mode: modo, charged: cargado })
  const proteccion = defenderPassive({ heroId: heroeDefensa, roles: roles(defensor), mode: modo })
  const options = {
    useAbilities: armas,
    stationary: !movido,
    halfRange: media,
    cover: cobertura,
    extraDice: mejora?.extraDice || 0,
    ignoreCover: Boolean(mejora?.ignoreCover),
    defenseReroll: Boolean(proteccion?.defenseReroll),
  }
  if (modo === 'habilidad') {
    const damage = readAbilityDamage(textoHabilidad(atacante))
    if (!damage) return null
    return (rng) => resolveAbility({ attacker: { minis }, defender: perfilDefensor, damage, options }, rng)
  }
  const weapon = atacante.armas[modo]
  if (!weapon) return null
  return (rng) => resolveWeaponAttack({ attacker: { minis, weapon }, defender: perfilDefensor, options }, rng)
}

// ─── Salida ───────────────────────────────────────────────────────────────
const n1 = (value) => value.toFixed(1).replace('.', ',')
const pct = (value) => `${Math.round(value * 100)}%`.padStart(4)
const col = (text, width) => String(text).padEnd(width)

const args = process.argv.slice(2)
const flag = (name) => args.includes(`--${name}`)
const opt = (name, fallback) => {
  const index = args.indexOf(`--${name}`)
  return index >= 0 && args[index + 1] !== undefined ? args[index + 1] : fallback
}
const VALUE_OPTS = new Set(['modo', 'minis', 'def-minis', 'herida', 'heroe', 'def-heroe', 'tiradas', 'tabla'])
const libres = args.filter((arg, index) => !arg.startsWith('--') && !VALUE_OPTS.has(String(args[index - 1]).slice(2)))
const tiradas = Number(opt('tiradas', 20000))

if (flag('lista')) {
  console.log('UNIDADES')
  UNIDADES.forEach((u) => console.log(`  ${col(u.id, 18)} ${col(u.nombre, 16)} ${u.rol}`))
  console.log('HÉROES')
  HEROES.forEach((u) => console.log(`  ${col(u.id, 22)} ${col(u.nombre, 16)} ${u.rol}`))
  process.exit(0)
}

if (flag('habilidades')) {
  // La regla de diseño: la Habilidad no debe ser «el ataque, pero mejor».
  const blanco = buscar(opt('contra', 'infantes'))
  console.log(`Vidas de media contra ${blanco.nombre} (1 miniatura). Una Habilidad que afecta a varias unidades se cuenta contra una sola.\n`)
  console.log(`${col('Unidad', 16)}${col('Habilidad', 18)}${col('Habilidad', 11)}${col('Disparo', 9)}${col('C. a c.', 9)}`)
  TODAS.forEach((u) => {
    const run = (modo) => {
      const resolve = preparar({ atacante: u, defensor: blanco, modo, defMinis: 1 })
      return resolve ? n1(forecast(resolve, { trials: tiradas }).average) : '—'
    }
    const hab = run('habilidad')
    if (hab === '—') return
    console.log(`${col(u.nombre, 16)}${col(u.habilidad, 18)}${col(hab, 11)}${col(run('disparo'), 9)}${col(run('cuerpo_a_cuerpo'), 9)}`)
  })
  process.exit(0)
}

if (flag('tabla')) {
  const modo = MODOS[opt('tabla', 'disparo')] || 'disparo'
  console.log(`Vidas de media por ataque (${modo.replace(/_/g, ' ')}), una miniatura contra una. Filas: atacante. Columnas: defensor.\n`)
  const corto = (u) => u.nombre.replace(/^El |^La /, '').slice(0, 6)
  console.log(col('', 15) + TODAS.map((u) => col(corto(u), 7)).join(''))
  TODAS.forEach((a) => {
    if (!preparar({ atacante: a, defensor: TODAS[0], modo })) return
    const fila = TODAS.map((d) => col(n1(forecast(preparar({ atacante: a, defensor: d, modo }), { trials: Math.min(tiradas, 6000) }).average), 7))
    console.log(col(a.nombre.slice(0, 14), 15) + fila.join(''))
  })
  process.exit(0)
}

if (libres.length < 2) {
  console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('*/')[0].replace(/^#!.*\n\/\*\*\n?/, '').replace(/^ \* ?/gm, ''))
  process.exit(libres.length ? 1 : 0)
}

const atacante = buscar(libres[0])
const defensor = buscar(libres[1])
const modo = MODOS[opt('modo', atacante.armas.disparo ? 'disparo' : 'cac')]
if (!modo) {
  console.error('El modo es disparo, cac o habilidad.')
  process.exit(1)
}
const config = {
  atacante,
  defensor,
  modo,
  minis: Number(opt('minis', 1)),
  defMinis: Number(opt('def-minis', 1)),
  herida: opt('herida') === undefined ? undefined : Number(opt('herida')),
  cobertura: flag('cobertura'),
  movido: flag('movido'),
  media: flag('media'),
  cargado: !flag('sin-cargar'),
  armas: !flag('sin-armas'),
  heroe: opt('heroe') ? buscar(opt('heroe')).id : '',
  defHeroe: opt('def-heroe') ? buscar(opt('def-heroe')).id : '',
}
const resolve = preparar(config)
if (!resolve) {
  console.log(modo === 'habilidad'
    ? `La Habilidad de ${atacante.nombre} (${atacante.habilidad}) no hace daño.`
    : `${atacante.nombre} no tiene arma para ese ataque.`)
  process.exit(0)
}

const f = forecast(resolve, { trials: tiradas })
const arma = modo === 'habilidad' ? atacante.habilidad : `${atacante.armas[modo].ataques} a ${atacante.armas[modo].precision}${atacante.armas[modo].habilidades_arma.length ? `, ${atacante.armas[modo].habilidades_arma.join(' y ')}` : ''}`
console.log(`${atacante.nombre}${config.minis > 1 ? ` ×${config.minis}` : ''} → ${defensor.nombre}${config.defMinis > 1 ? ` ×${config.defMinis}` : ''}  ·  ${modo.replace(/_/g, ' ')} (${arma})`)
console.log(`  Vidas de media:      ${n1(f.average)} de ${f.totalLives}`)
console.log(`  Hacer daño:         ${pct(f.anyDamage)}`)
console.log(`  Destruir la unidad: ${pct(f.destroy)}`)
if (config.defMinis > 1) console.log(`  Miniaturas que caen: ${n1(f.minisLost)} de media`)
console.log('  Reparto: ' + f.distribution.map((p, vidas) => (p >= 0.005 ? `${vidas}→${Math.round(p * 100)}%` : null)).filter(Boolean).join('  '))

if (flag('tirar')) {
  const r = resolve(Math.random)
  console.log('\nUna tirada:')
  if (r.kind === 'lostLives') {
    console.log(`  Quita ${r.lossDice.map((d) => d.value).join(' + ')} = ${r.wounds} Vidas, sin Defensa.`)
  } else {
    const cara = (d) => (d.value === null ? '★' : `${d.value}${d.discarded ? '↻' : ''}`)
    if (r.kind === 'weapon') console.log(`  Ataque:  ${r.attackDice.map(cara).join(' ')}  →  ${r.hits} impactos (${r.crits} críticos)`)
    else console.log(`  ${r.hits} impactos directos`)
    console.log(`  Defensa (${r.defenseTarget}+): ${r.defenseDice.map((d) => d.value).join(' ') || '—'}  →  para ${r.blocked}`)
  }
  console.log(`  Resultado: −${r.lost} Vidas${r.destroyed ? ', unidad destruida' : `, quedan ${r.remaining}`}.`)
}

import { useEffect, useRef, useState } from 'react'
import './Simulacion.css'
import { HEROES, UNIDADES, getUnidad, isHeroe } from '../features/generator/catalogUtils.js'
import { getUnitClassBadgeSrc, getUnitClassToken } from '../features/generator/unitTypeBadges.js'
import { resolveUnitSpecialtyDescription } from '../utils/unitSpecialties.js'
import { getAbilityDescription } from '../utils/abilities.js'
import { splitRoles } from '../utils/roleAbilities.js'
import { getWeaponAbilityId, WEAPON_ABILITY_IDS as W } from '../utils/weaponAbilities.js'
import {
  abilityAmountRange, attackDiceRange, canTakeCover, defenseTarget, forecast, parseTarget,
  readAbilityDamage, resolveAbility, resolveWeaponAttack, weaponAbilityIds,
} from '../features/simulator/combatEngine.js'

const MODES = [
  { id: 'disparo', label: 'Disparo' },
  { id: 'cuerpo_a_cuerpo', label: 'Cuerpo a cuerpo' },
  { id: 'habilidad', label: 'Habilidad' },
]

const num = (value, digits = 1) => value.toLocaleString('es-ES', { minimumFractionDigits: digits, maximumFractionDigits: digits })
const pct = (value) => `${Math.round(value * 100)}%`
const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`

/**
 * Cómo queda una escuadra tras perder Vidas: se elimina una miniatura antes de
 * pasar a la siguiente, así que como mucho queda una herida.
 * Devuelve las Vidas de cada miniatura (0 = eliminada).
 */
const squadAfter = (lost, lives, minis) => {
  const dead = Math.min(minis, Math.floor(lost / lives))
  const wounded = dead < minis ? lost % lives : 0
  return Array.from({ length: minis }, (_, index) => {
    if (index < dead) return 0
    if (index === dead && wounded) return lives - wounded
    return lives
  })
}

/** "Mueren 2 miniaturas. De las 10 que quedan, una está herida con 1 Vida." */
const squadSummary = (state, lives) => {
  const dead = state.filter((value) => value === 0).length
  const alive = state.length - dead
  const hurt = state.find((value) => value > 0 && value < lives)
  if (!alive) return 'Mueren todas las miniaturas.'
  const wound = hurt ? `herida con ${plural(hurt, 'Vida', 'Vidas')}` : ''
  if (!dead) return hurt ? `No muere ninguna miniatura. Una queda ${wound}.` : 'No muere ninguna miniatura.'
  const fallen = dead === 1 ? 'Muere 1 miniatura.' : `Mueren ${dead} miniaturas.`
  if (alive === 1) return `${fallen} La que queda está ${hurt ? wound : 'intacta'}.`
  return hurt
    ? `${fallen} De las ${alive} que quedan, una está ${wound}.`
    : `${fallen} Las ${alive} que quedan están intactas.`
}

const maxMinis = (unidad) => Number(unidad?.perfil?.escuadra) || 1
const abilityText = (unidad) => (isHeroe(unidad.id)
  ? unidad.habilidad_descripcion || ''
  : resolveUnitSpecialtyDescription(unidad.habilidad))
const ownRoles = (unidad) => splitRoles(unidad.rol).filter((role) => role.toLowerCase() !== 'héroe')
/** Con qué puede atacar: sin arma a distancia no hay Disparo; sin daño no hay Habilidad. */
const canUseMode = (unidad, mode) => (mode === 'habilidad'
  ? Boolean(readAbilityDamage(abilityText(unidad)))
  : Boolean(unidad.armas[mode]))
const usableMode = (unidad, mode) => (canUseMode(unidad, mode)
  ? mode
  : unidad.armas.disparo ? 'disparo' : 'cuerpo_a_cuerpo')
const classColor = (unidad) => `var(--class-${getUnitClassToken(unidad.id) || 'heroe'})`

/**
 * La previsión tarda unas decenas de milisegundos: se guarda por pareja para no
 * repetirla en cada repintado (la animación de dados repinta varias veces).
 */
const FORECASTS = new Map()
const forecastFor = (key, resolve) => {
  if (!FORECASTS.has(key)) {
    if (FORECASTS.size > 200) FORECASTS.clear()
    FORECASTS.set(key, forecast(resolve))
  }
  return FORECASTS.get(key)
}

/** Los temporizadores de la animación se acortan si el usuario pide menos movimiento. */
const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// ─── Dados ────────────────────────────────────────────────────────────────
const PIPS = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 26], [72, 26], [28, 50], [72, 50], [28, 74], [72, 74]],
}

function Die({ value, tone, rolling, index = 0, badge, title, out = false, cancelled = false }) {
  return (
    <span
      className={`sim-die sim-die-${tone}${rolling ? ' is-rolling' : ''}${out ? ' is-out' : ''}${cancelled ? ' is-cancelled' : ''}`}
      style={{ '--i': index }}
      title={title}
    >
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <rect x="6" y="6" width="88" height="88" rx="18" className="sim-die-face" />
        {rolling || !value
          ? <path className="sim-die-mark" d={rolling ? 'M50 30v40M30 50h40' : 'M56 16 30 54h18l-6 30 28-40H52z'} />
          : PIPS[value].map(([cx, cy]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="9" className="sim-die-pip" />)}
      </svg>
      {badge && !rolling ? <span className="sim-die-badge">{badge}</span> : null}
    </span>
  )
}

const attackDieProps = (entry) => {
  if (entry.value === null) return { tone: 'hit', title: 'Impacto directo' }
  if (entry.discarded) return { tone: 'discarded', badge: '↻', title: `${entry.value}: fallo, se vuelve a tirar (Implacable)` }
  const badge = entry.source === 'burst' ? '+' : entry.source === 'reroll' ? '↻' : null
  if (entry.crit) return { tone: 'crit', badge, title: '6: crítico' }
  if (entry.hit) return { tone: 'hit', badge, title: `${entry.value}: impacta` }
  return { tone: 'miss', badge, title: `${entry.value}: falla` }
}

const defenseDieProps = (entry) => {
  if (entry.six) return { tone: 'block-six', title: '6: bloquea, también un crítico' }
  if (entry.success) return { tone: 'block', title: `${entry.value}: bloquea` }
  return { tone: 'miss', title: `${entry.value}: no bloquea` }
}

// Pasos de la animación, en orden.
const PHASES = ['attackRoll', 'attackShown', 'extraRoll', 'extraShown', 'attackKeep', 'defenseRoll', 'defenseShown', 'defenseKeep', 'match', 'done']
const reached = (phase, step) => PHASES.indexOf(phase) >= PHASES.indexOf(step)

// ─── Panel de unidad ──────────────────────────────────────────────────────
function UnitPicker({ side, unidad, minis, onUnit, onMinis, children }) {
  const limit = maxMinis(unidad)
  const { perfil } = unidad
  return (
    <section className={`sim-panel sim-panel-${side}`} style={{ '--sim-tone': classColor(unidad) }}>
      <header className="sim-panel-head">
        <img src={getUnitClassBadgeSrc(unidad.id)} alt="" className="sim-panel-icon" />
        <div>
          <p className="sim-panel-side">{side === 'attacker' ? 'Atacante' : 'Defensor'}</p>
          <label className="sim-select">
            <span className="sr-only">{side === 'attacker' ? 'Unidad atacante' : 'Unidad defensora'}</span>
            <select value={unidad.id} onChange={(event) => onUnit(event.target.value)}>
              <optgroup label="Unidades">
                {UNIDADES.map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}
              </optgroup>
              <optgroup label="Héroes">
                {HEROES.map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}
              </optgroup>
            </select>
          </label>
        </div>
      </header>

      <dl className="sim-stats">
        <div><dt>Vidas</dt><dd>{perfil.vidas}{minis > 1 ? <small> × {minis}</small> : null}</dd></div>
        <div><dt>Defensa</dt><dd>{perfil.defensa}</dd></div>
        <div><dt>Rol</dt><dd className="sim-stat-text">{ownRoles(unidad).join(' ') || '—'}</dd></div>
      </dl>

      <div className="sim-row">
        <span className="sim-row-label">Miniaturas</span>
        {limit > 1 ? (
          <span className="sim-stepper">
            <button type="button" onClick={() => onMinis(minis - 1)} disabled={minis <= 1} aria-label="Quitar una miniatura">−</button>
            <output>{minis}</output>
            <button type="button" onClick={() => onMinis(minis + 1)} disabled={minis >= limit} aria-label="Añadir una miniatura">+</button>
            <small>máx. {limit}</small>
          </span>
        ) : (
          <span className="sim-row-note">1 · no forma escuadra</span>
        )}
      </div>

      {children}
    </section>
  )
}

function Toggle({ checked, onChange, disabled, children }) {
  return (
    <label className={`sim-toggle${disabled ? ' is-disabled' : ''}`}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
      <span>{children}</span>
    </label>
  )
}

// ─── Página ───────────────────────────────────────────────────────────────
function Simulacion() {
  const [attackerId, setAttackerId] = useState('bastion')
  const [defenderId, setDefenderId] = useState('infantes')
  const [attackerMinis, setAttackerMinis] = useState(1)
  const [defenderMinis, setDefenderMinis] = useState(3)
  const [mode, setMode] = useState('disparo')
  const [useAbilities, setUseAbilities] = useState(true)
  const [stationary, setStationary] = useState(true)
  const [halfRange, setHalfRange] = useState(false)
  const [cover, setCover] = useState(false)
  const [fight, setFight] = useState(null)
  const [abilityHint, setAbilityHint] = useState(false)
  const timers = useRef([])
  const rolls = useRef(0)
  const stageRef = useRef(null)

  const attacker = getUnidad(attackerId)
  const defender = getUnidad(defenderId)

  const clearTimers = () => {
    timers.current.forEach((id) => window.clearTimeout(id))
    timers.current = []
  }
  useEffect(() => clearTimers, [])

  // Al atacar, los dados quedan a la vista: en el móvil están bajo los paneles.
  const stamp = fight?.stamp
  useEffect(() => {
    if (!stamp || !stageRef.current) return
    stageRef.current.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'nearest' })
  }, [stamp])

  const chooseAttacker = (id) => {
    const next = getUnidad(id)
    setAttackerId(id)
    setAttackerMinis((current) => Math.min(current, maxMinis(next)))
    setMode((current) => usableMode(next, current))
  }
  const chooseDefender = (id) => {
    setDefenderId(id)
    setDefenderMinis((current) => Math.min(current, maxMinis(getUnidad(id))))
  }
  const swap = () => {
    setAttackerId(defenderId)
    setDefenderId(attackerId)
    setAttackerMinis(defenderMinis)
    setDefenderMinis(attackerMinis)
    setMode((current) => usableMode(defender, current))
  }

  // En el móvil no hay ratón: al tocar el botón apagado, el aviso sale un momento.
  const showAbilityHint = () => {
    setAbilityHint(true)
    timers.current.push(window.setTimeout(() => setAbilityHint(false), 2600))
  }

  const weapon = mode === 'habilidad' ? null : attacker.armas[mode]
  const abilityDescription = abilityText(attacker)
  const abilityDamage = readAbilityDamage(abilityDescription)
  const ids = weaponAbilityIds(weapon, useAbilities)

  const defenderRoles = ownRoles(defender)
  const coverAllowed = canTakeCover(defenderRoles)
  const defenderProfile = {
    minis: defenderMinis,
    lives: Number(defender.perfil.vidas),
    defense: parseTarget(defender.perfil.defensa),
    roles: defenderRoles,
  }
  const options = { useAbilities, stationary, halfRange, cover: cover && coverAllowed }

  /** Una tirada con la configuración actual, o null si no hay nada que tirar. */
  let resolve = null
  if (mode === 'habilidad') {
    if (abilityDamage) {
      resolve = (rng) => resolveAbility({ attacker: { minis: attackerMinis }, defender: defenderProfile, damage: abilityDamage, options }, rng)
    }
  } else if (weapon) {
    resolve = (rng) => resolveWeaponAttack({ attacker: { minis: attackerMinis, weapon }, defender: defenderProfile, options }, rng)
  }

  const configKey = [attackerId, attackerMinis, defenderId, defenderMinis, mode, useAbilities, stationary, halfRange, cover].join('|')
  const preview = resolve ? forecastFor(configKey, resolve) : null

  // La tirada mostrada solo vale para la pareja con la que se hizo.
  const shown = fight?.key === configKey ? fight : null

  const startFight = () => {
    if (!resolve) return
    clearTimers()
    const result = resolve(Math.random)
    const fast = prefersReducedMotion()
    const roll = fast ? 0 : 800     // dados en el aire
    const read = fast ? 0 : 750     // tiempo para leer la tirada
    const keep = fast ? 0 : 500     // se retiran los que no cuentan
    const steps = []
    if (result.kind === 'lostLives') {
      steps.push(['attackRoll', roll], ['done', 0])
    } else {
      if (result.attackDice.some((entry) => entry.value !== null)) {
        steps.push(['attackRoll', roll], ['attackShown', read])
        // Implacable y Ráfaga tiran dados después de ver la primera tirada.
        if (result.attackDice.some((entry) => entry.source !== 'base')) steps.push(['extraRoll', roll], ['extraShown', read])
        if (result.attackDice.some((entry) => !entry.hit || entry.discarded)) steps.push(['attackKeep', keep])
      }
      if (result.hits) {
        if (result.defenseDice.length) {
          steps.push(['defenseRoll', roll], ['defenseShown', read])
          if (result.defenseDice.some((entry) => !entry.success)) steps.push(['defenseKeep', keep])
        }
        steps.push(['match', read])
      }
      steps.push(['done', 0])
    }

    rolls.current += 1
    const stamp = rolls.current
    setFight({ key: configKey, stamp, result, phase: steps[0][0] })
    let at = 0
    steps.forEach(([, wait], index) => {
      at += wait
      const next = steps[index + 1]
      if (!next) return
      timers.current.push(window.setTimeout(() => {
        setFight((current) => (current?.stamp === stamp ? { ...current, phase: next[0] } : current))
      }, at))
    })
  }

  // ─── Textos de la previsión ─────────────────────────────────────────────
  const bonusDice = (ids.has(W.heavy) && stationary ? 1 : 0) + (ids.has(W.preciseShot) && halfRange ? 1 : 0)
  const direct = weapon ? ids.has(W.direct) || parseTarget(weapon.precision) === null : false
  const normalTarget = mode === 'habilidad'
    ? defenseTarget({ defense: defenderProfile.defense, cover: options.cover, roles: defenderRoles })
    : defenseTarget({ defense: defenderProfile.defense, cover: options.cover, roles: defenderRoles, piercing: ids.has(W.piercing), ignoresCover: ids.has(W.sure) })

  let diceLine = ''
  let hitLine = ''
  if (mode === 'habilidad' && abilityDamage) {
    const range = abilityAmountRange(abilityDamage, attackerMinis)
    if (abilityDamage.type === 'directHits') {
      diceLine = plural(range.max, 'impacto directo', 'impactos directos')
      hitLine = `Impactan siempre · Defensa ${normalTarget}+`
    } else {
      diceLine = range.min === range.max ? `Quita ${plural(range.max, 'Vida', 'Vidas')}` : `Quita entre ${range.min} y ${range.max} Vidas`
      hitLine = 'Sin tirada de Defensa'
    }
  } else if (weapon) {
    const range = attackDiceRange(weapon.ataques, attackerMinis, bonusDice)
    diceLine = range.min === range.max ? `Tira ${plural(range.max, 'dado', 'dados')}` : `Tira entre ${range.min} y ${range.max} dados`
    if (ids.has(W.burst)) diceLine += ' (+1 por cada 6)'
    hitLine = `${direct ? 'Impacta siempre' : `Impacta con ${weapon.precision}`} · Defensa ${normalTarget}+`
  }

  const totalLives = defenderProfile.lives * defenderMinis
  const result = shown?.result || null
  const phase = shown?.phase || 'idle'
  const finished = phase === 'done'
  const remaining = finished ? result.remaining : totalLives
  const ghost = !finished && preview ? Math.min(totalLives, preview.average) : 0
  const squad = squadAfter(finished ? result.lost : 0, defenderProfile.lives, defenderMinis)

  // Barras de probabilidad: de 0 Vidas hasta el máximo que puede salir.
  const bars = preview ? preview.distribution.slice(0, preview.distribution.findLastIndex((value) => value >= 0.005) + 1) : []
  const peak = Math.max(...bars, 0.0001)

  // Emparejado final: cada impacto con el dado de defensa que lo para, si lo hay.
  // Primero los críticos y, dentro de cada grupo, los que quedan parados.
  const columns = result && result.kind !== 'lostLives'
    ? result.outcome
      .map((hit) => ({ ...hit, defense: hit.blockedBy === null ? null : result.defenseDice[hit.blockedBy] }))
      .sort((a, b) => (Number(b.crit) - Number(a.crit)) || (Number(Boolean(b.defense)) - Number(Boolean(a.defense))))
    : []
  const matched = reached(phase, 'match')

  // Qué habilidades del arma han actuado en esta tirada, dichas con palabras.
  const effects = []
  let attackSettled = false
  if (result && result.kind === 'weapon') {
    const rerolled = result.attackDice.filter((entry) => entry.discarded).length
    const burst = result.attackDice.filter((entry) => entry.source === 'burst').length
    const hasExtra = rerolled + burst > 0
    attackSettled = hasExtra ? reached(phase, 'extraShown') : reached(phase, 'attackShown')
    if (ids.has(W.heavy) && stationary) effects.push('Pesada: 1 dado más por no moverse.')
    if (ids.has(W.preciseShot) && halfRange) effects.push('Disparo certero: 1 dado más por estar a media distancia.')
    if (ids.has(W.direct)) effects.push('Directo: todos los dados impactan, sin tirar.')
    if (reached(phase, 'attackShown')) {
      if (ids.has(W.relentless)) effects.push(rerolled ? `Implacable: vuelve a tirar ${plural(rerolled, 'fallo', 'fallos')}.` : 'Implacable: no hay fallos que repetir.')
      if (ids.has(W.burst)) effects.push(burst ? `Ráfaga: ${plural(burst, 'dado más', 'dados más')} por los 6.` : 'Ráfaga: ningún 6, no añade dados.')
    }
    if (ids.has(W.criticalHit)) effects.push('Golpe crítico: sus 6 no se pueden parar.')
  } else if (result) {
    attackSettled = true
  }

  // Lo que le cambia la Defensa al objetivo en este ataque, para que se vea de un golpe.
  const defenseMods = []
  if (result && result.defenseTarget) {
    const base = defenderProfile.defense
    const piercing = result.kind === 'weapon' && ids.has(W.piercing)
    const sure = result.kind === 'weapon' && ids.has(W.sure)
    const covered = options.cover && !sure
    const afterCover = defenseTarget({ defense: base, cover: covered, roles: defenderRoles })
    if (options.cover && sure) defenseMods.push({ tone: 'bad', label: 'Certera', text: 'la cobertura no cuenta' })
    if (covered && afterCover !== base) defenseMods.push({ tone: 'good', label: 'Cobertura', text: `${base}+ → ${afterCover}+` })
    if (piercing && result.defenseTarget !== afterCover) defenseMods.push({ tone: 'bad', label: 'Perforante', text: `${afterCover}+ → ${result.defenseTarget}+` })
  }
  const defenseTone = defenseMods.some((mod) => mod.tone === 'bad') ? ' is-worse' : defenseMods.length ? ' is-better' : ''
  const modChips = defenseMods.length ? (
    <ul className="sim-mods">
      {defenseMods.map((mod) => (
        <li key={mod.label} className={`sim-mod sim-mod-${mod.tone}`}><strong>{mod.label}</strong> {mod.text}</li>
      ))}
    </ul>
  ) : null
  const modeUnavailable = mode !== 'habilidad' && !weapon
  const abilityHasNoDamage = mode === 'habilidad' && !abilityDamage

  return (
    <section className="section simulator-page reveal" id="simulacion">
      <div className="section-head reveal">
        <p className="eyebrow">Simulación</p>
        <h2>Prueba un ataque antes de tirarlo.</h2>
        <p className="lead">Elige quién ataca, a quién y con qué. Verás lo que cabe esperar y podrás tirar los dados.</p>
      </div>

      <div className="sim-board">
        <UnitPicker side="attacker" unidad={attacker} minis={attackerMinis} onUnit={chooseAttacker} onMinis={setAttackerMinis}>
          <div className="sim-modes" role="group" aria-label="Con qué ataca">
            {MODES.map((item) => {
              const available = canUseMode(attacker, item.id)
              if (item.id === 'habilidad' && !available) {
                // Se ve apagado, pero sigue respondiendo para poder explicar por qué.
                return (
                  <span key={item.id} className={`sim-mode-wrap${abilityHint ? ' show-hint' : ''}`}>
                    <button type="button" className="sim-mode is-off" aria-disabled="true" aria-describedby="sim-ability-hint" onClick={showAbilityHint}>
                      {item.label}
                    </button>
                    <span className="sim-bubble" id="sim-ability-hint" role="tooltip">
                      {attacker.nombre} no tiene una Habilidad que haga daño.
                    </span>
                  </span>
                )
              }
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`sim-mode${mode === item.id ? ' active' : ''}`}
                  aria-pressed={mode === item.id}
                  disabled={!available}
                  onClick={() => setMode(item.id)}
                >
                  {item.label}
                </button>
              )
            })}
          </div>

          {weapon ? (
            <div className="sim-weapon">
              <dl className="sim-weapon-stats">
                <div><dt>Ataques</dt><dd>{weapon.ataques}</dd></div>
                {weapon.alcance ? <div><dt>Alcance</dt><dd>{weapon.alcance}</dd></div> : null}
                <div><dt>Precisión</dt><dd>{weapon.precision}</dd></div>
              </dl>
              {weapon.habilidades_arma.length ? (
                <ul className={`sim-abilities${ids.size ? '' : ' is-off'}`}>
                  {weapon.habilidades_arma.map((name) => (
                    <li key={name}><strong>{name}.</strong> {getAbilityDescription(name)}</li>
                  ))}
                </ul>
              ) : <p className="sim-row-note">Esta arma no tiene habilidades.</p>}

              {/* Con Pesada o Disparo certero basta su propia casilla: otra más sería repetir. */}
              {weapon.habilidades_arma.some((name) => ![W.heavy, W.preciseShot].includes(getWeaponAbilityId(name))) ? (
                <Toggle checked={useAbilities} onChange={setUseAbilities}>Aplicar las habilidades del arma</Toggle>
              ) : null}
              {weapon.habilidades_arma.some((name) => getWeaponAbilityId(name) === W.heavy) ? (
                <Toggle checked={stationary} onChange={setStationary}>No se ha movido en esta activación</Toggle>
              ) : null}
              {weapon.habilidades_arma.some((name) => getWeaponAbilityId(name) === W.preciseShot) ? (
                <Toggle checked={halfRange} onChange={setHalfRange}>El objetivo está a la mitad del alcance o menos</Toggle>
              ) : null}
            </div>
          ) : null}

          {mode === 'habilidad' ? (
            <div className="sim-weapon">
              <p className="sim-ability-name">{attacker.habilidad}</p>
              <p className="sim-ability-text">{abilityDescription}</p>
              {abilityHasNoDamage ? (
                <p className="sim-notice">La Habilidad de {attacker.nombre} no hace daño, así que aquí no hay nada que tirar.</p>
              ) : (
                <ul className="sim-notes">
                  {abilityDamage.inCombat ? <li>Solo se usa en contacto con el enemigo.</li> : null}
                  {abilityDamage.multiTarget ? <li>Afecta a todas las unidades que alcance. Aquí se muestra contra una.</li> : null}
                  {abilityDamage.hitsAllies ? <li>También daña a tus propias unidades.</li> : null}
                  {abilityDamage.selfLoss ? <li>Después, el atacante pierde {plural(abilityDamage.selfLoss.amount * (abilityDamage.selfLoss.perMini ? attackerMinis : 1), 'Vida', 'Vidas')}.</li> : null}
                </ul>
              )}
            </div>
          ) : null}
          {modeUnavailable ? <p className="sim-notice">{attacker.nombre} no tiene arma a distancia.</p> : null}
        </UnitPicker>

        <div className="sim-forecast" aria-live="polite">
          <button type="button" className="sim-swap" onClick={swap} aria-label="Intercambiar atacante y defensor">⇄</button>
          {preview ? (
            <>
              <p className="sim-forecast-title">Previsión</p>
              <div className="sim-forecast-main">
                <strong>{num(preview.average)}</strong>
                <span>{preview.average === 1 ? 'Vida' : 'Vidas'} de media</span>
              </div>
              <dl className="sim-forecast-stats">
                <div><dt>Hacer daño</dt><dd>{pct(preview.anyDamage)}</dd></div>
                <div><dt>Destruir</dt><dd>{pct(preview.destroy)}</dd></div>
              </dl>
              <p className="sim-forecast-line">{diceLine}</p>
              <p className="sim-forecast-line">{hitLine}</p>
              <div className="sim-bars" role="img" aria-label="Probabilidad de quitar cada número de Vidas">
                {bars.map((value, lost) => (
                  <span key={lost} className="sim-bar" title={`${lost} ${lost === 1 ? 'Vida' : 'Vidas'}: ${pct(value)}`}>
                    <i style={{ height: `${Math.max(4, (value / peak) * 100)}%` }} />
                    <b>{lost}</b>
                  </span>
                ))}
              </div>
              <p className="sim-forecast-caption">Vidas que quita y lo probable que es cada resultado</p>
            </>
          ) : (
            <p className="sim-forecast-empty">Sin ataque que simular.</p>
          )}
        </div>

        <UnitPicker side="defender" unidad={defender} minis={defenderMinis} onUnit={chooseDefender} onMinis={setDefenderMinis}>
          <div className="sim-life">
            <div className="sim-life-head">
              <span>Vidas</span>
              <strong>{remaining}<small> / {totalLives}</small></strong>
            </div>
            <div className="sim-life-bar">
              <i className="sim-life-left" style={{ width: `${(remaining / totalLives) * 100}%` }} />
              {ghost > 0 ? <i className="sim-life-ghost" style={{ width: `${(ghost / totalLives) * 100}%`, right: 0 }} /> : null}
            </div>
            {defenderMinis > 1 ? (
              <>
                <ul className="sim-squad" aria-label="Vidas de cada miniatura">
                  {squad.map((value, index) => (
                    <li
                      key={index}
                      className={value === 0 ? 'is-dead' : value < defenderProfile.lives ? 'is-hurt' : ''}
                      title={value === 0 ? 'Eliminada' : `${plural(value, 'Vida', 'Vidas')}`}
                    >
                      {value === 0 ? '✕' : value}
                    </li>
                  ))}
                </ul>
                <p className="sim-row-note">
                  {finished
                    ? squadSummary(squad, defenderProfile.lives)
                    : `Escuadra de ${defenderMinis}: de media caen ${num(preview ? preview.minisLost : 0)}.`}
                </p>
              </>
            ) : null}
          </div>
          <Toggle checked={cover && coverAllowed} onChange={setCover} disabled={!coverAllowed}>
            {coverAllowed ? 'Está en cobertura' : 'Su rol nunca recibe cobertura'}
          </Toggle>
          {cover && coverAllowed && ids.has(W.sure) ? <p className="sim-row-note">El arma es Certera: ignora la cobertura.</p> : null}
        </UnitPicker>
      </div>

      <div className="sim-action">
        <button type="button" className="primary sim-attack" onClick={startFight} disabled={!resolve || (shown && !finished)}>
          {shown && !finished ? 'Tirando…' : shown ? 'Volver a tirar' : 'Atacar'}
        </button>
      </div>

      {shown ? (
        <div className="sim-stage" key={shown.stamp} ref={stageRef}>
          {result.kind === 'lostLives' ? (
            <div className="sim-roll">
              <p className="sim-roll-title">{attacker.habilidad}</p>
              <div className="sim-dice">
                {result.lossDice.map((entry, index) => (
                  <Die key={index} value={entry.value} tone="wound" rolling={phase === 'attackRoll'} index={index} title={`Quita ${entry.value}`} />
                ))}
              </div>
              {phase !== 'attackRoll' ? <p className="sim-roll-summary">Sin tirada de Defensa: quita {plural(result.wounds, 'Vida', 'Vidas')}.</p> : null}
            </div>
          ) : (
            <>
              {!matched ? (
                <div className="sim-roll">
                  <p className="sim-roll-title">
                    Ataque de {attacker.nombre}
                    <small>{mode === 'habilidad' ? attacker.habilidad : direct ? 'impacta siempre' : `impacta con ${weapon.precision}`}</small>
                  </p>
                  <div className="sim-dice">
                    {result.attackDice.map((entry, index) => {
                      const extra = entry.source !== 'base'
                      if (extra && !reached(phase, 'extraRoll')) return null
                      return (
                        <Die
                          key={index}
                          value={entry.value}
                          rolling={entry.value !== null && phase === (extra ? 'extraRoll' : 'attackRoll')}
                          out={(entry.discarded && reached(phase, 'extraRoll')) || (reached(phase, 'attackKeep') && !entry.hit)}
                          index={index}
                          {...attackDieProps(entry)}
                        />
                      )
                    })}
                  </div>
                  {effects.length ? (
                    <ul className="sim-effects">
                      {effects.map((text) => <li key={text}>{text}</li>)}
                    </ul>
                  ) : null}
                  {attackSettled ? (
                    <p className="sim-roll-summary">
                      {result.hits ? plural(result.hits, 'impacto', 'impactos') : 'Ningún impacto'}
                      {result.crits ? `, ${plural(result.crits, 'crítico', 'críticos')}` : ''}.
                    </p>
                  ) : null}
                </div>
              ) : null}

              {!matched && reached(phase, 'defenseRoll') ? (
                <div className="sim-roll">
                  <p className="sim-roll-title">
                    Defensa de {defender.nombre}
                    <small className={`sim-defense-target${defenseTone}`}>bloquea con {result.defenseTarget}+</small>
                  </p>
                  {modChips}
                  <div className="sim-dice">
                    {result.defenseDice.map((entry, index) => (
                      <Die
                        key={index}
                        value={entry.value}
                        rolling={phase === 'defenseRoll'}
                        out={reached(phase, 'defenseKeep') && !entry.success}
                        index={index}
                        {...defenseDieProps(entry)}
                      />
                    ))}
                  </div>
                  {phase !== 'defenseRoll' ? (
                    <p className="sim-roll-summary">
                      {plural(result.defenseDice.filter((entry) => entry.success).length, 'bloqueo', 'bloqueos')}.
                    </p>
                  ) : null}
                </div>
              ) : null}

              {matched ? (
                <div className="sim-roll">
                  <p className="sim-roll-title">
                    Resultado
                    <small>{result.blocked ? 'Arriba, cada impacto. Debajo, el dado que lo para.' : 'Todos los impactos entran.'}</small>
                  </p>
                  {modChips}
                  {/* Sin ningún bloqueo no hay fila de defensa: solo los impactos. */}
                  <div className={`sim-pairs${result.blocked ? '' : ' no-blocks'}`}>
                    {columns.map((column, index) => (
                      <div className="sim-pair" key={index}>
                        <Die
                          value={column.value}
                          index={index}
                          tone={column.crit ? 'crit' : 'hit'}
                          cancelled={Boolean(column.defense)}
                          title={column.crit ? 'Crítico' : 'Impacto'}
                        />
                        {column.defense
                          ? <Die value={column.defense.value} index={index} {...defenseDieProps(column.defense)} />
                          : result.blocked ? <span className="sim-pair-empty" aria-hidden="true" /> : null}
                      </div>
                    ))}
                  </div>
                  <p className="sim-roll-summary">
                    {result.blocked ? `La defensa para ${result.blocked} de ${plural(result.hits, 'impacto', 'impactos')}.` : 'La defensa no para ninguno.'}
                    {result.crits ? ' Un crítico solo se para con un 6.' : ''}
                  </p>
                  {effects.length ? (
                    <ul className="sim-effects">
                      {effects.map((text) => <li key={text}>{text}</li>)}
                    </ul>
                  ) : null}
                </div>
              ) : null}
            </>
          )}

          {finished ? (
            <div className={`sim-result${result.destroyed ? ' is-kill' : result.lost ? ' is-hit' : ' is-miss'}`} role="status">
              <strong>{result.lost ? `−${plural(result.lost, 'Vida', 'Vidas')}` : 'Sin daño'}</strong>
              <span>
                {result.destroyed
                  ? `${defender.nombre}: unidad destruida.`
                  : defenderMinis > 1
                    ? squadSummary(squad, defenderProfile.lives)
                    : `A ${defender.nombre} le quedan ${plural(result.remaining, 'Vida', 'Vidas')} de ${result.totalLives}.`}
                {result.selfLoss ? ` ${attacker.nombre} pierde ${plural(result.selfLoss, 'Vida', 'Vidas')}.` : ''}
              </span>
            </div>
          ) : null}
        </div>
      ) : null}

      <p className="sim-footnote">
        La previsión repite el ataque 20.000 veces. Un 6 al atacar es un crítico y solo se bloquea con otro 6.
        La Pasiva del Héroe todavía no se aplica.
      </p>
    </section>
  )
}

export default Simulacion

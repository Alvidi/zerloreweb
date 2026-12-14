import { forwardRef, useId, useImperativeHandle, useRef } from 'react'
import { getAbilityDescription, getAbilityLabel } from '../../../utils/abilities.js'
import { resolveUnitSpecialtyDescription } from '../../../utils/unitSpecialties.js'
import { getRoleAbility, splitRoles } from '../../../utils/roleAbilities.js'
import { getUnitClassToken } from '../unitTypeBadges.js'
import { getCardPalette, unitIconMarkup } from '../../cards/unitIcons.js'
import {
  CARD_H, CARD_ICONS, CARD_W, FONT, INK, INK_SOFT, NIGHT, PANEL, PAPER,
  cham, fitSize, layoutTextBlocks, measureText, octo, rasterizeCardSvg, useCardFonts, wrapText,
} from '../../cards/cardKit.js'

// ─── Geometría (lienzo de 1536 × 1024) ────────────────────────────────────
const LEFT = { x: 16, y: 14, w: 744, h: 996 }
const RIGHT = { x: 784, y: 14, w: 738, h: 996 }
// Cara izquierda, lo que la unidad es: cabecera con su tipo, imagen, estadísticas y rol.
// Los cuatro bloques miden y están siempre en el mismo sitio.
const HEAD_H = 116
const ART = { x: 34, y: 146, w: 706, h: 574, c: 22 }
const STATS = { x: 34, y: 732, w: 706, h: 120, c: 18 }
const BAND = { x: 18, y: 864, w: 740, h: 144, padX: 30, padY: 12 }
// El texto del rol va al mismo tamaño que las reglas de las armas.
const RULE_TEXT = 24

/** Tipo de unidad bajo el nombre: "Unidad pesada", "Héroe de élite"… */
const KIND_BY_ROLE = {
  soldado: ['Unidad soldado', 'Héroe soldado'],
  élite: ['Unidad de élite', 'Héroe de élite'],
  movilidad: ['Unidad de movilidad', 'Héroe de movilidad'],
  pesado: ['Unidad pesada', 'Héroe pesado'],
  'fuego pesado': ['Unidad de fuego pesado', 'Héroe de fuego pesado'],
  especial: ['Unidad especial', 'Héroe especial'],
}
const unitKind = (roles) => {
  const isHero = roles.some((role) => role.toLowerCase() === 'héroe')
  const main = roles.find((role) => role.toLowerCase() !== 'héroe')
  const pair = KIND_BY_ROLE[String(main || '').toLowerCase()]
  if (pair) return pair[isHero ? 1 : 0]
  return isHero ? 'Héroe' : roles.join(' · ')
}

// La cara derecha apura márgenes para que el texto de reglas tenga sitio.
const WEAPON_TOP = 30
const WEAPON_GAP = 14
const WEAPON_HEIGHT = 950

const STAT_CELLS = [
  { key: 'movimiento', label: 'Mov' },
  { key: 'vidas', label: 'Vidas' },
  { key: 'defensa', label: 'Defensa' },
  { key: 'escuadra', label: 'Escuadra' },
]

const SHOOTING_COLUMNS = [
  { key: 'ataques', label: 'Ataques', x: 824, w: 221 },
  { key: 'alcance', label: 'Alcance', x: 1045, w: 221 },
  { key: 'precision', label: 'Precisión', x: 1266, w: 222 },
]
const MELEE_COLUMNS = [
  { key: 'ataques', label: 'Ataques', x: 824, w: 332 },
  { key: 'precision', label: 'Precisión', x: 1156, w: 332 },
]
const TABLE_X0 = SHOOTING_COLUMNS[0].x
const TABLE_X1 = SHOOTING_COLUMNS.at(-1).x + SHOOTING_COLUMNS.at(-1).w
const TABLE_H = 108
const TABLE_HEAD_H = 32
const NOTES_W = TABLE_X1 - TABLE_X0 - 56

const DASH = '—'

const show = (value) => {
  if (value === null || value === undefined) return DASH
  const text = String(value).trim()
  return text && text !== '-' ? text : DASH
}

/** Escuadra: un número, o un guion si la unidad no puede formar escuadra. */
const formatEscuadra = (escuadra) => (Number(escuadra) > 0 ? String(Number(escuadra)) : DASH)

const abilityList = (weapon) =>
  (Array.isArray(weapon?.habilidades_arma) ? weapon.habilidades_arma : []).filter(Boolean)

/* ── Piezas ─────────────────────────────────────────────────────────────── */

function Txt({ x, y, size, family = FONT.label, weight = 700, fill = '#f2f0eb', anchor = 'middle', ls = 0, children }) {
  return (
    <text x={x} y={y} fontSize={size} fontFamily={family} fontWeight={weight} fill={fill} textAnchor={anchor} letterSpacing={ls}>
      {children}
    </text>
  )
}

/** Cabecera de sección: insignia octogonal y banda negra con punta. */
function SectionBanner({ cy, label, icon, palette }) {
  const text = label.toUpperCase()
  const width = measureText(text, { size: 30, family: FONT.label, weight: 700, ls: 1.2 })
  const x0 = 862
  const x1 = 894 + width + 26
  return (
    <g>
      <path d={`M${x0} ${cy - 23}H${x1}L${x1 + 22} ${cy}L${x1} ${cy + 23}H${x0}Z`} fill="#121216" stroke={palette.border} strokeWidth="1.6" />
      <Txt x={894} y={cy + 10} size={30} anchor="start" ls={1.2}>{text}</Txt>
      <polygon points={octo(850, cy, 38)} fill="#121216" stroke={palette.border} strokeWidth="2.5" />
      <g transform={`translate(832 ${cy - 18}) scale(${36 / 32})`} fill={palette.highlight}>
        <path d={CARD_ICONS[icon]} fillRule="evenodd" />
      </g>
    </g>
  )
}

/** Cada arma conserva sus habilidades, incluso si otra arma también las tiene. */
const weaponNotes = (weapon) => [...new Set(abilityList(weapon))].map((ability) => ({
  title: getAbilityLabel(ability),
  text: getAbilityDescription(ability),
}))

const notesHeight = (notes) => notes.reduce((height, note, index) => {
  const lines = wrapText(note.text, NOTES_W, { size: 24, family: FONT.body, weight: 400 })
  return height + (index ? 18 : 0) + 24 * 1.08 * 1.1 + (lines.length ? 10 : 0) + lines.length * 24 * 1.36
}, 0)

/** Fiable solo dice que el arma no tiene reglas: se nombra en una línea, sin bloque. */
const isPlainNote = (note) => /sin reglas especiales|no tiene reglas especiales/i.test(note.text || '')
const ruleNotes = (weapon) => weaponNotes(weapon).filter((note) => !isPlainNote(note))
const plainLabel = (weapon) => {
  const plain = weaponNotes(weapon).find(isPlainNote)
  return plain ? `${plain.title} · sin reglas especiales` : 'Sin habilidades de arma'
}

const BAND_LABEL = (size) => ({ size, family: FONT.label, weight: 700, ls: 2 })
const BAND_BODY = (size) => ({ size, family: FONT.body, weight: 400 })

/**
 * Coloca los roles dentro de su bloque, que mide siempre lo mismo. Cada rol
 * empieza línea y su texto va a RULE_TEXT; si ocupa más de una línea, se
 * reparte para que no quede una palabra suelta. Solo si no entra (un Héroe con
 * un rol de texto muy largo) baja la letra lo justo.
 */
const layoutRoleBand = (notes) => {
  const width = BAND.w - BAND.padX * 2
  const room = BAND.h - BAND.padY * 2
  const wrapNote = (note, size, limit) => {
    const space = measureText('n', BAND_BODY(size)) * 0.62
    const lines = []
    let line = null
    const push = (text, label) => {
      const w = measureText(text, label ? BAND_LABEL(size) : BAND_BODY(size))
      const gap = line && line.parts.length ? space : 0
      if (!line || (line.parts.length && line.w + gap + w > limit)) {
        line = { parts: [{ text, label, w, gap: 0 }], w }
        lines.push(line)
        return
      }
      line.parts.push({ text, label, w, gap })
      line.w += gap + w
    }
    push(`${note.title.toUpperCase()}:`, true)
    note.text.split(/\s+/).filter(Boolean).forEach((word) => push(word, false))
    return lines
  }
  const balanced = (note, size) => {
    let best = wrapNote(note, size, width)
    if (best.length < 2) return best
    for (let limit = width - 12; limit > width * 0.45; limit -= 12) {
      const lines = wrapNote(note, size, limit)
      if (lines.length > best.length) break
      best = lines
    }
    return best
  }
  for (let size = RULE_TEXT; size >= 14; size -= 1) {
    const lines = notes.flatMap((note) => balanced(note, size))
    const lineH = Math.round(size * 1.3)
    if (lines.length * lineH <= room || size === 14) return { size, lineH, lines }
  }
  return null
}

/** Una habilidad de rol por cada rol que la tenga: un Héroe lleva dos. */
const roleNotes = (roles) => roles
  .map((role) => ({ title: role, text: getRoleAbility(role) }))
  .filter((note) => note.text)

const SECTION_HEAD = 76   // insignia y banda de la sección
const NOTES_PAD = 30      // aire del texto dentro del marco, arriba y abajo
const PLAIN_STRIP = 42    // línea única de un arma sin reglas
const EMPTY_WEAPON_H = 132
const TABLE_MAX = TABLE_H     // los números se quedan en su tamaño de siempre
const TABLE_MAX_ALONE = TABLE_H

/**
 * Reparte el alto de la cara derecha entre las dos armas. Primero crecen las
 * tablas (son lo que más se consulta en mesa) y el resto va al texto de reglas.
 * Devuelve, por arma, su alto total y el de su tabla; y cuánto sobra.
 */
const weaponLayout = (weapons, abilityNotes = []) => {
  const abilityPlan = abilityNotes.length
    ? [{ height: SECTION_HEAD + notesHeight(abilityNotes) + NOTES_PAD, tableH: 0, grow: true, hasNotes: true, text: notesHeight(abilityNotes) + NOTES_PAD }]
    : []
  const weaponPlans = weapons.map((weapon) => {
    if (!weapon) return { height: EMPTY_WEAPON_H, tableH: 0, grow: false, text: 0 }
    const notes = ruleNotes(weapon)
    const text = notes.length ? notesHeight(notes) + NOTES_PAD : PLAIN_STRIP
    return { height: SECTION_HEAD + TABLE_H + text, tableH: TABLE_H, grow: true, hasNotes: notes.length > 0, text }
  })
  const plans = [...abilityPlan, ...weaponPlans]
  let free = WEAPON_HEIGHT - WEAPON_GAP * abilityPlan.length - plans.reduce((sum, plan) => sum + plan.height, 0)
  const live = plans.filter((plan) => plan.grow)
  const give = (targets, amount) => targets.forEach((plan) => { plan.height += amount; free -= amount })

  if (free > 0 && live.length) {
    const withNotes = live.filter((plan) => plan.hasNotes)
    const tableCap = withNotes.length ? TABLE_MAX : TABLE_MAX_ALONE
    const extra = Math.min(tableCap - TABLE_H, Math.floor(free / live.length))
    live.forEach((plan) => { if (plan.tableH) plan.tableH += extra })
    give(live, extra)
    // Lo que queda da aire al texto de reglas; sin reglas, la cara respira arriba y abajo.
    if (withNotes.length && free > 0) give(withNotes, Math.floor(free / withNotes.length))
  } else if (free < 0 && live.length) {
    // Demasiado texto: se encoge el hueco de las reglas y la letra se ajusta sola.
    const textSum = live.reduce((sum, plan) => sum + plan.text, 0)
    const deficit = -free
    live.forEach((plan) => { plan.height -= Math.round((deficit * plan.text) / textSum) })
    free = 0
  }
  return { abilityPlan: abilityPlan[0] || null, plans: weaponPlans, offset: Math.max(0, Math.floor(free / 2)) }
}

/** Habilidad de la unidad: abre la cara derecha, antes de las armas. */
function AbilitySection({ y, height, notes, palette }) {
  const boxY = y + SECTION_HEAD
  const layout = layoutTextBlocks(notes, {
    x: TABLE_X0 + 28, y: boxY + NOTES_PAD / 2,
    w: NOTES_W, h: height - SECTION_HEAD - NOTES_PAD,
  }, { maxBody: 24, minBody: 14, titleRatio: 1.08, blockGap: 18, verticalAlign: 'center' })
  return (
    <g>
      <SectionBanner cy={y + 34} label="Habilidad" icon="habilidades" palette={palette} />
      <path d={cham(TABLE_X0, boxY, TABLE_X1 - TABLE_X0, height - SECTION_HEAD, 8)} fill="#fbfaf7" stroke={palette.onPaper} strokeWidth="1.6" />
      <TextBlocks layout={layout} dividerX={[TABLE_X0 + 80, TABLE_X1 - 80]} palette={palette} />
    </g>
  )
}

/** Tabla y explicaciones dentro del mismo marco, debajo de su tipo de ataque. */
function WeaponSection({ y, height, tableH, label, icon, weapon, columns, palette }) {
  const tableY = y + SECTION_HEAD
  const notes = ruleNotes(weapon)
  const boxH = height - SECTION_HEAD
  const layout = layoutTextBlocks(notes, {
    x: TABLE_X0 + 28, y: tableY + tableH + NOTES_PAD / 2,
    w: NOTES_W, h: boxH - tableH - NOTES_PAD,
  }, { maxBody: 24, minBody: 14, titleRatio: 1.08, blockGap: 18, verticalAlign: 'center' })
  const valueMax = Math.round((tableH - TABLE_HEAD_H) * 0.56)

  return (
    <g>
      <SectionBanner cy={y + 34} label={label} icon={icon} palette={palette} />
      <path d={cham(TABLE_X0, tableY, TABLE_X1 - TABLE_X0, boxH, 8)} fill="#fbfaf7" stroke={palette.onPaper} strokeWidth="1.6" />
      {weapon ? (
        <g>
          <path d={`M${TABLE_X0 + 8} ${tableY}H${TABLE_X1 - 8}L${TABLE_X1} ${tableY + 8}V${tableY + TABLE_HEAD_H}H${TABLE_X0}V${tableY + 8}Z`} fill="#121216" />
          {columns.map((column, index) => {
            const cx = column.x + column.w / 2
            const value = show(weapon[column.key])
            const size = fitSize(value, column.w - 24, { max: valueMax, min: 18, family: FONT.title, weight: 700 })
            return (
              <g key={column.key}>
                {index > 0 ? <line x1={column.x} y1={tableY} x2={column.x} y2={tableY + tableH} stroke={palette.onPaper} strokeWidth="1.2" /> : null}
                <Txt x={cx} y={tableY + 23} size={20} ls={1}>{column.label.toUpperCase()}</Txt>
                <Txt x={cx} y={tableY + TABLE_HEAD_H + (tableH - TABLE_HEAD_H) / 2 + size * 0.36} size={size} family={FONT.title} fill={INK}>{value}</Txt>
              </g>
            )
          })}
          <line x1={TABLE_X0} y1={tableY + tableH} x2={TABLE_X1} y2={tableY + tableH} stroke={palette.onPaper} strokeWidth="1.2" />
          {notes.length
            ? <TextBlocks layout={layout} dividerX={[TABLE_X0 + 80, TABLE_X1 - 80]} palette={palette} />
            : <Txt x={(TABLE_X0 + TABLE_X1) / 2} y={tableY + tableH + (boxH - tableH) / 2 + 7} size={20} ls={2.2} fill={INK_SOFT}>{plainLabel(weapon).toUpperCase()}</Txt>}
        </g>
      ) : <Txt x={(TABLE_X0 + TABLE_X1) / 2} y={tableY + 36} size={23} family={FONT.body} weight={400} fill={INK_SOFT}>{`Sin ataque de ${label.toLowerCase()}.`}</Txt>}
    </g>
  )
}

/** Textos ya colocados por layoutTextBlocks. */
function TextBlocks({ layout, titleFill = INK, bodyFill = INK_SOFT, dividerX, palette }) {
  return (
    <g>
      {layout.dividers.map((y) => (
        <line key={`d-${y}`} x1={dividerX[0]} y1={y} x2={dividerX[1]} y2={y} stroke={palette.onPaper} strokeWidth="1.4" />
      ))}
      {layout.items.map((item, index) => (item.kind === 'title'
        ? <Txt key={index} x={item.x} y={item.y} size={item.size} family={FONT.title} fill={titleFill} ls={2}>{item.text}</Txt>
        : <Txt key={index} x={item.x} y={item.y} size={item.size} family={FONT.body} weight={400} fill={bodyFill}>{item.text}</Txt>))}
    </g>
  )
}

/* ── Ficha ──────────────────────────────────────────────────────────────── */

const UnitFichaCard = forwardRef(function UnitFichaCard({ entry, imageDataUrl, onImageClick }, ref) {
  const svgRef = useRef(null)
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  // Solo hace falta para volver a maquetar cuando llegan las fuentes.
  useCardFonts()

  useImperativeHandle(ref, () => ({
    captureAsCanvas: () => rasterizeCardSvg(svgRef.current, { width: CARD_W, height: CARD_H, scale: 2 }),
  }), [])

  if (!entry) return null

  const perfil = entry.perfil || {}
  const melee = entry.armas?.cuerpo_a_cuerpo || null
  const shooting = entry.armas?.disparo || null
  const token = getUnitClassToken(entry.unidadId)
  const palette = getCardPalette(token)
  const roles = splitRoles(entry.rol)

  const statValues = {
    movimiento: show(perfil.movimiento),
    vidas: show(perfil.vidas),
    defensa: show(perfil.defensa),
    escuadra: formatEscuadra(perfil.escuadra),
  }

  // Los Héroes traen la redacción de su habilidad en el propio perfil.
  const abilityName = entry.habilidad || ''
  const abilityDescription = entry.kind === 'heroe'
    ? entry.habilidadDescripcion
    : resolveUnitSpecialtyDescription(entry.habilidad)

  const rolNotes = roleNotes(roles)
  const band = rolNotes.length ? layoutRoleBand(rolNotes) : null

  const abilityNotes = abilityName || abilityDescription ? [{ title: abilityName, text: abilityDescription }] : []
  const { abilityPlan, plans: [shootingPlan, meleePlan], offset: weaponOffset } = weaponLayout([shooting, melee], abilityNotes)
  const abilityY = WEAPON_TOP + weaponOffset
  const shootingY = abilityY + (abilityPlan ? abilityPlan.height + WEAPON_GAP : 0)

  const name = String(entry.nombre || '').toUpperCase()
  // El nombre y los roles reservan el hueco del coste a la derecha.
  const nameSize = fitSize(name, 512, { max: 50, min: 20, family: FONT.title, weight: 700, ls: 2 })
  const kind = unitKind(roles).toUpperCase()
  const kindSize = fitSize(kind, 512, { max: 24, min: 15, family: FONT.label, weight: 700, ls: 3 })
  const cost = show(perfil.valor)
  const costSize = fitSize(cost, 48, { max: 38, min: 16, family: FONT.title, weight: 700 })

  // Etiquetas de la barra de estadísticas: todas al mismo tamaño, el de la más larga.
  const cellW = STATS.w / STAT_CELLS.length
  const labelSize = Math.min(...STAT_CELLS.map((cell) =>
    fitSize(cell.label.toUpperCase(), cellW - 18 - 37, { max: 22, min: 14, family: FONT.label, weight: 700, ls: 1 })))

  const clipArt = `art-${uid}`
  const clipLeft = `left-${uid}`
  const hex = `hex-${uid}`
  const fade = `fade-${uid}`
  const artFade = `artfade-${uid}`

  return (
    <div className="ficha-wrapper ficha-wrapper-svg">
      <svg ref={svgRef} viewBox={`0 0 ${CARD_W} ${CARD_H}`} xmlns="http://www.w3.org/2000/svg" role="img" aria-label={entry.nombre}>
        <defs>
          <pattern id={hex} width="30" height="51.96" patternUnits="userSpaceOnUse" patternTransform="scale(.9)">
            <path d="M15 0 L30 8.66 V25.98 L15 34.64 L0 25.98 V8.66Z M15 34.64 V51.96 M0 25.98 L-15 34.64 M30 25.98 L45 34.64"
              fill="none" stroke="rgba(255,255,255,.075)" strokeWidth="1.6" />
          </pattern>
          <linearGradient id={fade} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#000" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity=".75" />
          </linearGradient>
          <linearGradient id={artFade} x1="0" y1="0" x2="0" y2="1">
            <stop offset=".62" stopColor="#000" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity=".55" />
          </linearGradient>
          <clipPath id={clipLeft}><rect x={LEFT.x} y={LEFT.y} width={LEFT.w} height={LEFT.h} rx="26" /></clipPath>
          <clipPath id={clipArt}><path d={cham(ART.x, ART.y, ART.w, ART.h, ART.c)} /></clipPath>
        </defs>

        {/* ═════ Cara izquierda ═════ */}
        <rect x={LEFT.x} y={LEFT.y} width={LEFT.w} height={LEFT.h} rx="26" fill={NIGHT} />
        <g clipPath={`url(#${clipLeft})`}>
          <rect x={LEFT.x} y={LEFT.y} width={LEFT.w} height={HEAD_H} fill={palette.header} />
          <rect x={LEFT.x} y={LEFT.y} width={LEFT.w} height={HEAD_H} fill={`url(#${hex})`} />
          <rect x={LEFT.x} y={LEFT.y} width={LEFT.w} height={HEAD_H} fill={`url(#${fade})`} />
        </g>
        <line x1={LEFT.x} y1={LEFT.y + HEAD_H + 4} x2={LEFT.x + LEFT.w} y2={LEFT.y + HEAD_H + 4} stroke={palette.border} strokeWidth="2.5" />

        {/* Cabecera compacta: icono, nombre y coste. El rol va en su franja. */}
        <path d={cham(34, 26, 80, 80, 10)} fill={PANEL} stroke={palette.border} strokeWidth="2" />
        <g transform="translate(35.5 27.5) scale(0.64)" dangerouslySetInnerHTML={{ __html: unitIconMarkup(token, { frame: false, color: palette.highlight, idPrefix: `h${uid}` }) }} />
        <Txt x={126} y={50 + nameSize * 0.36} size={nameSize} family={FONT.title} fill={palette.highlight} anchor="start" ls={2}>{name}</Txt>
        <Txt x={128} y={104} size={kindSize} fill={palette.highlight} anchor="start" ls={3}>{kind}</Txt>

        <g aria-label={`Valor: ${cost}`}>
          <title>{`Valor: ${cost}`}</title>
          <polygon points="700,22 744,66 700,110 656,66" fill={PANEL} stroke={palette.border} strokeWidth="2.5" />
          <Txt x={700} y={66 + costSize * 0.36} size={costSize} family={FONT.title}>{cost}</Txt>
        </g>

        {/* Imagen: recortada con la forma del marco, que va siempre encima */}
        <path d={cham(ART.x, ART.y, ART.w, ART.h, ART.c)} fill="#050506" />
        {imageDataUrl ? (
          <g clipPath={`url(#${clipArt})`}>
            <image href={imageDataUrl} x={ART.x} y={ART.y} width={ART.w} height={ART.h} preserveAspectRatio="xMidYMid slice" />
            <rect x={ART.x} y={ART.y} width={ART.w} height={ART.h} fill={`url(#${artFade})`} />
          </g>
        ) : (
          <g
            className={onImageClick ? 'ficha-svg-placeholder' : undefined}
            onClick={onImageClick}
            role={onImageClick ? 'button' : undefined}
            tabIndex={onImageClick ? 0 : undefined}
            onKeyDown={onImageClick ? (event) => { if (event.key === 'Enter' || event.key === ' ') onImageClick() } : undefined}
          >
            <rect x={ART.x} y={ART.y} width={ART.w} height={ART.h} fill="transparent" />
            <g transform={`translate(${ART.x + ART.w / 2 - 75} ${ART.y + ART.h / 2 - 75 - (onImageClick ? 26 : 0)}) scale(1.25)`} opacity=".7"
              dangerouslySetInnerHTML={{ __html: unitIconMarkup(token, { color: palette.highlight, idPrefix: `p${uid}` }) }} />
            {onImageClick ? (
              <g data-export="skip">
                <Txt x={ART.x + ART.w / 2} y={ART.y + ART.h / 2 + 100} size={30} family={FONT.title} fill="#a4a6ad" ls={3}>AÑADIR IMAGEN</Txt>
              </g>
            ) : null}
          </g>
        )}
        <path d={cham(ART.x, ART.y, ART.w, ART.h, ART.c)} fill="none" stroke={palette.border} strokeWidth="2.2" />
        {[ART.x - 2, ART.x + ART.w - 6].map((sideX) => Array.from({ length: 6 }, (_, i) => (
          <rect key={`${sideX}-${i}`} x={sideX} y={ART.y + ART.h / 2 - 50 + i * 18} width="8" height="10" fill={palette.border} opacity=".85" />
        )))}

        {/* Estadísticas */}
        <path d={cham(STATS.x, STATS.y, STATS.w, STATS.h, STATS.c)} fill={PANEL} stroke={palette.border} strokeWidth="2.2" />
        {STAT_CELLS.map((cell, index) => {
          const cx = STATS.x + cellW * index + cellW / 2
          const label = cell.label.toUpperCase()
          const labelW = measureText(label, { size: labelSize, family: FONT.label, weight: 700, ls: 1 })
          const left = cx - (28 + 9 + labelW) / 2
          const value = statValues[cell.key]
          const valueSize = fitSize(value, cellW - 20, { max: 46, min: 20, family: FONT.title, weight: 700 })
          return (
            <g key={cell.key}>
              {index > 0 ? <line x1={STATS.x + cellW * index} y1={STATS.y + 14} x2={STATS.x + cellW * index} y2={STATS.y + STATS.h - 14} stroke={palette.border} strokeWidth="1.6" /> : null}
              <g transform={`translate(${left} ${STATS.y + 14}) scale(${28 / 32})`} fill={palette.highlight}>
                <path d={CARD_ICONS[cell.key]} />
              </g>
              <Txt x={left + 37} y={STATS.y + 36} size={labelSize} anchor="start" ls={1}>{label}</Txt>
              <Txt x={cx} y={STATS.y + 100} size={valueSize} family={FONT.title}>{value}</Txt>
            </g>
          )
        })}

        {/* Rol: franja oscura con la trama de la cabecera, de alto fijo, al pie de la cara */}
        <g clipPath={`url(#${clipLeft})`}>
          <rect x={BAND.x} y={BAND.y} width={BAND.w} height={BAND.h} fill={palette.header} />
          <rect x={BAND.x} y={BAND.y} width={BAND.w} height={BAND.h} fill={`url(#${hex})`} />
        </g>
        <line x1={BAND.x} y1={BAND.y} x2={BAND.x + BAND.w} y2={BAND.y} stroke={palette.border} strokeWidth="2.5" />
        {band ? band.lines.map((line, index) => {
          const top = BAND.y + (BAND.h - band.lines.length * band.lineH) / 2
          const y = top + index * band.lineH + band.lineH / 2 + band.size * 0.35
          let x = BAND.x + (BAND.w - line.w) / 2
          return line.parts.map((part, partIndex) => {
            x += part.gap
            const at = x
            x += part.w
            return part.label
              ? <Txt key={`${index}-${partIndex}`} x={at} y={y} size={band.size} anchor="start" ls={2} fill={palette.highlight}>{part.text}</Txt>
              : <Txt key={`${index}-${partIndex}`} x={at} y={y} size={band.size} family={FONT.body} weight={400} anchor="start" fill="#ece9e2">{part.text}</Txt>
          })
        }) : null}

        <rect x={LEFT.x} y={LEFT.y} width={LEFT.w} height={LEFT.h} rx="26" fill="none" stroke={palette.border} strokeWidth="3" />

        {/* ═════ Cara derecha ═════ */}
        <rect x={RIGHT.x} y={RIGHT.y} width={RIGHT.w} height={RIGHT.h} rx="26" fill={PAPER} stroke={NIGHT} strokeWidth="6" />
        <rect x={RIGHT.x + 5} y={RIGHT.y + 5} width={RIGHT.w - 10} height={RIGHT.h - 10} rx="22" fill="none" stroke={palette.onPaper} strokeWidth="1.5" />

        {abilityPlan ? <AbilitySection y={abilityY} height={abilityPlan.height} notes={abilityNotes} palette={palette} /> : null}
        <WeaponSection y={shootingY} height={shootingPlan.height} tableH={shootingPlan.tableH} label="Disparo" icon="disparo" weapon={shooting} columns={SHOOTING_COLUMNS} palette={palette} />
        <WeaponSection y={shootingY + shootingPlan.height + WEAPON_GAP} height={meleePlan.height} tableH={meleePlan.tableH} label="Cuerpo a cuerpo" icon="cac" weapon={melee} columns={MELEE_COLUMNS} palette={palette} />
      </svg>
    </div>
  )
})

export default UnitFichaCard

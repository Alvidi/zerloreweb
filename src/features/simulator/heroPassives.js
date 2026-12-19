/**
 * Qué hace la Pasiva de cada Héroe en UN ataque del simulador.
 *
 * Las Pasivas son texto libre en heroes.json, así que su efecto se escribe aquí
 * a mano. Si cambia una Pasiva en la ficha, hay que revisar su entrada.
 * Las que no aparecen (Bandera en alto, Ejército de uno, Sin mando) no cambian
 * una tirada.
 */
const plain = (value) => String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()
const hasRole = (roles, role) => roles.some((item) => plain(item) === role)

/** Efectos sobre el ataque: los da el Héroe del ejército que ataca. */
export const attackerPassive = ({ heroId, roles, mode, charged }) => {
  if (heroId === 'heroe-el-leviathan' && hasRole(roles, 'criatura') && mode === 'cuerpo_a_cuerpo') {
    return charged
      ? { extraDice: 1, text: '1 dado más por cargar.' }
      : { text: 'Solo da el dado al Cargar.' }
  }
  if (heroId === 'heroe-dreadnought' && hasRole(roles, 'blindado') && mode === 'disparo') {
    return { extraDice: 1, text: '1 dado más a distancia.' }
  }
  if (heroId === 'heroe-el-artificiero' && hasRole(roles, 'apoyo') && mode === 'disparo') {
    return { ignoreCover: true, text: 'ignora la cobertura al disparar.' }
  }
  return null
}

/** Efectos sobre la defensa: los da el Héroe del ejército que recibe el ataque. */
export const defenderPassive = ({ heroId, roles, mode }) => {
  if (heroId === 'heroe-la-egida' && hasRole(roles, 'elite')) {
    return { defenseReroll: true, text: 'repite un dado de Defensa.' }
  }
  if (heroId === 'heroe-el-espectro' && hasRole(roles, 'movilidad') && mode === 'disparo') {
    return { text: 'no se le puede disparar desde más de 18".' }
  }
  return null
}

/** Deuda de sangre: quien destruye a El Segador muere con él. */
export const diesWithTarget = (defenderId) => defenderId === 'heroe-el-segador'

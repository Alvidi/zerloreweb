/**
 * Habilidad de rol: lo que hace una unidad por pertenecer a su rol.
 *
 * El reglamento solo dice que existen; el texto vive aquí porque tiene que
 * leerse en la ficha. Un Héroe tiene dos roles (Héroe y el de su tipo) y
 * aplica las dos.
 */
const ROLE_ABILITIES = [
  ['Héroe', 'No se le puede disparar desde más de 12".'],
  ['Soldado', 'Su Valor cuenta doble dentro de un puesto de mando.'],
  ['Élite', 'Gana 1 dado de ataque contra unidades de rol Soldado.'],
  ['Movilidad', 'Puede repetir el dado al Correr o al Cargar.'],
  ['Pesado', 'Aunque esté trabada, puede elegir entre atacar cuerpo a cuerpo o disparar a una unidad que no esté en contacto con ella.'],
  ['Fuego pesado', 'Puede disparar a una unidad enemiga aunque esté trabada.'],
  ['Especial', 'Cuando es destruida, la unidad que la destruyó pierde 1 Vida.'],
]

const normalize = (value) =>
  String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()

const BY_ROLE = new Map(ROLE_ABILITIES.map(([role, text]) => [normalize(role), text]))

/** Texto de la habilidad de un rol, o cadena vacía si ese rol no tiene. */
export const getRoleAbility = (role) => BY_ROLE.get(normalize(role)) || ''

/** "Héroe, Especial" → ['Héroe', 'Especial']; "Soldado" → ['Soldado']. */
export const splitRoles = (rol) => String(rol || '').split(',').map((part) => part.trim()).filter(Boolean)

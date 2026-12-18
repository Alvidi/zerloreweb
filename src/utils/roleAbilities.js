/**
 * En una unidad, el rol es solo una etiqueta: no da ninguna regla.
 * La Pasiva de rol la lleva el Héroe y viene escrita en su perfil (heroes.json).
 */

/** "Héroe, Especial" → ['Héroe', 'Especial']; "Soldado" → ['Soldado']. */
export const splitRoles = (rol) => String(rol || '').split(',').map((part) => part.trim()).filter(Boolean)

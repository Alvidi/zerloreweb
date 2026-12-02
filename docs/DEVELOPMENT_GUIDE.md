# ZeroLore Web - Guia tecnica (para devs y agentes)

Este documento existe para que, aunque cambie el contexto o entre otro agente, se pueda continuar el trabajo sin romper el flujo del proyecto.

## 1) Arranque rapido

- Instalar deps: `npm install`
- Desarrollo: `npm run dev`
- Lint: `npm run lint`
- Build: `npm run build`

SEO/Deploy:
- Definir `VITE_SITE_URL=https://tu-dominio.com` en Netlify para generar `canonical`, `robots.txt` y `sitemap.xml` absolutos.

## 2) Mapa del proyecto

- Pagina principal: `src/pages/Home.jsx`
- Reglamento: `src/pages/Reglamento.jsx`
- Generador: `src/pages/Generador.jsx`

Datos:
- Facciones ES: `src/data/factions/jsonFaccionesES/*.json`
- Facciones EN: `src/data/factions/jsonFaccionesEN/*.en.json`
- Reglamentos ES/EN: `src/data/spanish` y `src/data/english`

## 2.1) Arquitectura de reglamento (actual)

Archivos clave:
- Render y orquestacion: `src/pages/Reglamento.jsx`
- Textos fuente ES/EN: `src/data/spanish/*.md` y `src/data/english/*.md`
- Estilos de reglamento y galerias: `src/App.css`

Notas practicas:
- `Reglamento.jsx` renderiza Markdown y luego inserta galerias visuales dentro del HTML segun secciones concretas.
- Ahora mismo hay inserciones para doctrinas, puestos de mando, banderillas, activacion, estados y dano.
- Si cambia el texto de un heading o un parrafo clave en Notion/Markdown, revisar esos hooks.
- El PDF del reglamento tambien replica estas galerias, asi que cualquier insercion visual nueva debe revisarse en web y PDF.

## 2.2) PDF del generador de ejercito

Regla importante:
- El PDF de fichas del `Generador` no debe reconstruirse desde la maquetacion DOM ni pasar por flujos tipo print-preview.
- La exportacion debe usar el renderer propio por canvas definido en `src/pages/Generador.jsx`.
- Si hay que ajustar calidad o encaje en pagina, tocar parametros del renderer/exportador propio de forma incremental y validada.
- No cambiar a `html2canvas`, captura de navegador, rasterizacion externa o librerias nuevas para las fichas sin aprobacion explicita de Alberto.

Motivo:
- La maquetacion de las fichas esta ajustada a mano. Reconstruirla con otro motor desplaza textos, cambia fuentes o rompe posiciones.
- Ante duda, dejar el sistema anterior funcionando antes que introducir una estrategia nueva.

## 3) Traducciones y UX

- Textos globales: `src/i18n/translations.js`
- Cualquier texto nuevo debe salir en ES/EN.

## 4) Checklist antes de cerrar cambios

- `npm run lint` pasa
- `npm run build` pasa

## 5) Convenciones practicas para no romper

- Cambios pequenos e incrementales (habilidad por habilidad).
- Evitar mezclar refactor + regla nueva grande en el mismo paso si no hace falta.
 - Si dudas del alcance de una regla, documentarlo aqui antes de codificar.

## 6) Protocolo obligatorio de traducciones y contenido

Regla:
- Si entra contenido nuevo en español (MD/JSON), hay que dejar tambien su par en ingles o marcar explicitamente que queda pendiente.

Nunca cerrar cambios de contenido "a medias" sin dejar trazabilidad.

## 7) Regla especial cuando Alberto pasa contenido nuevo

Asuncion por defecto:
- Alberto suele pasar contenido en español.

Comportamiento esperado del agente:
1. Actualizar contenido fuente en `src/data/...` (reglamentos `.md`, facciones `.json`).
2. Mantener paridad ES/EN del bloque modificado.
3. Revisar terminologia de juego (Save, Cover, Charge, etc.) para mantener consistencia.
4. Validar app (`lint`, `build`).

## 8) Definicion de "terminado"

Un cambio se considera terminado cuando:
- No rompe compilacion.
- Mantiene consistencia ES/EN.
- Queda documentado que scripts se ejecutaron y que validaciones pasaron.

## 9) Manera de trabajar (Alberto + IA)

Este proyecto se mantiene con un flujo incremental y muy controlado.

Reglas de colaboracion:
- Implementar una cosa cada vez (habilidad por habilidad, ajuste por ajuste).
- No meter cambios grandes "de golpe" sin validar en pasos intermedios.
- Si hay ambiguedad de reglas, parar y confirmar antes de asumir logica nueva.
- Priorizar claridad del log de combate sobre texto redundante.
- Mantener siempre paridad ES/EN en contenido y traducciones.
- Al cerrar cada bloque, dejar trazabilidad:
  - que se toco
  - por que
  - como se valido

Convencion de entrega recomendada:
1. Resumen corto de cambios
2. Archivos tocados
3. Validaciones ejecutadas
4. Pendientes claros (si existen)

## 10) Flujo operativo de contenido y traducciones

Esta seccion define el SOP obligatorio cuando Alberto pasa contenido nuevo (normalmente en espanol).

### 13.1 Regla principal

Cuando entra contenido nuevo en ES, el proyecto debe quedar consistente en:
- MD ES/EN (cuando aplique en reglamento)
- JSON ES/EN (cuando aplique en facciones)
- UI bilingue (labels y textos en `translations.js`)

Nunca cerrar cambios con solo un idioma actualizado si el feature ya existe en ambos.

### 13.2 Caso A: Alberto pasa datos de facciones (normalmente ES)

Objetivo:
- Actualizar `jsonFaccionesES`
- Mantener `jsonFaccionesEN` alineado
- Validar que el juego no se rompe

Pasos:
1. Actualizar JSON ES en `src/data/factions/jsonFaccionesES/*.json`.
2. Reflejar cambios equivalentes en EN (`src/data/factions/jsonFaccionesEN/*.en.json`).
3. Revisar calidad de nombres EN (armas/unidades/habilidades) y corregir traducciones raras.
4. Validar app:
   - `npm run lint`
   - `npm run build`

Notas:
- Si una habilidad nueva no esta mapeada, anadirla en `weaponAbilities.js` segun corresponda.

### 13.3 Caso B: Alberto pasa reglamento (ES)

Objetivo:
- ES y EN alineados por secciones
- Tabla de contenidos coherente

Pasos recomendados:
1. Actualizar `.md` ES en `src/data/spanish/`.
2. Actualizar su equivalente EN en `src/data/english/`.
3. Revisar TOC/render final en `Reglamento.jsx`.
4. Validar app:
   - `npm run lint`
   - `npm run build`

Regla:
- No hacer traduccion ciega. Revisar terminos de juego (Save, Cover, Charge, etc.) para mantener consistencia.

### 13.4 Checklist de paridad ES/EN

Antes de cerrar:
- Existe version ES y EN del contenido tocado.
- Los mismos bloques/entidades existen en ambos lados.
- Naming consistente con el resto del juego.
- No se han perdido IDs o estructura.

### 13.5 Donde se rompen cosas normalmente

- Traducciones automaticas literales en habilidades (cambian sentido de regla).
- Cambios en un solo idioma.
- Nombres de habilidad no mapeados al `effectKey`.
- No ejecutar auditoria tras sync de reglamento.

## 11) Organización de la web — 18/10/2026

- Notion solo se modifica cuando Alberto lo pide expresamente. Las plantillas y los cambios de interfaz se mantienen en el código; no se guardan automáticamente en Notion.
- `/reglamento` muestra exclusivamente el reglamento. La pestaña Tokens se ha retirado; sus ilustraciones dentro del reglamento se conservan.
- Batalla se ha retirado por indicación de Alberto para centrarnos en las plantillas. Se conserva `src/data/spanish/guerra-total.md` y el soporte del documento para retomarlo más adelante.
- `/batalla` redirige a Ejércitos; no tiene página ni entrada de navegación. `/reglamento` muestra las reglas generales, también con parámetros antiguos.
- Ejércitos incorpora dos plantillas de inicio por estilo para 70, 150 y 200 de Valor (70 por defecto). A 70, 150 y 200 se incluyen exactamente tres, cuatro y cinco tipos de tropa, respectivamente, más un Héroe y dos tipos de Equipamiento. Se repiten miniaturas de los perfiles principales y se añaden apoyos relacionados con la estrategia. El plan de cada tamaño explica la función de esos apoyos. Se eligen composiciones completas; no se mezclan paquetes que añadan perfiles sueltos. Los costes de tropas y equipo se leen del catálogo, se suman juntos y se filtran propuestas incompletas o que excedan el Valor seleccionado. Al aplicarlas también se carga el Equipamiento en el borrador y en la exportación existente. No constituyen una garantía de equilibrio en mesa. Las cantidades son miniaturas, sin imponer ni multiplicar habilidades de escuadra.
- `ArmyDraftProvider` conserva miniaturas, imágenes, equipamiento y pestaña durante la navegación dentro de la app. Recargar o cerrar la página sigue reiniciando el borrador; no se añaden datos a localStorage.
- Los escenarios preparados y sus reglas especiales siguen pendientes de diseño con Alberto.
- Idioma: el sitio sigue configurado solo en español (`I18nContext`). La traducción inglesa de la nueva interfaz y las plantillas queda pendiente junto con el resto del contenido hasta reactivar EN.
- Sincronización solicitada el 18/10: Perforante queda sin niveles, con efecto fijo de empeorar en 1 la Defensa. Se retiraron las diez referencias numeradas de la tabla activa de unidades y Héroes en Notion, se sincronizaron los catálogos y la tabla del reglamento web, y se eliminó el código que interpretaba niveles. Los demás perfiles, costes y el Equipamiento ya coincidían con la fuente; se conservan las correcciones editoriales y las ilustraciones de la web.
- Validación de esta entrega: `npm run lint`, `npm run build` y `git diff --check` completados sin errores. Vista local de las plantillas actualizada. La compilación local mantiene el aviso existente de URL pública ausente para los artefactos SEO.

- Introducción del reglamento actualizada el 20/10/2026 desde el texto aprobado en Notion: uso de cualquier miniatura, acuerdo de ambientación, elección del Héroe y preparación con unidades, equipamiento o plantillas. Sustituye la apertura antigua; no cambia los perfiles ni las reglas de combate. La traducción de esta introducción a EN queda pendiente mientras el sitio siga solo en español.

## Sincronización aprobada — 22/10/2026

- Flujo acordado con Alberto: mostrar primero aquí cualquier propuesta de texto o cambio de reglas; escribir en Notion solo después de su aprobación; pasar a la web únicamente cuando lo solicite. Publicar en main requiere su petición. Esta entrega actualiza la web local y no modifica Notion.
- Fuentes leídas: REGLAMENTO (`3f7087d9-4b33-80e8-8160-f2659e8f9532`) y Unidades, Armas, equipamiento (`3bf087d9-4b33-8002-815a-ff8082001095`), versiones del 22/10.
- Combate: contacto peana con peana persistente; continuar el combate sin nueva carga; retirada con Movimiento normal que consume la activación e impide atacar durante el resto de la fase; restricciones de disparo en contacto; desplazamientos por habilidades y aplicación a escuadras. Se mantiene la ausencia de respuesta automática del defensor, salvo habilidad o Equipamiento.
- Empujón desplaza 3" o hasta donde permita el espacio, después de todos los ataques incluido el Héroe; Cadena mantiene el contacto. Explorador puede formar escuadras de cuatro. Infantes y Hostigadores admiten seis; Asaltante cuatro; Bastión y Paladín siguen en tres. Curación del Soporte recupera 1D6 Vida, tal como figura en Notion. No se modifican costes ni otras estadísticas.
- Se actualizan los diagramas de carga, activación, secuencia de ataque y ataque en escuadra, conservando las 22 inserciones y el flujo existente de PDF. Se retiran tres indicaciones antiguas de Exploradores individuales en las plantillas.
- Se mantienen las diferencias editoriales previas de la web: el perfil de armas cuerpo a cuerpo no muestra Alcance, y se usa la grafía Contraataque. El resto del texto del reglamento coincide con Notion, descontando formato e ilustraciones. La traducción EN queda pendiente mientras el sitio continúe solo en español.
- Validación: `npm run lint`, `npm run build`, `git diff --check`; comprobación de las 16 unidades y sus habilidades frente a Notion, conservación de los 22 diagramas y disponibilidad de las 24 plantillas con sus presupuestos, número de tipos y equipamiento. No existe actualmente un script `battle:smoke`.
- La compilación local conserva el aviso de URL pública ausente para SEO. La revisión visual automatizada no se pudo realizar: el navegador integrado bloqueó la lectura de la página. Servidor local iniciado en el puerto 5173.

- Ilustración de retirada añadida a petición de Alberto: `retreatDiagram` debajo de Retirarse del combate. Conserva los componentes SVG, colores, tipografía y vista cenital existentes; muestra contacto inicial, retirada válida, falta de salida y restricciones de activación/escuadra. Se integra en la misma inserción de web/PDF (23 diagramas), sin modificar reglas ni Notion. EN pendiente como el resto del reglamento.

# Portadas y cabecera compartida

`main` utiliza el hero editorial «De mirar la bolsa a operar en ella.», con
retícula, resplandores y degradado de los tokens de Acciones UD. La variante
`alternativa-portada` mantiene su fotografía y su composición principal.
Solo `components/Hero.tsx` difiere entre las versiones; la cabecera, el resto
de las secciones y los estilos compartidos se mantienen sincronizados.

La cabecera es una cápsula sticky en flujo, con margen y máximo de 96rem.
Conserva las rutas, los estados de sesión, los roles, los controles de idioma
y tema y el menú móvil. El enlace del hero editorial apunta a `#acciones`,
el identificador real de la siguiente sección.

Las tarjetas periféricas usan logos locales mediante `AssetLogo`, símbolos y
nombres de empresas. Son decorativas y no presentan precios, variaciones ni
estados de apertura inventados. El diseño no añade consultas de cotizaciones,
servicios externos ni scripts del HTML de referencia.

La tipografía sigue siendo Plus Jakarta Sans. Colores, superficies y sombras
proceden de `tokens.css`, incluidos los nuevos tokens de retícula y resplandor.
Los elementos periféricos se ocultan en anchos menores; las ventajas se apilan
en móvil. Los movimientos de entrada terminan antes de cinco segundos y se
desactivan con `prefers-reduced-motion`. El título tiene alternativa de color
legible en modo de colores forzados.

En portátil (hasta 96rem) o ventanas bajas (hasta 52rem de altura), las tarjetas
se distribuyen en filas separadas del contenido, con título y franja de ventajas
más compactos. Así no se cruzan con la insignia ni con las ventajas. La última
ventaja dice «Cuentas protegidas» / «Protected accounts».

La entrada del resplandor, del degradado y de las tarjetas es más visible y
termina antes de cinco segundos. Después, un efecto de profundidad acompaña el
ratón mediante `requestAnimationFrame`, sin renders de React por movimiento.
Solo funciona con puntero preciso; se restablece al salir, se desactiva al
solicitar movimiento reducido y retira los listeners al desmontar el hero.

`playwright.hero.config.ts` cubre las dos variantes, claro/oscuro, ES/EN,
desbordamiento, superposición de decoraciones, navegación móvil y enlace de
exploración. Incluye ventanas de portátil desde 1280 × 600, separación de las
tarjetas respecto de todo el contenido y respuesta del movimiento a las
preferencias del sistema. Las APIs se interceptan con respuestas controladas.

La comprobación de separación utiliza los rectángulos de la insignia, el título
y la lista de ventajas, además de cada tarjeta. No usa el ancho del contenedor
padre como sustituto del contenido visible. También comprueba entre sí las
tarjetas y su separación respecto de la cabecera.

La prueba de profundidad realiza movimientos reales de ratón dentro de
`expect.poll` mientras termina la hidratación. Así no depende de que un único
evento inicial ocurra después de registrar los listeners. Verifica que el
desplazamiento cambia con el puntero y vuelve a cero al solicitar movimiento
reducido, sin esperas artificiales. Acepta las dos serializaciones equivalentes
de CSS para la traslación nula: `0px` y `0px 0px`.

La variante fotográfica conserva su hero; la prueba de parallax editorial se
omite explícitamente en esa variante. Las comprobaciones de cabecera, lectura,
temas, idioma y desbordamiento sí se ejecutan en ambas.

Verificación del ajuste: 15 casos aprobados en main entre Chromium, Firefox y
WebKit; en alternativa, cuatro casos aprobados en Chromium y la prueba editorial
de movimiento omitida por conservar la fotografía. Build webpack de alternativa
correcto. Se revisaron capturas de 1334 × 600 en español claro/oscuro, además de
1440 × 1000, 2560 × 1000 y móvil de 390 × 1000. Estas comprobaciones usan ventanas
emuladas; no certifican dispositivos físicos ni servicios externos.

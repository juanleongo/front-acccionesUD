# Integración de Prémium, sesión y cuentas vinculadas

Revisión del 29 de noviembre de 2026.

## Cambios recibidos

Se descargó `origin/main` y se incorporó por fast-forward el commit de Juan León
`d6eb44c`, sobre nuestro `658bc69`. Incluye:

- Catálogo y contratación mensual/anual, retorno de Stripe, consulta de estado,
  cancelación al final del período e historial/detalle de pagos.
- Listas de seguimiento y alertas de precio, condicionadas a `is_premium` real.
- Renovación de sesión por cookies ante un 401, coordinación de solicitudes
  concurrentes, reintento único y manejo de errores recuperables.
- Información enmascarada de la cuenta bancaria aprobada seleccionada.

No se modificaron el backend, los contratos generados ni las credenciales.
No se añadieron dependencias. No se hicieron pagos ni operaciones de cuenta reales.

## Adaptación de interfaz

La sección **Premium** del dashboard y las rutas `/subscription/success` y
`/subscription/cancel` utilizan las consultas reales incorporadas por el compañero.
La ruta `/vista-previa` continúa siendo una revisión aislada con ejemplos; sus
datos no se importan desde el módulo real.

- Tarjetas de planes y resumen de suscripción con gradientes y tokens existentes.
- Botón primario con `--color-on-button`, acciones secundarias y destructivas
  diferenciadas, foco visible y controles de al menos 44 px.
- Carga inicial circular; las consultas de fondo conservan el contenido.
- Historial de pagos convertido en tarjetas con etiquetas visibles en móvil.
- Contratación, cancelación y eliminación de alertas en diálogos con cierre,
  Escape, foco nativo y bloqueo durante la operación. Se conserva el consentimiento
  obligatorio del flujo de contratación/cancelación.
- Logos de instrumentos con `AssetLogo`, estados semánticos, explicación de
  condiciones inclusivas y conservación visual de precios con hasta 8 decimales.
- Fechas de pagos y alertas formateadas explícitamente en `America/New_York`.
- No se muestra el identificador interno de factura como descripción del pago.
- Cabecera propia para los retornos de Stripe, con idioma, tema y regreso al panel.
- Superficie de detalle bancario adaptada al estilo del resto de Billetera.

Se mantienen consultas, endpoints, cuerpos, bloqueo contra doble envío,
invalidación, cursores, validaciones y pruebas del compañero. En particular,
`premium-api.ts`, `session-refresh.ts`, `fetch-transport.ts` y sus pruebas no se
reescribieron para sustituir su lógica.

La presentación se separó en `PremiumBilling.tsx` (suscripción, planes y pagos),
`PremiumUi.tsx` (dinero, estados, vacíos y diálogo) y `SubscriptionReturnPage.tsx`.
`PremiumPanel` conserva la orquestación; `PremiumTools` conserva las consultas y
mutaciones de listas/alertas. `premium-errors.ts` traduce los errores HTTP a
mensajes del producto sin exponer códigos o rutas internas.

## Reglas funcionales conservadas

- La URL de retorno de Stripe no concede acceso: `users/me` y la suscripción
  consultada siguen siendo la autoridad. La consulta de confirmación es acotada,
  con actualización manual posterior.
- No se consulta `/watchlists` ni `/price-alerts` sin acceso Prémium confirmado.
- El Checkout usa exclusivamente una URL HTTPS válida de `checkout.stripe.com`.
- Cancelar no quita el acceso anticipadamente: se conserva el período contratado.
- Las mutaciones no se reintentan automáticamente; mantienen cuerpo y consentimiento.
- La paginación de pagos conserva el cursor del servidor y 10 registros por página.
- La codificación de símbolos con barra en los paths se conserva.
- La renovación automática mantiene cookies HttpOnly y la política de un solo
  reintento, sin convertir errores de red/503 en cierre de sesión.

## Dos portadas, mismas funciones

La portada está unificada con la alternativa salvo `components/Hero.tsx`.
Main conserva la presentación con título centrado; la alternativa conserva la
foto. El resto de `src`, incluidos Premium y las rutas de suscripción, coincide
entre las dos copias. Ver también `landing-pricing.md`.

- `main`: carpeta habitual `front-acccionesUD`; contiene el commit recibido y los
  ajustes de interfaz pendientes de commit.
- `alternativa-portada`: copia de trabajo independiente en
  `scratch/frontend-integration-2026-11-28-151136/alternativa-portada`, creada sobre
  la rama existente, sin crear una rama nueva. Contiene la misma integración como
  cambios pendientes y mantiene su portada con fotografía.

El respaldo anterior a la descarga está en
`scratch/frontend-integration-2026-11-28-151136/before-integration.bundle`.
Las dependencias de la copia alternativa reutilizan la instalación local mediante
una unión de directorio. Los archivos `.env.local` permanecen ignorados por Git.
No se ejecutó `git commit` ni `git push`.

## Verificación

`npm run check` valida formato, lint, TypeScript, fronteras, OpenAPI y las pruebas
existentes, incluidas las nuevas del compañero. `npm run build` comprueba las
rutas de producción, incluidas las dos de retorno de suscripción.

`npx playwright test --config playwright.premium.config.ts` prueba la integración
con respuestas controladas, sin contactar Stripe ni modificar cuentas reales:

- Claro/oscuro y ES/EN en Chromium, Firefox y WebKit.
- Anchos 320, 390, 768, 1440 y 2560; horizontal 844×390.
- Suscripción, herramientas, estado alcanzado, precisión del precio y pagos.
- Confirmaciones, formularios, restricciones para cuenta estándar, cancelación
  conservando acceso, creación de listas/alertas y eliminación confirmada.
- Datos bancarios seleccionados en móvil y paginación por cursor.

La validación usa viewports emulados; no certifica dispositivos físicos ni la
disponibilidad de los proveedores externos.

Resultados de la integración inicial (28 de noviembre):

| Copia                 | Comprobaciones                                    | Producción                              | Navegadores                                            |
| --------------------- | ------------------------------------------------- | --------------------------------------- | ------------------------------------------------------ |
| `main`                | `npm run check`: 54 suites, 239 pruebas correctas | `npm run build` con Turbopack, correcto | 15 escenarios correctos                                |
| `alternativa-portada` | `npm run check`: 54 suites, 238 pruebas correctas | `npm run build -- --webpack`, correcto  | 15 escenarios correctos; pasada final tras pulir móvil |

La diferencia de una prueba corresponde a los archivos de portada propios de
cada rama. Las pruebas originales de Prémium también se repitieron tras el
último ajuste de cabeceras y botones móviles: 6/6 correctas.

En la copia alternativa, Turbopack restringe la resolución de dependencias fuera
de su raíz cuando `node_modules` es una unión hacia la instalación principal.
Se utilizó Webpack para comprobar esa copia sin cambiar `next.config.ts` ni
instalar dependencias nuevas. El build normal de `main`, que tiene su instalación
local, pasó con Turbopack.

Auditoría estática de la integración inicial: cero errores nuevos; quedan los 16 avisos informativos de
`nowrap` ya existentes. Se compararon los archivos compartidos de ambas copias
por hash y se verificó que ninguna portada tuviera modificaciones. La renovación
de sesión y los adaptadores API coinciden con el commit recibido.

## Renovación visual compartida del 29 de noviembre

La dirección visual de la portada alternativa se aplica tanto al bloque público
de planes como al espacio Premium: títulos con el degradado del sistema, cifras
destacadas, superficies con profundidad, tarjetas alineadas y contenido con
jerarquía editorial. La suscripción actual se distingue del catálogo; las listas
y las alertas muestran sus cantidades únicamente tras una respuesta correcta.

El ahorro del plan anual dentro de la cuenta se calcula solo para presentación
a partir de ambos precios del catálogo autenticado y únicamente si coinciden
las divisas y existe ahorro. No utiliza los precios de referencia de la portada
ni cambia los importes del checkout. Los períodos de cobro y la renovación se
explican junto al catálogo. Se conserva el consentimiento y los mismos cuerpos
de contratación, cancelación y mutaciones de seguimiento.

Respaldo antes de unificar:
`scratch/landing-premium-unification-2026-11-29/main-before.zip` y
`alternativa-before.zip`. No se hicieron commits, push ni despliegues.

La revisión de unificación pasa formato, lint, tipos, fronteras, OpenAPI y
54 suites / 238 pruebas unitarias en ambas copias. Ambas generan el build de
producción. La auditoría conserva 17 avisos de nowrap, sin errores: el aviso
adicional corresponde al nombre compacto de marca de la portada alternativa,
comprobado en móvil por las pruebas responsive. No se modificó el backend.

Pruebas de navegador de la unificación: 15 casos de portada/planes y 15 de
Premium correctos por copia (60 en total), en Chromium, Firefox y WebKit,
claro/oscuro y ES/EN. Incluyen 320–2560 px, paisaje, diálogos, restricciones de
cuenta estándar y cuerpos de mutaciones. Se revisaron capturas en escritorio y
móvil; los proveedores y pagos reales no se ejecutaron.

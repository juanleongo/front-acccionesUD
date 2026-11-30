# Planes y precios en la portada

Revisión: 29 de noviembre de 2026.

La portada incluye una comparación entre cuenta estándar, Premium mensual y
Premium anual, después de los pasos de inicio y antes del bloque de seguridad.
El menú y el pie enlazan a `#planes`. La implementación compartida conserva las
dos presentaciones principales de `main` y `alternativa-portada`.
Desde la unificación, el único archivo de `src` diferente entre ambas copias es
`src/features/landing/components/Hero.tsx`: main conserva el título centrado y
la alternativa conserva la fotografía. Todas las demás secciones, incluido el
explorador con `PublicMarketTable`, dispositivos, comisiones, planes, seguridad
y pie, usan la versión alternativa. Los estilos del hero clásico viven en
`classic-hero.module.css`, fuera de los estilos compartidos.

## Información y contratación

- Cuenta estándar: sin cuota de suscripción; exploración, gráficos, órdenes
  simuladas, portafolio, movimientos y reportes.
- Premium mensual: referencia de 12 USD al mes.
- Premium anual: referencia de 120 USD en un único cobro anual; equivalente a
  10 USD al mes y ahorro de 24 USD frente a doce pagos mensuales.
- Ambas periodicidades Premium incluyen las mismas herramientas: hasta 20 listas,
  50 símbolos por lista y alertas de precio con pausa y reactivación.
- Se explica la renovación automática, la cancelación al final del período y la
  diferencia entre cuota de suscripción y costos de operaciones.

Las tarifas se contrastaron con `backend/src/acciones_ud/wallet/domain/subscriptions.py`.
Los límites se contrastaron con el dominio de listas de seguimiento del backend.
No se modificó el backend. El catálogo de planes requiere autenticación; la portada
no inventa un endpoint público ni hace consultas privadas de planes sin sesión.

`src/features/landing/data/subscription-pricing.ts` contiene exclusivamente la
referencia editorial pública. No es un respaldo para pagos, saldos o datos de
cuenta. La disponibilidad y el importe se confirman mediante la API de
suscripciones dentro de la cuenta antes del pago. Al cambiar tarifas o límites,
actualizar esta referencia junto con la información pública.

Los visitantes pasan a registro o inicio de sesión. Los usuarios autenticados
pueden acceder a `/dashboard/premium`, que reutiliza `Dashboard` y sus controles
de sesión existentes. El enlace no inicia compras ni modifica una suscripción.
La consulta de usuario comparte clave y lector de React Query con la cabecera.

## Diseño y comprobación

CSS Modules y tokens existentes para colores, degradados, superficies, tipografía
y foco. Tarjetas alineadas mediante subgrid en escritorio y apiladas en móvil.
Los textos y etiquetas están disponibles en español e inglés. La navegación se
compacta antes de que los enlaces choquen con los controles de cuenta.

- `npm run check`: correcto; 54 suites, 238 pruebas en ambas copias.
- Build de producción correcto en ambas portadas. La alternativa se verificó con
  `npm run build -- --webpack` porque su worktree temporal comparte node_modules
  mediante una unión externa, incompatible con la raíz de Turbopack.
- `npx playwright test --config playwright.pricing.config.ts`: 15 casos correctos
  por portada en Chromium, Firefox y WebKit.
- Claro/oscuro y ES/EN; anchos 320, 390, 768, 1100, 1440, 1600 y 2560 px, más
  paisaje 844 × 390. Se verifica desbordamiento, alineación de precios, separación
  de navegación, menú móvil y acceso al módulo Premium sin iniciar checkout.
- Auditoría UX estática sin errores nuevos: conserva 17 avisos informativos de
  nowrap de las secciones compartidas. Capturas revisadas en escritorio y móvil.

Las pruebas interceptan las APIs con fixtures controlados y no realizan pagos.
La portada desplegada en Render se revisó como referencia; estos cambios quedan
locales, pendientes del commit, push y despliegue que realice el usuario.

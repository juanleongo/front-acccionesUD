# Preferencias de órdenes y portafolio

Trazabilidad: preferencias de usuario, módulos de órdenes y portafolio.
Contratos desplegados revisados el 30/11/2026 en
https://acciones-ud-backend-4xaa.onrender.com/openapi.json.

- GET/PUT /api/v1/users/preferences/orders: tipo predeterminado, límite diario
  entero de 1 a 1000, umbral positivo de hasta 999999999.99 USD y confirmación
  adicional. El tipo guardado inicializa nuevas órdenes sin modificar borradores
  en curso ni órdenes existentes. Los controles del servidor siguen siendo
  la autoridad para límites y autorización al previsualizar/enviar.
- GET/PUT /api/v1/users/preferences/portfolio: vista, ordenación, dirección y
  umbral de ocultación en USD no negativo, máximo 999999999.99.
- Controles en las vistas respectivas. Mensajes de carga, error y guardado,
  validación personalizada, sin guardado optimista ni envío doble.
- El portafolio adopta la vista guardada; sus botones de vista también guardan
  esa preferencia conservando el resto. Al guardar se vuelve a consultar posiciones
  para aplicar el orden y umbral que resuelve el backend.
- Respuestas validadas con Zod, textos ES/EN, estilos con tokens.
- Pruebas con respuestas simuladas; no se modificaron preferencias de cuentas
  reales ni el backend.

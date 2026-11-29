# Notificaciones del usuario

Trazabilidad: RF-26 (canales y notificaciones), identidad y preferencias.

- Campana y sección del dashboard conectadas a GET /api/v1/notifications.
- Consulta autenticada de hasta 100 avisos, caché por usuario, cancelación al
  abandonar la vista y actualización cada 30 segundos con la vista activa.
- Orden cronológico descendente, filtros locales por evento y fechas de
  Colombia, paginación local de diez registros y detalle expandible.
- Estados de carga, error recuperable, respuesta vacía y filtros sin resultados.
- Preferencias mediante GET/PUT /api/v1/users/preferences/channels, enviando
  únicamente los cambios; in_app permanece habilitado. SMS es simulado.
- PUT /api/v1/users/me/telegram vincula un chat o lo desvincula con null.
- Sin cambios de backend. No simula estados leído/no leído, contador de
  pendientes, eliminación, archivo ni paginación histórica del servidor.
- Sin envíos externos durante la validación. Pruebas con respuestas simuladas.
- ES/EN, tokens de tema, teclado y adaptación a pantallas pequeñas.

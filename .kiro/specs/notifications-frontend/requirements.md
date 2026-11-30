# Notificaciones del usuario

## Avisos globales (RF-26, RF-27)

- Monitor montado en el dashboard autenticado: consulta cada 5 segundos con la
  pestaña activa y al volver a enfocarla o recuperar conexión.
- Comparte la caché por usuario con la bandeja. La primera respuesta establece
  el historial; solo IDs nuevos generan avisos, sin repetirlos en consultas posteriores.
- Cola accesible de avisos persistentes hasta cerrarlos o abrir la bandeja.
  Incluye aceptación de comisionista (broker_link_updates, status active),
  apertura y cierre de mercados; soporta los demás eventos existentes.
- Se detiene al salir del dashboard o cerrar sesión. No representa estado leído
  persistente ni modifica preferencias o datos del backend.
- Es actualización periódica, no push: la latencia depende de la generación
  del evento en el backend y de la siguiente consulta. La API entrega hasta
  100 avisos; no permite recuperar eventos que queden fuera de esa ventana.

Trazabilidad: RF-26 (canales y notificaciones), identidad y preferencias.

- Campana y sección del dashboard conectadas a GET /api/v1/notifications.
- Consulta autenticada de hasta 100 avisos, caché por usuario compartida con el
  monitor global. La bandeja independiente actualiza cada 30 segundos; dentro
  del dashboard recibe además las consultas del monitor cada 5 segundos.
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

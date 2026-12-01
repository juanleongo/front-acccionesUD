# Dashboard profesional del comisionista

El espacio profesional se centra en clientes vinculados, solicitudes de
vinculación, propuestas, revisión de órdenes y la ficha del directorio.
El menú distingue estas tareas del espacio personal de inversión. El cambio
al espacio personal exige el rol `investor`; solo entonces se consultan la
billetera y el estado KYC. El perfil profesional de cuenta muestra datos y
seguridad, sin preguntar nivel de inversionista ni promover un trámite KYC.
La ficha pública se edita desde el portal de clientes y propuestas.

Los accesos del resumen conservan el contexto: «Proponer» selecciona al cliente
elegido; «Abrir» consulta la propuesta elegida aunque esté fuera de la primera
página; las aceptadas se consultan por estado. Una página con cursor siguiente
se representa como un mínimo `N+`, nunca como un total completo. Los fallos de
consulta no se convierten en cero clientes, cero pendientes o ausencia de reseñas.
Las consultas profesionales se actualizan cada 30 segundos sin interrumpir la
lectura con indicadores de carga durante actualizaciones de fondo.

## Acciones y permisos

- Vínculo activo: consultar inversiones y preparar propuestas para el cliente.
- La autorización de operación delegada y la revisión previa son permisos
  distintos, otorgados por el inversionista. El comisionista no los activa.
- Crear una propuesta no exige autorización de trading; aprobar su conversión
  sí exige la autorización vigente que comprueba el backend.
- El inversionista acepta su versión; el comisionista aprueba o declina con
  evidencia. La aprobación crea una orden y no equivale a una ejecución.
- Revisar una orden permite aprobarla o devolverla con comentario, con las
  validaciones y decisiones finales del servidor.
- La terminal personal no se ofrece como forma de ejecutar la propuesta de un
  cliente. Las comisiones mostradas como valores confirmados deben proceder de
  la operación; se retiró la promesa fija de 2% y distribución 60/40 del resumen.

## Datos disponibles para revisión de órdenes

Se conserva el tipo real (mercado, límite, stop, stop con límite o trailing),
precios límite y de activación, distancia del trailing, clase y vigencia. No se
interpreta un tipo desconocido como mercado ni se inventa un precio cero.

El `OrderSummary` actual de la cola no incluye identidad del inversionista ni
los precios de los legs `take_profit`/`stop_loss` de una bracket. Tampoco existe
un GET de detalle completo accesible al comisionista antes de aprobar. La UI
muestra el ID y explicita los datos no disponibles. Para completar esa
inspección, el backend debe incluir esos campos en el resumen o exponer un
detalle autorizado al broker; no se consultan órdenes personales para deducirlos.

Pruebas: navegación por rol, perfil profesional, mantenimiento del cliente y
propuesta seleccionados, errores/cargas/paginación y tipos avanzados de orden;
revisión adaptable en ES/EN y claro/oscuro de 320px a 2560px. El backend se usa
como referencia de contrato y no se modifica.

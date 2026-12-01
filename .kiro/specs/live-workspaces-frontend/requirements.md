# Datos de las vistas operativas

El contrato de integración es el [OpenAPI desplegado](https://acciones-ud-backend-4xaa.onrender.com/openapi.json). El frontend consultará los servicios mediante el transporte HTTP compartido.

- Inversionista. El patrimonio, efectivo retirable y poder de compra se presentan con los valores del custodio. Cuando falta un dato se presenta como no disponible. Las comisiones del mes usan los totales de `/api/v1/commissions` e identifican los totales parciales. El costo estimado de una orden se consulta en su vista previa.
- Comisionista. El directorio, la reputación y las operaciones usan el perfil y los registros de la API. Si falta el dato de experiencia, se muestra un guion.
- Administración. La matriz usa `/api/v1/admin/roles` y `/api/v1/admin/permissions`. El directorio conserva el estado que devuelve la API. Si falta el rol de una cuenta, se muestra un guion.
- Portada. El carrusel público conserva los perfiles y métricas de demostración, identificados como tales. El directorio y los precios Premium requieren sesión. La antigua ruta `/vista-previa` redirige al dashboard.

La revisión de solo lectura del despliegue confirma la publicación de las rutas. Los flujos de cuenta se comprueban con respuestas de prueba. El entorno de custodia sigue siendo Alpaca sandbox y los avisos por SMS dependen del mecanismo que proporciona el backend.

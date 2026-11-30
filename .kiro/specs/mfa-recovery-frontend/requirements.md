# Regeneración de códigos MFA

Trazabilidad: RF-02, identidad y recuperación de acceso.

- Contrato desplegado consultado el 30/11/2026 en
  https://acciones-ud-backend-4xaa.onrender.com/openapi.json.
- POST /api/v1/users/me/mfa/recovery-codes usa cookie de sesión; no declara
  cuerpo, contraseña ni TOTP. La respuesta OpenAPI es un objeto de listas de
  strings. La clave recovery_codes se valida con Zod; coincide con el router
  local de referencia. La operación real no se ejecutó durante las pruebas.
- Disponible en el perfil del inversionista y el panel compartido de cuenta.
- Requiere confirmación explícita tras advertir que reemplaza los códigos
  anteriores. Solo habilitada si el perfil indica mfa_enrolled.
- Evita envíos dobles y reintentos automáticos tras fallos de red.
- Resultado en memoria del componente, sin localStorage/sessionStorage ni
  caché de consultas. Copia y descarga TXT por acción explícita del usuario.
- El botón para finalizar requiere reconocer que los códigos se guardaron;
  al finalizar se eliminan del estado. Cambiar de vista o recargar también
  puede descartarlos, advertido antes de cerrar.
- Verificación con respuestas simuladas, sin invalidar códigos de una cuenta
  real. No se modificó el backend.

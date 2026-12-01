# Registro profesional de comisionistas

El formulario distingue el alta de inversionista del alta de comisionista.
Conserva los datos profesionales, la licencia, los acuerdos, la verificación
2FA y la activación por administración. El paso de intereses profesionales usa
el catálogo real de mercados y sectores de `/auth/interest-options`, con el
mismo máximo de 20 valores que admite el backend. No representa una
certificación ni sustituye los datos del perfil público.

El alta profesional no pregunta el nivel de inversión ni ofrece contratar a
otro comisionista o solicitar prémium. `readRegistration` envía
`investor_level: null`, `broker_requested: false` y `premium_requested: false`
para este rol, incluso si existieran campos residuales en el formulario.
Conserva el consentimiento opcional `monthly_report` y los intereses elegidos.
No se asigna experiencia ni se activa una suscripción automáticamente.

El backend actual (`identity/application/broker_activation.py`) concede los
roles `broker` e `investor` al activar al comisionista. Los endpoints de
suscripción (`wallet/adapters/inbound/http/routers/subscriptions.py`) requieren
el rol de inversionista activo. Por tanto, el plan prémium existente pertenece
al espacio personal de inversión; no es un requisito para operar el portal
profesional ni un plan comercial específico para comisionistas.

Las pruebas verifican los campos enviados, la separación de servicios por rol,
la conservación de las preferencias al volver de paso y el registro con
2FA/activación pendiente. La revisión visual cubre ES/EN y claro/oscuro desde
320px hasta 2560px. No se modifica el backend.

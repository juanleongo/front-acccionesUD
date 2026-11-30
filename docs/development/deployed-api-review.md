# Backend desplegado: revisión del 30/11/2026

Origen: https://acciones-ud-backend-4xaa.onrender.com

Documentación: [Swagger](https://acciones-ud-backend-4xaa.onrender.com/docs) · [OpenAPI](https://acciones-ud-backend-4xaa.onrender.com/openapi.json)

## Fuente de integración

A partir de esta revisión, verificar los contratos y las pruebas de integración contra el backend desplegado. El código local es referencia, no evidencia de lo publicado. Las pruebas unitarias con mocks no acreditan la integración remota. No ejecutar operaciones financieras ni enviar notificaciones reales para verificar documentación.

El frontend local usa este origen en `.env.local`. Reiniciar Next.js en desarrollo; para producción reconstruir y desplegar. Este cambio local no configura el servicio frontend remoto. No se cambió el backend ni se sustituyó automáticamente el contrato generado.

## Hallazgos

- OpenAPI remoto: 167 operaciones. Contrato versionado: 62. Hay 107 operaciones adicionales respecto a ese contrato y 2 ausentes. Varias adicionales ya se consumen desde adaptadores manuales del frontend; no son necesariamente funcionalidades recién publicadas.
- Notifications: mantiene GET con page_size de 1 a 100; ahora documenta title, body, severity y action_url además del payload. No documenta lectura, eliminación ni un canal push. OpenAPI no describe WebSockets; su ausencia allí no prueba por sí sola que no exista alguno.
- Preferencias incluyen market_schedule_changes. GET /users/me/telegram permite consultar el chat asociado.
- POST /admin/notifications permite comunicados por canales, con user_id opcional y totp_code; no se ejecutó.
- GET /wallet/bank-relationships/{id} permite el detalle individual; GET /wallet/transfers/{id}, /wallet/activities y /wallet/currencies amplían las consultas. CurrenciesOut declara conversion_supported=false.
- GET /instruments/explorer requiere autenticación y recibe q, page y exchange. No sustituye de manera directa al explorador público.
- /api/v1/public/market-explorer y /api/v1/public/instruments/{symbol}/logo no figuran en este despliegue.

## Verificación HTTP sin sesión

| Ruta                           | Resultado                |
| ------------------------------ | ------------------------ |
| /health                        | 200                      |
| /docs                          | 200                      |
| /openapi.json                  | 200, contrato descargado |
| /api/v1/users/me               | 401                      |
| /api/v1/notifications          | 401                      |
| /api/v1/instruments/explorer   | 401                      |
| /api/v1/public/market-explorer | 404                      |

Los 401 confirman acceso protegido; no validan datos, eventos ni permisos de una cuenta autenticada.

## Inventario publicado

“Adicional” significa ausente del contrato local versionado, no necesariamente nueva en el producto.

| Método | Ruta                                                                   | Comparación con contrato local |
| ------ | ---------------------------------------------------------------------- | ------------------------------ |
| GET    | `/api/v1/admin/audit-log`                                              | Adicional                      |
| GET    | `/api/v1/admin/audit-trail`                                            | Adicional                      |
| GET    | `/api/v1/admin/audit-trail/orders/{order_id}`                          | Adicional                      |
| GET    | `/api/v1/admin/commissions`                                            | Adicional                      |
| GET    | `/api/v1/admin/compliance/atypical-operations`                         | Adicional                      |
| GET    | `/api/v1/admin/compliance/audit-reports/{report_id}`                   | Adicional                      |
| GET    | `/api/v1/admin/compliance/restrictions`                                | Adicional                      |
| POST   | `/api/v1/admin/compliance/restrictions`                                | Adicional                      |
| POST   | `/api/v1/admin/compliance/restrictions/{restriction_id}/lift`          | Adicional                      |
| GET    | `/api/v1/admin/compliance/users/{user_id}/audit-reports`               | Adicional                      |
| POST   | `/api/v1/admin/compliance/users/{user_id}/audit-reports`               | Adicional                      |
| GET    | `/api/v1/admin/fee-schedules`                                          | Adicional                      |
| GET    | `/api/v1/admin/fee-schedules/{scope}/versions`                         | Adicional                      |
| POST   | `/api/v1/admin/fee-schedules/{scope}/versions`                         | Adicional                      |
| POST   | `/api/v1/admin/fee-schedules/{scope}/versions/{version_id}/cancel`     | Adicional                      |
| GET    | `/api/v1/admin/kpis`                                                   | Adicional                      |
| POST   | `/api/v1/admin/kyc/{user_id}/reconcile`                                | Adicional                      |
| GET    | `/api/v1/admin/markets`                                                | Adicional                      |
| GET    | `/api/v1/admin/markets/{market_code}`                                  | Adicional                      |
| DELETE | `/api/v1/admin/markets/{market_code}/default-schedule`                 | Ya documentada                 |
| PUT    | `/api/v1/admin/markets/{market_code}/default-schedule`                 | Ya documentada                 |
| GET    | `/api/v1/admin/markets/{market_code}/schedule-changes`                 | Adicional                      |
| GET    | `/api/v1/admin/markets/{market_code}/schedule-overrides`               | Ya documentada                 |
| POST   | `/api/v1/admin/markets/{market_code}/schedule-overrides`               | Ya documentada                 |
| DELETE | `/api/v1/admin/markets/{market_code}/schedule-overrides/{override_id}` | Ya documentada                 |
| PUT    | `/api/v1/admin/markets/{market_code}/schedule-overrides/{override_id}` | Ya documentada                 |
| POST   | `/api/v1/admin/notifications`                                          | Adicional                      |
| GET    | `/api/v1/admin/permissions`                                            | Ya documentada                 |
| GET    | `/api/v1/admin/roles`                                                  | Ya documentada                 |
| POST   | `/api/v1/admin/roles/{role}/permissions`                               | Ya documentada                 |
| DELETE | `/api/v1/admin/roles/{role}/permissions/{permission_code}`             | Ya documentada                 |
| GET    | `/api/v1/admin/trading-halts`                                          | Adicional                      |
| POST   | `/api/v1/admin/trading-halts`                                          | Adicional                      |
| POST   | `/api/v1/admin/trading-halts/{halt_id}/release`                        | Adicional                      |
| GET    | `/api/v1/admin/users`                                                  | Adicional                      |
| POST   | `/api/v1/admin/users/administrators`                                   | Ya documentada                 |
| GET    | `/api/v1/admin/users/{user_id}`                                        | Adicional                      |
| POST   | `/api/v1/admin/users/{user_id}/broker-activation`                      | Ya documentada                 |
| PUT    | `/api/v1/admin/users/{user_id}/premium`                                | Ya documentada                 |
| GET    | `/api/v1/admin/users/{user_id}/roles`                                  | Ya documentada                 |
| POST   | `/api/v1/admin/users/{user_id}/roles`                                  | Ya documentada                 |
| PUT    | `/api/v1/admin/users/{user_id}/roles/{assignment_id}`                  | Ya documentada                 |
| POST   | `/api/v1/admin/users/{user_id}/roles/{assignment_id}/revoke`           | Ya documentada                 |
| GET    | `/api/v1/auth/interest-options`                                        | Adicional                      |
| POST   | `/api/v1/auth/login`                                                   | Ya documentada                 |
| POST   | `/api/v1/auth/logout`                                                  | Ya documentada                 |
| POST   | `/api/v1/auth/mfa/verify`                                              | Ya documentada                 |
| POST   | `/api/v1/auth/refresh`                                                 | Ya documentada                 |
| POST   | `/api/v1/auth/register`                                                | Ya documentada                 |
| POST   | `/api/v1/auth/register/broker`                                         | Ya documentada                 |
| GET    | `/api/v1/broker-links`                                                 | Adicional                      |
| POST   | `/api/v1/broker-links`                                                 | Adicional                      |
| GET    | `/api/v1/broker-links/current`                                         | Adicional                      |
| POST   | `/api/v1/broker-links/{id}/cancel`                                     | Adicional                      |
| POST   | `/api/v1/broker-links/{id}/end`                                        | Adicional                      |
| PUT    | `/api/v1/broker-links/{id}/order-review`                               | Adicional                      |
| POST   | `/api/v1/broker-links/{id}/trading-authorization`                      | Adicional                      |
| POST   | `/api/v1/broker-links/{id}/trading-authorization/revoke`               | Adicional                      |
| GET    | `/api/v1/broker/clients`                                               | Adicional                      |
| GET    | `/api/v1/broker/clients/{investor_id}/orders`                          | Adicional                      |
| GET    | `/api/v1/broker/commissions`                                           | Adicional                      |
| GET    | `/api/v1/broker/link-requests`                                         | Adicional                      |
| POST   | `/api/v1/broker/link-requests/{id}/accept`                             | Adicional                      |
| POST   | `/api/v1/broker/link-requests/{id}/decline`                            | Adicional                      |
| GET    | `/api/v1/broker/order-reviews`                                         | Adicional                      |
| POST   | `/api/v1/broker/order-reviews/{id}/approve`                            | Adicional                      |
| POST   | `/api/v1/broker/order-reviews/{id}/return`                             | Adicional                      |
| GET    | `/api/v1/broker/proposals`                                             | Adicional                      |
| POST   | `/api/v1/broker/proposals`                                             | Adicional                      |
| GET    | `/api/v1/broker/proposals/{id}`                                        | Adicional                      |
| PUT    | `/api/v1/broker/proposals/{id}`                                        | Adicional                      |
| POST   | `/api/v1/broker/proposals/{id}/decision`                               | Adicional                      |
| GET    | `/api/v1/broker/proposals/{id}/messages`                               | Adicional                      |
| POST   | `/api/v1/broker/proposals/{id}/messages`                               | Adicional                      |
| POST   | `/api/v1/broker/proposals/{id}/withdraw`                               | Adicional                      |
| GET    | `/api/v1/brokers`                                                      | Adicional                      |
| PUT    | `/api/v1/brokers/me/profile`                                           | Adicional                      |
| GET    | `/api/v1/brokers/suggestions`                                          | Adicional                      |
| GET    | `/api/v1/brokers/{broker_id}`                                          | Adicional                      |
| PUT    | `/api/v1/brokers/{broker_id}/rating`                                   | Adicional                      |
| GET    | `/api/v1/brokers/{broker_id}/reputation`                               | Adicional                      |
| GET    | `/api/v1/brokers/{broker_id}/reviews`                                  | Adicional                      |
| GET    | `/api/v1/commissions`                                                  | Adicional                      |
| GET    | `/api/v1/commissions/quote`                                            | Adicional                      |
| GET    | `/api/v1/dashboard`                                                    | Ya documentada                 |
| GET    | `/api/v1/instruments/explorer`                                         | Adicional                      |
| GET    | `/api/v1/instruments/search`                                           | Ya documentada                 |
| GET    | `/api/v1/instruments/{symbol}`                                         | Ya documentada                 |
| GET    | `/api/v1/instruments/{symbol}/candles`                                 | Ya documentada                 |
| GET    | `/api/v1/instruments/{symbol}/depth`                                   | Ya documentada                 |
| GET    | `/api/v1/instruments/{symbol}/quote`                                   | Ya documentada                 |
| POST   | `/api/v1/kyc/account`                                                  | Ya documentada                 |
| GET    | `/api/v1/kyc/status`                                                   | Ya documentada                 |
| GET    | `/api/v1/markets`                                                      | Ya documentada                 |
| GET    | `/api/v1/markets/calendar`                                             | Ya documentada                 |
| GET    | `/api/v1/markets/clock`                                                | Ya documentada                 |
| GET    | `/api/v1/markets/{market_code}/status`                                 | Ya documentada                 |
| GET    | `/api/v1/notifications`                                                | Ya documentada                 |
| GET    | `/api/v1/orders`                                                       | Adicional                      |
| POST   | `/api/v1/orders`                                                       | Adicional                      |
| POST   | `/api/v1/orders/preview`                                               | Adicional                      |
| GET    | `/api/v1/orders/{id}`                                                  | Adicional                      |
| POST   | `/api/v1/orders/{id}/cancel`                                           | Adicional                      |
| POST   | `/api/v1/orders/{id}/reauthorization`                                  | Adicional                      |
| POST   | `/api/v1/orders/{id}/resubmit`                                         | Adicional                      |
| POST   | `/api/v1/orders/{id}/resume`                                           | Adicional                      |
| GET    | `/api/v1/portfolio/broker/clients/{investor_id}/positions`             | Adicional                      |
| GET    | `/api/v1/portfolio/broker/clients/{investor_id}/reports/{report_id}`   | Adicional                      |
| GET    | `/api/v1/portfolio/broker/reports`                                     | Adicional                      |
| POST   | `/api/v1/portfolio/broker/reports`                                     | Adicional                      |
| GET    | `/api/v1/portfolio/broker/reports/{report_id}`                         | Adicional                      |
| GET    | `/api/v1/portfolio/executions`                                         | Adicional                      |
| GET    | `/api/v1/portfolio/positions`                                          | Adicional                      |
| GET    | `/api/v1/portfolio/reports`                                            | Adicional                      |
| POST   | `/api/v1/portfolio/reports`                                            | Adicional                      |
| GET    | `/api/v1/portfolio/reports/{report_id}`                                | Adicional                      |
| GET    | `/api/v1/portfolio/risk-profile`                                       | Adicional                      |
| GET    | `/api/v1/portfolio/statistics`                                         | Adicional                      |
| GET    | `/api/v1/price-alerts`                                                 | Ya documentada                 |
| POST   | `/api/v1/price-alerts`                                                 | Ya documentada                 |
| DELETE | `/api/v1/price-alerts/{alert_id}`                                      | Ya documentada                 |
| POST   | `/api/v1/price-alerts/{alert_id}/activate`                             | Ya documentada                 |
| POST   | `/api/v1/price-alerts/{alert_id}/deactivate`                           | Ya documentada                 |
| GET    | `/api/v1/proposals`                                                    | Adicional                      |
| GET    | `/api/v1/proposals/{id}`                                               | Adicional                      |
| POST   | `/api/v1/proposals/{id}/decision`                                      | Adicional                      |
| GET    | `/api/v1/proposals/{id}/messages`                                      | Adicional                      |
| POST   | `/api/v1/proposals/{id}/messages`                                      | Adicional                      |
| POST   | `/api/v1/subscriptions/checkout`                                       | Adicional                      |
| GET    | `/api/v1/subscriptions/me`                                             | Adicional                      |
| POST   | `/api/v1/subscriptions/me/cancel`                                      | Adicional                      |
| GET    | `/api/v1/subscriptions/me/payments`                                    | Adicional                      |
| GET    | `/api/v1/subscriptions/me/payments/{id}`                               | Adicional                      |
| GET    | `/api/v1/subscriptions/plans`                                          | Adicional                      |
| GET    | `/api/v1/trading-halts/active`                                         | Adicional                      |
| GET    | `/api/v1/users/me`                                                     | Ya documentada                 |
| PATCH  | `/api/v1/users/me`                                                     | Adicional                      |
| PUT    | `/api/v1/users/me/interests`                                           | Ya documentada                 |
| POST   | `/api/v1/users/me/mfa/recovery-codes`                                  | Ya documentada                 |
| GET    | `/api/v1/users/me/sessions`                                            | Ya documentada                 |
| POST   | `/api/v1/users/me/sessions/revoke-others`                              | Ya documentada                 |
| DELETE | `/api/v1/users/me/sessions/{session_id}`                               | Ya documentada                 |
| GET    | `/api/v1/users/me/telegram`                                            | Adicional                      |
| PUT    | `/api/v1/users/me/telegram`                                            | Ya documentada                 |
| GET    | `/api/v1/users/preferences/channels`                                   | Ya documentada                 |
| PUT    | `/api/v1/users/preferences/channels`                                   | Ya documentada                 |
| GET    | `/api/v1/users/preferences/orders`                                     | Ya documentada                 |
| PUT    | `/api/v1/users/preferences/orders`                                     | Ya documentada                 |
| GET    | `/api/v1/users/preferences/portfolio`                                  | Ya documentada                 |
| PUT    | `/api/v1/users/preferences/portfolio`                                  | Ya documentada                 |
| GET    | `/api/v1/wallet/activities`                                            | Adicional                      |
| GET    | `/api/v1/wallet/balances`                                              | Adicional                      |
| GET    | `/api/v1/wallet/bank-relationships`                                    | Adicional                      |
| POST   | `/api/v1/wallet/bank-relationships`                                    | Adicional                      |
| GET    | `/api/v1/wallet/bank-relationships/{id}`                               | Adicional                      |
| GET    | `/api/v1/wallet/currencies`                                            | Adicional                      |
| POST   | `/api/v1/wallet/deposits`                                              | Adicional                      |
| GET    | `/api/v1/wallet/transfers`                                             | Adicional                      |
| GET    | `/api/v1/wallet/transfers/{id}`                                        | Adicional                      |
| POST   | `/api/v1/wallet/withdrawals`                                           | Adicional                      |
| GET    | `/api/v1/watchlists`                                                   | Ya documentada                 |
| POST   | `/api/v1/watchlists`                                                   | Ya documentada                 |
| GET    | `/api/v1/watchlists/{watchlist_id}`                                    | Ya documentada                 |
| POST   | `/api/v1/watchlists/{watchlist_id}/items`                              | Ya documentada                 |
| DELETE | `/api/v1/watchlists/{watchlist_id}/items/{symbol}`                     | Ya documentada                 |
| POST   | `/api/v1/webhooks/stripe`                                              | Adicional                      |
| GET    | `/health`                                                              | Ya documentada                 |

# Formulario de propuestas del comisionista

La selección usa el catálogo negociable real (`GET /instruments/search`), con
búsqueda por empresa/ticker, exploración A–Z, logos y paginación del servidor.
Escribir un nombre no selecciona automáticamente un símbolo; cancela la
selección anterior. Las características y cotización se consultan por símbolo
mediante los servicios públicos de la feature trading. No se consulta la
billetera ni la vista previa de órdenes personales para calcular propuestas.

El formulario permite cantidad de acciones o monto en acciones en USD. El monto
se convierte a cantidad con división decimal exacta y redondeo hacia abajo a
nueve decimales o unidades completas, según `fractionable`. Para esta modalidad
se propone una orden límite al precio de referencia ajustado al tick permitido.
En compra, el valor de las acciones al límite no supera el monto elegido; no
garantiza ejecución ni incluye comisiones. En venta el valor es una referencia,
ya que una ejecución a un precio mejor puede producir un importe superior.

El contrato de propuestas admite `qty`, `type` y `limit_price`, pero no presupuesto
monetario ni una vista previa de comisiones para el cliente. La UI lo comunica:
no inventa una tasa fija ni usa el saldo del comisionista. Al enviar, el backend
calcula `estimated_cost` con sus tarifas y se abre la propuesta creada para ver
las condiciones confirmadas. Incluir comisiones dentro de un presupuesto exacto
requiere una estimación de propuesta autorizada al broker en el backend.

«Revisar propuesta» no crea registros. La confirmación explícita realiza un único
POST (alta) o PUT con versión vigente (edición). Cambiar un dato invalida el
resumen anterior; los fallos conservan los datos para reintentar. El modo de
edición es explícito: un cliente precargado no convierte un alta en «nueva versión».
Se validan cantidades, fracciones, precios y precisión; los importes se introducen
como texto decimal, sin steppers nativos. Las cotizaciones conservan sus fechas
y estados de retraso/caché; el resumen conserva el precio utilizado.

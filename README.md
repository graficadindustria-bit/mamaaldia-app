# Mamá al Día (versión de prueba)

App web instalable (PWA) para mamás: escribe o dicta como te salga y la asistente Lía lo ordena en agenda, medicamentos, menú semanal, compras, gastos y lugares.

- Sin servidor: los datos se guardan solo en el celular de cada persona.
- Se publica en Vercel como sitio estático (sin configuración).

## Lía con IA

`api/lia.js` es una función de Vercel que conecta a Lía con Gemini. Necesita la variable de entorno `GEMINI_API_KEY` en el proyecto de Vercel. Sin la variable o sin código de acceso, la app usa la Lía básica (reglas en el navegador).

## Cambiar y borrar con la voz

`corregir.js` es el motor (busca de qué se habla, cambia, borra con confirmación y deshace) y `corregir-mama.js` dice qué se puede cambiar: remedios, citas, clases, pagos, topes, gastos, compras, pendientes, productos, lugares, precios, registros de salud, notas, datos de los hijos y ajustes. Funciona sin internet; con IA, Lía manda los cambios en `cambios` y la app los hace. Prueba: `node pruebas/voz-corregir.js`.

## Avisos con la app cerrada
Reloj: cron-job.org cada minuto llama a /api/avisos?tick=1. Guarda los avisos en Upstash Redis (KV_REST_API_URL/TOKEN); sin Redis usa Blob cada 5 min.

## Planes (Gratis y Pro)
- Prueba de 10 días (desde el 7-dic-2026; antes eran 40 y las ya entregadas conservan su fecha): cada celular nuevo recibe solo un código `MD-T...` (todo como Pro, 40 mensajes al día) una sola vez. Al vencer pasa a Gratis.
- Gratis: sin código. Lía con IA de prueba: 10 mensajes de texto por semana por celular (tope total por día). Se cuenta en Redis si está conectado.
- Pro: códigos `MD-P...` que llevan su fecha de vencimiento y una firma. Se crean desde la app (Ajustes › Crear código Pro) con el código de creador. La firma usa `PRO_SECRETO` o, si no existe, una clave derivada de `GEMINI_API_KEY` (si se cambia esa clave, los códigos Pro dejan de valer).
- Número de WhatsApp para pagar: constante `WA_PRO` en index.html.
- Pago con QR (Ajustes › Planes › Quiero Pro): la mamá ve el QR (`qr-pago.png`) con el monto mensual o anual, toca «Ya pagué» y se abre WhatsApp con un enlace para aprobar. El dueño abre el enlace, que lleva a la página central de pagos de todas las apps (`espacio-al-dia.vercel.app/pro-admin.html?app=mamaaldia`), y toca «Aprobar y activar». Esa página llama a `api/pago.js` de esta app con la clave del dueño; aquí se crea el código Pro (1 mes o 1 año, más lo que le quedaba) y la app de la mamá lo recoge sola.
- Precios: Mamás fundadoras (las primeras 100 que pagan) Bs 19 al mes o Bs 190 al año, para siempre; después Bs 29 al mes o Bs 249 al año.
- Necesita en Vercel de mamaaldia-app la variable `EAD_CLAVE_PRO` (o `CLAVE_PRO`) con el mismo valor que en Espacio al Día, y Upstash conectado (llaves `mad:pagosol:*`, `mad:pagosols`, `mad:fundadoras`).

## Voz del recorrido guiado
Los pasos con `a:N` usan `guia/N.mp3`. Los demás piden su voz a `/api/lia` (modo `guia_voz`): el servidor la crea una sola vez con la voz de Lía y la guarda en Vercel Blob (`guia-voz/`). Solo acepta textos cuya huella está en `api/_guia.js`. Si cambias un texto del recorrido, regenera esa lista con el script de node que lee `const TOUR=[...]` de index.html.

## Encuesta de planes (base de contactos)
- A los 7 días de la prueba de 10 días, la app le muestra a la mamá (una vez) una encuesta corta: qué usa, si pagaría el plan Pro, cómo pagaría, si quiere que le avisen cuando la app esté en Play Store, y su celular.
- Si toca "Más tarde", vuelve a aparecer a los 3 días (máximo 3 veces).
- Las respuestas se guardan en Redis (`mad:encuesta`, una por celular). Solo el código de creador las ve en Ajustes › "Ver respuestas de la encuesta", con botón para descargarlas para Excel.

## Observaciones
- Cualquier mamá puede mandar una observación o sugerencia desde Ajustes › "Enviar una observación o sugerencia" (tipo, texto, nombre y celular opcional).
- Se guardan en Redis (`mad:observaciones`, las últimas 2000). El creador las ve en Ajustes › "Ver observaciones de las mamás" y las descarga para Excel.

## Pendiente para la versión de Play Store
- Tono de avisos: crear el canal de notificaciones de Android con el sonido `gotitas.mp3` (res/raw) para que los avisos suenen con Gotitas aunque la app esté cerrada, sin que la mamá lo configure.

## Video de presentación
- `grabar.html`: página para grabar con la voz suave de Lía las 8 frases del video (m01 a m08). Se abre en el celular con el código de creador, graba una cada 20 s y al final se toca «Enviar frases» para mandar el archivo `frases-lia.txt`. Con ese archivo se arma el video (720×1280, como el de Hilo al Día en la web de HiloWorks).

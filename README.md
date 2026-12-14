# Delicia · Pastelería artesanal

Aplicación Android para clientes y personal, tienda React y API Node/Express. Un único servidor entrega la web y la API. Los importes están en soles y los pedidos se recogen en tienda según la fecha de Lima.

## Probar en tu computadora

Instala Node.js 24. Desde la carpeta Delicia ejecuta

    cd api
    npm ci
    npm run build
    npm test
    npm start

Abre http://localhost:3000 y deja la terminal abierta. Sin archivo .env se usa PostgreSQL integrado con PGlite en api/datos. La primera ejecución crea las tablas y cuatro productos. La sesión local caduca al reiniciar si no se configuró JWT_SECRET.

| Rol | Correo local | Acceso |
| --- | --- | --- |
| Cliente | cliente@delicia.pe | Carta, cesta y pedidos propios |
| Empleado | empleado@delicia.pe | Pedidos, cocina y entrega |
| Administrador | admin@delicia.pe | Lo anterior, indicadores y fotos en Android |

La contraseña local de los tres usuarios es `Delicia123!`. Usa estos datos únicamente en la demostración local. Puedes crear otra cuenta de cliente en la web.

## Recorrido de prueba

1. Agrega dos postres distintos y abre la cesta. Inicia sesión como cliente, elige la fecha y confirma. El pedido pasa a PEND_PAGO.
2. Simula el pago de Banco Andino. El QR contiene la referencia y el total. No realiza transacciones bancarias. La API crea una orden por línea y registra PAGADO.
3. En otra pestaña independiente o en Android, ingresa como empleado. En Producción o Cocina inicia una orden. El pedido pasa a EN_PREPARACION. Termina las dos órdenes para verlo LISTO.
4. En Pedidos pulsa Entregar. En la cuenta del cliente pulsa Actualizar. Solo se puede cancelar antes de empezar la preparación. La cancelación no tramita reembolsos reales.
5. El administrador puede consultar los indicadores acumulados en Ventas o en Producción.

## Android Studio

Abre la carpeta android, usa JDK 17, SDK 35 y sincroniza Gradle. Inicia la API en la computadora del emulador. Ejecuta Run o usa `./gradlew assembleDebug` (en Windows, gradlew.bat). El APK de depuración queda en app/build/outputs/apk/debug. Requiere Android 8 o posterior.

El destino predeterminado es http://10.0.2.2:3000/ para el emulador oficial. Para un teléfono por USB ejecuta `adb reverse tcp:3000 tcp:3000` y compila con `./gradlew assembleDebug -PapiUrl=http://127.0.0.1:3000/`. Para usar Render sin cable agrega `apiUrl=https://tu-servicio.onrender.com/` a android/gradle.properties y reinstala. Conserva la barra final. El enlace de vista previa privada de la web requiere autenticación del navegador y no sirve como URL de Retrofit.

Las pantallas Compose observan StateFlow. MainViewModel delega en Repository, que usa Retrofit y OkHttp con tiempos de espera de 60 segundos. Para probar el modo sin conexión carga Cocina con señal, desconecta internet y avanza las órdenes. Room conserva las operaciones con UUID. WorkManager reintenta al volver la red. Si la sesión vence, vuelve a iniciar sesión con el personal. Actualiza Pedidos para ver los cambios. El resto de las pantallas requiere conexión.

## Neon y Render

1. Crea una base vacía en Neon. La API ejecuta sql/01, 02 y 03 en orden al arrancar. La cuenta debe poder crear esquemas. Las vistas dw.tablero, dw.ventas_diarias y ml.demanda permiten análisis por fecha de recojo. Para herramientas de análisis usa una cuenta de lectura.
2. Guarda el proyecto en un repositorio privado sin subir .env, datos ni node_modules. En Render crea un Blueprint con render.yaml o un Web Service con raíz api, compilación `npm ci && npm run build`, inicio `npm start` y comprobación /api/salud.
3. Configura DATABASE_URL con sslmode=verify-full y contraseñas iniciales distintas para ADMIN_PASSWORD y EMPLEADO_PASSWORD. Las cuentas solo se insertan si faltan. Para despliegue manual define JWT_SECRET y BANK_SECRET independientes y aleatorios. El Blueprint los genera. Para una web de otro origen añade CORS_ORIGINS con URLs completas separadas por comas.
4. Solo para demostración remota, activa DEMO_PAYMENTS=true. Si está desactivado, el botón de simulación no puede confirmar cobros. El banco simulado puede enviar POST /api/pagos/webhook con cabecera x-bank-secret y JSON con referencia y total de /api/pagos/qr. No hay integración bancaria real.
5. Para fotos crea el bucket productos y define las cuatro variables AWS de api/.env.example. PUBLIC_IMAGES_URL debe apuntar a la URL de lectura de los productos, sin barra final. Sin almacenamiento la subida devuelve 503. Android usa una captura de cámara en miniatura o una foto de galería comprimida. Se admiten JPEG y PNG de hasta 5 MB.
6. Comprueba /api/salud y /api/productos. Usa la colección de Postman incluida para revisar las rutas. No publiques las credenciales ni el token. Antes de distribuir una versión final configura la firma de lanzamiento y valida en un dispositivo físico.

## Recursos

Fotos de muestra de Unsplash. Cada archivo conserva el identificador de la foto en su nombre, accesible en https://images.unsplash.com/photo-ID. Tipografías Fraunces y DM Sans con licencias en api/public. Los datos, nombres de postres y precios son ilustrativos.

## GitHub Actions

Cada push o pull request ejecuta las pruebas del servidor, construye la tienda web y compila Android. En la pestaña Actions abre la ejecución y descarga Delicia-debug desde Artifacts. El APK usa el servidor local del emulador. El flujo no publica el servidor ni requiere claves de Neon.

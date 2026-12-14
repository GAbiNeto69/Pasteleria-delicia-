# Delicia en Android Studio

Abre la carpeta que contiene settings.gradle.kts con File > Open. Usa JDK 17 y SDK 35. Espera la sincronización de Gradle con conexión a internet.

Para iniciar sesión necesitas el servidor. En el paquete completo, instala Node.js 24 y ejecuta INICIAR-API.bat en Windows o abre la terminal en api y ejecuta npm ci y luego npm start. Mantén abierta la terminal. Comprueba http://localhost:3000/api/salud en la computadora.

Selecciona un emulador Android 8 o posterior y pulsa Run. La URL predeterminada es http://10.0.2.2:3000/. Para un servicio remoto agrega apiUrl=https://tu-servidor.onrender.com/ a gradle.properties y recompila.

En local usa admin@delicia.pe, empleado@delicia.pe o cliente@delicia.pe con la contraseña Delicia123!

## Dónde editar

En app/src/main/java/pe/delicia encontrarás los siguientes archivos.

- MainActivity.kt contiene las pantallas de Jetpack Compose, estilos, controles de pedido y fotos.
- MainViewModel.kt gestiona el estado de la interfaz y las acciones del usuario.
- Model.kt contiene las clases de datos, ApiService, Repository, Room y SyncWorker.

El archivo app/build.gradle.kts define dependencias y BASE_URL. La configuración HTTP para desarrollo está en app/src/debug/AndroidManifest.xml.

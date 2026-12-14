package pe.delicia

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.os.Bundle
import android.util.Base64
import androidx.activity.ComponentActivity
import androidx.activity.compose.*
import androidx.activity.result.contract.ActivityResultContracts.*
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.*
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.*
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.*
import androidx.lifecycle.viewmodel.compose.viewModel
import coil.compose.AsyncImage
import java.io.ByteArrayOutputStream
import java.time.*

val wine = Color(0xff902940)
val cream = Color(0xfffff9f3)
val peach = Color(0xfff7e5d7)
val full = Modifier.fillMaxWidth()

fun money(v: Double) = "S/ %.2f".format(v)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme(
                colorScheme =
                    lightColorScheme(
                        primary = wine,
                        background = cream,
                        surface = cream,
                        onSurface = Color(0xff39211f),
                    )
            ) {
                Surface(Modifier.fillMaxSize().safeDrawingPadding()) { Delicia() }
            }
        }
    }
}

@Composable
fun Title(text: String, size: Int = 24) {
    Text(
        text,
        fontFamily = FontFamily.Serif,
        fontWeight = FontWeight.Bold,
        fontSize = size.sp,
        color = wine,
    )
}

@Composable
fun Panel(content: @Composable ColumnScope.() -> Unit) {
    Column(
        full.clip(RoundedCornerShape(22.dp)).background(Color.White).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(9.dp),
        content = content,
    )
}

@Composable
fun Delicia(vm: MainViewModel = viewModel()) {
    val s by vm.uiState.collectAsState()
    val orders by vm.ordenes.collectAsState(emptyList())
    val pendientes by vm.pendientes.collectAsState(0)
    var fecha by rememberSaveable {
        mutableStateOf(LocalDate.now(ZoneId.of("America/Lima")).toString())
    }
    val staff = s.rol != "CLIENTE"
    Column(
        Modifier.padding(horizontal = 18.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Row(full, verticalAlignment = Alignment.CenterVertically) {
            Title("Delicia", 34)
            Spacer(Modifier.weight(1f))
            if (s.rol != "") {
                TextButton(enabled = !s.busy, onClick = vm::recargar) { Text("Actualizar") }
                TextButton(enabled = !s.busy, onClick = vm::salir) { Text("Salir") }
            }
        }
        if (s.busy) LinearProgressIndicator(full)
        if (s.aviso != "") Text(s.aviso, color = wine)
        if (s.rol == "") {
            var correo by rememberSaveable { mutableStateOf("") }
            var pass by remember { mutableStateOf("") }
            Column(
                Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                AsyncImage(
                    BuildConfig.BASE_URL + "1578985545062-69928b1d9587.jpg",
                    "Torta de chocolate",
                    full.height(205.dp).clip(RoundedCornerShape(26.dp)),
                    contentScale = ContentScale.Crop,
                )
                Title("Bienvenido a la pastelería", 27)
                OutlinedTextField(
                    correo,
                    { correo = it },
                    full,
                    label = { Text("Correo electrónico") },
                    singleLine = true,
                )
                OutlinedTextField(
                    pass,
                    { pass = it },
                    full,
                    label = { Text("Contraseña") },
                    singleLine = true,
                    visualTransformation = PasswordVisualTransformation(),
                )
                Button(
                    { vm.login(correo, pass) },
                    full.height(52.dp),
                    enabled = !s.busy && correo.isNotBlank() && pass.isNotEmpty(),
                ) {
                    Text("Ingresar")
                }
            }
        } else {
            Text(
                s.nombre.replaceFirstChar { it.uppercase() } + "   ·   " + s.rol,
                color = wine,
                letterSpacing = 1.sp,
            )
            Row(
                Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                val tabs = mutableListOf("Carta", "Pedidos")
                if (staff) tabs.add("Cocina")
                if (s.rol == "ADMIN") tabs.add("Ventas")
                tabs.forEach { t ->
                    FilterChip(s.tab == t, { vm.tab(t) }, { Text(t) }, enabled = !s.busy)
                }
            }
            if (s.tab == "Carta" && s.bag.isNotEmpty()) {
                val total = s.productos.sumOf { it.precio * (s.bag[it.id] ?: 0) }
                OutlinedTextField(
                    fecha,
                    { fecha = it },
                    full,
                    label = { Text("Fecha de recojo · AAAA-MM-DD") },
                    singleLine = true,
                )
                Button({ vm.crear(fecha) }, full, enabled = !s.busy) {
                    Text("Pedir por " + money(total))
                }
            }
            key(s.tab) {
                LazyColumn(
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    contentPadding = PaddingValues(bottom = 28.dp),
                ) {
                    when (s.tab) {
                        "Carta" ->
                            items(s.productos, key = { it.id }) { p ->
                                Panel {
                                    AsyncImage(
                                        p.imagen_url?.let {
                                            if (it.startsWith("/"))
                                                BuildConfig.BASE_URL + it.drop(1)
                                            else it
                                        },
                                        p.nombre,
                                        full.height(145.dp).clip(RoundedCornerShape(17.dp)),
                                        contentScale = ContentScale.Crop,
                                    )
                                    Title(p.nombre, 21)
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Text(
                                            money(p.precio),
                                            Modifier.weight(1f),
                                            fontWeight = FontWeight.Bold,
                                        )
                                        TextButton({ vm.sumar(p.id, -1) }) { Text("−") }
                                        Text((s.bag[p.id] ?: 0).toString())
                                        FilledTonalButton({ vm.sumar(p.id, 1) }) { Text("+") }
                                    }
                                    if (s.rol == "ADMIN") Foto { vm.foto(p.id, it) }
                                }
                            }
                        "Pedidos" -> {
                            if (s.pedidos.isEmpty() && !s.busy) item { Text("Aún no hay pedidos.") }
                            items(s.pedidos, key = { it.id }) { p ->
                                Panel {
                                    Title(p.codigo + " · " + money(p.total), 20)
                                    Text(
                                        p.estado.replace('_', ' '),
                                        Modifier.background(peach, RoundedCornerShape(12.dp))
                                            .padding(8.dp),
                                        color = wine,
                                        fontSize = 13.sp,
                                    )
                                    Text(p.resumen)
                                    Text(p.clienteNombre + " · " + p.recojo)
                                    Row {
                                        if (p.estado == "PEND_PAGO")
                                            Button({ vm.qr(p.id) }, enabled = !s.busy) {
                                                Text("Pago QR")
                                            }
                                        if (p.estado in listOf("PEND_PAGO", "PAGADO"))
                                            TextButton(
                                                { vm.cambiar(p.id, "CANCELADO") },
                                                enabled = !s.busy,
                                            ) {
                                                Text("Cancelar")
                                            }
                                        if (p.estado == "LISTO" && staff)
                                            Button(
                                                { vm.cambiar(p.id, "ENTREGADO") },
                                                enabled = !s.busy,
                                            ) {
                                                Text("Entregar")
                                            }
                                    }
                                }
                            }
                        }
                        "Cocina" -> {
                            item { Text(if (pendientes > 0) "Cambios pendientes de sincronizar · $pendientes" else "Sin cambios pendientes") }
                            if (orders.isEmpty()) item { Text("Sin órdenes de producción.") }
                            items(orders, key = { it.id }) { o ->
                                Panel {
                                    Text(
                                        "PEDIDO #" +
                                            o.pedido +
                                            "   ·   " +
                                            o.estado.replace('_', ' ')
                                    )
                                    Title(o.cantidad.toString() + " × " + o.nombre, 21)
                                    if (o.estado in listOf("PENDIENTE", "EN_PROCESO"))
                                        Button({ vm.avanzar(o) }) {
                                            Text(
                                                if (o.estado == "PENDIENTE") "Iniciar"
                                                else "Terminar"
                                            )
                                        }
                                }
                            }
                        }
                        "Ventas" ->
                            item {
                                s.kpis?.let {
                                    Panel {
                                        Text("VENTAS ACUMULADAS")
                                        Title(money(it.ventas), 33)
                                        Text(
                                            "Pedidos: " +
                                                it.pedidos +
                                                "    ·    Listos: " +
                                                it.listos
                                        )
                                    }
                                }
                            }
                    }
                }
            }
        }
    }
    s.pago?.let { p ->
        AlertDialog(
            onDismissRequest = vm::cerrar,
            title = { Title("Banco Andino") },
            text = {
                Column {
                    AsyncImage(
                        Base64.decode(p.qr.substringAfter(","), Base64.DEFAULT),
                        "QR simulado",
                        full.height(210.dp),
                    )
                    Text("Simulación · " + money(p.total))
                }
            },
            confirmButton = { Button({ vm.pagar(p) }, enabled = !s.busy) { Text("Simular pago") } },
            dismissButton = { TextButton(vm::cerrar) { Text("Cerrar") } },
        )
    }
}

@Composable
fun Foto(enviar: (ByteArray) -> Unit) {
    val ctx = LocalContext.current
    fun comprimir(bitmap: Bitmap?) {
        bitmap ?: return
        val bytes = ByteArrayOutputStream()
        bitmap.compress(Bitmap.CompressFormat.JPEG, 78, bytes)
        enviar(bytes.toByteArray())
    }
    val cam = rememberLauncherForActivityResult(TakePicturePreview()) { comprimir(it) }
    val gal =
        rememberLauncherForActivityResult(GetContent()) { uri ->
            uri?.let {
                ctx.contentResolver.openInputStream(it)?.use { stream ->
                    comprimir(
                        BitmapFactory.decodeStream(
                            stream,
                            null,
                            BitmapFactory.Options().apply { inSampleSize = 2 },
                        )
                    )
                }
            }
        }
    Row {
        TextButton({ cam.launch(null) }) { Text("Cámara") }
        TextButton({ gal.launch("image/*") }) { Text("Galería") }
    }
}

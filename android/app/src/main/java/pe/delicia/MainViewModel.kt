package pe.delicia

import android.app.Application
import androidx.lifecycle.*
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*
import org.json.JSONObject
import retrofit2.HttpException

data class UiState(
    val rol: String = "",
    val nombre: String = "",
    val tab: String = "Pedidos",
    val busy: Boolean = false,
    val aviso: String = "",
    val productos: List<Producto> = emptyList(),
    val pedidos: List<Pedido> = emptyList(),
    val bag: Map<Int, Int> = emptyMap(),
    val kpis: Kpis? = null,
    val pago: Pago? = null,
)

class MainViewModel(app: Application) : AndroidViewModel(app) {
    private val repo = Repository.get(app)
    private val state = MutableStateFlow(UiState())
    val uiState = state.asStateFlow()
    val ordenes = repo.ordenes
    val pendientes = repo.pendientes

    init {
        val rol = repo.prefs.getString("rol", "").orEmpty()
        if (rol.isNotEmpty()) iniciar(rol, repo.prefs.getString("nombre", "").orEmpty())
    }

    private fun iniciar(rol: String, nombre: String) {
        state.value = UiState(rol, nombre, if (rol == "CLIENTE") "Carta" else "Pedidos")
        if (rol != "CLIENTE") repo.programar()
        recargar()
    }

    fun salir() {
        repo.prefs.edit().clear().apply()
        state.value = UiState()
    }

    private fun ejecutar(block: suspend () -> Unit) {
        viewModelScope.launch {
            state.update { it.copy(busy = true, aviso = "") }
            try {
                block()
            } catch (e: Exception) {
                val mensaje =
                    when (e) {
                        is HttpException -> {
                            if (e.code() == 401) salir()
                            runCatching {
                                    JSONObject(e.response()?.errorBody()?.string().orEmpty())
                                        .getString("error")
                                }
                                .getOrDefault("Error de servidor")
                        }
                        is java.io.IOException -> "Sin conexión con la API"
                        else -> e.message ?: "Revisa los datos"
                    }
                state.update { it.copy(aviso = mensaje) }
            } finally {
                state.update { it.copy(busy = false) }
            }
        }
    }

    fun login(c: String, p: String) = ejecutar {
        val s = repo.entrar(c, p)
        iniciar(s.rol, s.nombre)
    }

    fun tab(t: String) {
        state.update { it.copy(tab = t) }
        recargar()
    }

    private suspend fun cargar() {
        when (state.value.tab) {
            "Carta" -> {
                val rows = repo.productos()
                state.update { it.copy(productos = rows) }
            }
            "Pedidos" -> {
                val rows = repo.pedidos()
                state.update { it.copy(pedidos = rows) }
            }
            "Cocina" -> repo.refrescar()
            "Ventas" -> {
                val k = repo.kpis()
                state.update { it.copy(kpis = k) }
            }
        }
    }

    fun recargar() = ejecutar { cargar() }

    fun sumar(id: Int, n: Int) {
        state.update {
            it.copy(
                bag =
                    (it.bag + (id to ((it.bag[id] ?: 0) + n).coerceIn(0, 99))).filterValues { v ->
                        v > 0
                    }
            )
        }
    }

    fun crear(fecha: String) = ejecutar {
        repo.crear(state.value.bag, fecha)
        state.update { it.copy(bag = emptyMap(), tab = "Pedidos") }
        cargar()
    }

    fun cambiar(id: Int, e: String) = ejecutar {
        repo.cambiar(id, e)
        cargar()
    }

    fun avanzar(o: Orden) = ejecutar { repo.avanzar(o) }

    fun qr(id: Int) = ejecutar {
        val p = repo.qr(id)
        state.update { it.copy(pago = p) }
    }

    fun cerrar() {
        state.update { it.copy(pago = null) }
    }

    fun pagar(p: Pago) = ejecutar {
        repo.pagar(p)
        cerrar()
        cargar()
    }

    fun foto(id: Int, bytes: ByteArray) = ejecutar {
        repo.foto(id, bytes)
        cargar()
    }
}

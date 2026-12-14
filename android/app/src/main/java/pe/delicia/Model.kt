package pe.delicia

import android.content.Context
import androidx.room.*
import androidx.room.Query
import androidx.work.*
import com.google.gson.annotations.SerializedName
import java.util.UUID
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.flow.Flow
import okhttp3.*
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import retrofit2.http.*

data class Session(val token: String, val nombre: String, val rol: String)

data class Producto(val id: Int, val nombre: String, val precio: Double, val imagen_url: String?)

data class Pedido(
    val id: Int,
    val codigo: String,
    @SerializedName("cliente_nombre") val clienteNombre: String,
    val total: Double,
    val estado: String,
    val resumen: String,
    val recojo: String,
)

data class Pago(val qr: String, val referencia: String, val total: Double)

data class Kpis(val ventas: Double, val pedidos: Int, val listos: Int)

@Entity
data class Orden(
    @PrimaryKey val id: Int,
    val pedido: Int,
    val cantidad: Int,
    val nombre: String,
    val estado: String,
)

@Entity(tableName = "operaciones_pendientes")
data class Pendiente(
    @PrimaryKey(autoGenerate = true) val secuencia: Long = 0,
    val uuid: String = UUID.randomUUID().toString(),
    val orden: Int,
    val estado: String,
)

@Dao
interface Cola {
    @Query("SELECT * FROM Orden ORDER BY id DESC") fun observar(): Flow<List<Orden>>
    @Query("SELECT count(*) FROM operaciones_pendientes") fun cantidad(): Flow<Int>

    @Query("SELECT * FROM operaciones_pendientes ORDER BY secuencia")
    suspend fun pendientes(): List<Pendiente>

    @Insert suspend fun agregar(p: Pendiente)

    @Delete suspend fun quitar(p: Pendiente)

    @Upsert suspend fun guardar(rows: List<Orden>)

    @Query("UPDATE Orden SET estado=:estado WHERE id=:id AND estado=:previo")
    suspend fun avanzar(id: Int, estado: String, previo: String): Int

    @Query("DELETE FROM Orden") suspend fun limpiar()
}

@Database(entities = [Orden::class, Pendiente::class], version = 1, exportSchema = false)
abstract class Local : RoomDatabase() {
    abstract fun cola(): Cola
}

interface ApiService {
    @POST("api/auth/login") suspend fun login(@Body datos: Map<String, String>): Session

    @GET("api/productos") suspend fun productos(): List<Producto>

    @GET("api/pedidos") suspend fun obtenerPedidos(): List<Pedido>

    @POST("api/pedidos")
    suspend fun crear(@Body datos: Map<String, @JvmSuppressWildcards Any>): Map<String, Any>

    @PATCH("api/pedidos/{id}/estado")
    suspend fun cambiarEstadoPedido(@Path("id") id: Int, @Body datos: Map<String, String>)

    @POST("api/pagos/qr") suspend fun generarQr(@Body datos: Map<String, Int>): Pago

    @POST("api/pagos/simular") suspend fun simular(@Body pago: Pago)

    @GET("api/kpis") suspend fun obtenerTablero(): Kpis

    @GET("api/produccion/ordenes") suspend fun ordenes(): List<Orden>

    @PATCH("api/produccion/ordenes/{id}/estado")
    suspend fun cambiarEstadoOrden(@Path("id") id: Int, @Body p: Pendiente)

    @Multipart
    @POST("api/productos/{id}/imagen")
    suspend fun subirImagenProducto(@Path("id") id: Int, @Part imagen: MultipartBody.Part)
}

class Repository private constructor(private val ctx: Context) {
    companion object {
        private var singleton: Repository? = null

        @Synchronized
        fun get(c: Context) = singleton ?: Repository(c.applicationContext).also { singleton = it }
    }

    val prefs = ctx.getSharedPreferences("sesion", 0)
    private val db = Room.databaseBuilder(ctx, Local::class.java, "delicia.db").build()
    private val dao = db.cola()
    val ordenes = dao.observar()
    val pendientes = dao.cantidad()
    private val api =
        Retrofit.Builder()
            .baseUrl(BuildConfig.BASE_URL)
            .client(
                OkHttpClient.Builder()
                    .connectTimeout(60, TimeUnit.SECONDS)
                    .readTimeout(60, TimeUnit.SECONDS)
                    .addInterceptor { chain ->
                        chain.proceed(
                            chain
                                .request()
                                .newBuilder()
                                .header("Authorization", "Bearer " + prefs.getString("token", ""))
                                .build()
                        )
                    }
                    .build()
            )
            .addConverterFactory(GsonConverterFactory.create())
            .build()
            .create(ApiService::class.java)

    suspend fun entrar(c: String, p: String): Session {
        val s = api.login(mapOf("correo" to c.trim(), "password" to p))
        prefs
            .edit()
            .putString("token", s.token)
            .putString("rol", s.rol)
            .putString("nombre", s.nombre)
            .apply()
        return s
    }

    suspend fun productos() = api.productos()

    suspend fun pedidos() = api.obtenerPedidos()

    suspend fun kpis() = api.obtenerTablero()

    suspend fun crear(bag: Map<Int, Int>, fecha: String) =
        api.crear(
            mapOf(
                "fecha" to fecha,
                "items" to bag.map { mapOf("id" to it.key, "cantidad" to it.value) },
            )
        )

    suspend fun cambiar(id: Int, e: String) = api.cambiarEstadoPedido(id, mapOf("estado" to e))

    suspend fun qr(id: Int) = api.generarQr(mapOf("pedido" to id))

    suspend fun pagar(p: Pago) = api.simular(p)

    suspend fun foto(id: Int, bytes: ByteArray) =
        api.subirImagenProducto(
            id,
            MultipartBody.Part.createFormData(
                "imagen",
                "foto.jpg",
                bytes.toRequestBody("image/jpeg".toMediaType()),
            ),
        )

    suspend fun refrescar() {
        val rows = api.ordenes()
        db.withTransaction {
            if (dao.pendientes().isEmpty()) {
                dao.limpiar()
                dao.guardar(rows)
            }
        }
    }

    suspend fun avanzar(o: Orden) {
        val e = if (o.estado == "PENDIENTE") "EN_PROCESO" else "TERMINADA"
        db.withTransaction {
            if (dao.avanzar(o.id, e, o.estado) > 0) dao.agregar(Pendiente(orden = o.id, estado = e))
        }
        programar()
    }

    fun programar() {
        val w =
            OneTimeWorkRequestBuilder<SyncWorker>()
                .setConstraints(
                    Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()
                )
                .build()
        WorkManager.getInstance(ctx)
            .enqueueUniqueWork("produccion", ExistingWorkPolicy.APPEND_OR_REPLACE, w)
    }

    suspend fun enviar() {
        for (op in dao.pendientes()) {
            try {
                api.cambiarEstadoOrden(op.orden, op)
            } catch (e: retrofit2.HttpException) {
                if (e.code() !in listOf(404, 409)) throw e
            }
            dao.quitar(op)
        }
        refrescar()
    }
}

class SyncWorker(c: Context, p: WorkerParameters) : CoroutineWorker(c, p) {
    override suspend fun doWork(): Result =
        try {
            Repository.get(applicationContext).enviar()
            Result.success()
        } catch (e: Exception) {
            Result.retry()
        }
}

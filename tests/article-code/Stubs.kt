// Small stand-ins for the Android, Hilt, OkHttp and vendor types used in article code, so the samples can be compiled on a plain JVM.
@file:Suppress("unused", "UNUSED_PARAMETER")
package stubs

import kotlin.reflect.KProperty
import kotlinx.coroutines.flow.StateFlow

open class Context { val applicationContext: Context get() = this }
open class Application : Context()
open class ViewModel
class Bundle

annotation class Module
annotation class Provides
annotation class Singleton
annotation class ApplicationContext
@Target(AnnotationTarget.CONSTRUCTOR) annotation class Inject
annotation class InstallIn(val c: kotlin.reflect.KClass<*>)
class SingletonComponent

data class User(val id: String)
interface UserDao { suspend fun insert(user: User) }
abstract class AppDatabase {
    abstract fun userDao(): UserDao
    companion object { fun create(c: Context): AppDatabase = TODO() }
}
object Room {
    class B<T>(val k: Class<T>) { fun build(): T = TODO() }
    fun <T> databaseBuilder(c: Context, k: Class<T>, name: String) = B(k)
}

object PaymentClient { fun charge(amount: Int) {} }
object Analytics { fun track(e: String) {} }
interface Tracker { fun track(event: String) }
class FirebaseAnalytics { companion object { fun getInstance(c: Context) = FirebaseAnalytics() }; fun logEvent(n: String, b: Bundle?) {} }

class Session { val token = "t" }
val session = Session()
class Request { fun newBuilder() = Builder(); class Builder { fun header(a: String, b: String) = this; fun build() = Request() } }
class Response
interface Interceptor { fun intercept(chain: Chain): Response; interface Chain { fun request(): Request; fun proceed(r: Request): Response } }
class AuthInterceptor(s: Session) : Interceptor { override fun intercept(chain: Interceptor.Chain) = chain.proceed(chain.request()) }
class OkHttpClient { class Builder {
    fun connectTimeout(n: Long, u: java.util.concurrent.TimeUnit) = this
    fun addInterceptor(i: Interceptor) = this
    fun authenticator(a: Any) = this
    fun build() = OkHttpClient()
} }

data class Place(val lat: Double, val lng: Double)
fun interface VendorListener { fun onLocation(lat: Double, lng: Double) }
class VendorLocationSdk { fun start(l: VendorListener) {}; fun stop(l: VendorListener) {} }

data class Product(val id: String, val price: Int)
class OrderId
class Receipt(val id: String = "")
interface CartStore { suspend fun items(): List<Product>; suspend fun clear() }
interface OrderApi { suspend fun create(items: List<Product>, r: Receipt): OrderId }

annotation class Composable
fun Text(s: String) {}
class State<T>(val value: T)
operator fun <T> State<T>.getValue(a: Any?, p: KProperty<*>): T = value
fun <T> StateFlow<T>.collectAsStateWithLifecycle() = State(value)

// ---- Observer, Builder, Factory, Adapter and Decorator, Strategy and State
open class ComponentActivity : Context() { open fun onStart() {}; open fun onStop() {} }
interface LifecycleOwner
interface DefaultLifecycleObserver { fun onStart(owner: LifecycleOwner) {}; fun onStop(owner: LifecycleOwner) {} }
val context = Context()
val client = OkHttpClient()
val slowNetwork = true
object BuildConfig { const val DEBUG = true }
object R { object drawable { const val ic_box = 1 } }
class NotificationCompat { class Builder(c: Context, channel: String) {
    fun setSmallIcon(i: Int) = this; fun setContentTitle(s: String) = this; fun setContentText(s: String) = this; fun build() = Any() } }
class Retrofit { class Builder { fun baseUrl(s: String) = this; fun client(c: OkHttpClient) = this; fun build() = Retrofit() } }

abstract class ViewModelProvider { interface Factory }
class CreationExtras { operator fun get(k: Any): Any? = null }
val APPLICATION_KEY = Any()
class FactoryScope { fun <T> initializer(b: CreationExtras.() -> T) {} }
fun viewModelFactory(b: FactoryScope.() -> Unit): ViewModelProvider.Factory = object : ViewModelProvider.Factory {}
fun <T> viewModel(factory: ViewModelProvider.Factory): T = TODO()
class UserRepository
class MyApplication : Application() { val userRepository = UserRepository() }
annotation class HiltViewModel(val assistedFactory: kotlin.reflect.KClass<*> = Any::class)
@Target(AnnotationTarget.CONSTRUCTOR) annotation class AssistedInject
@Target(AnnotationTarget.VALUE_PARAMETER) annotation class Assisted
annotation class AssistedFactory
annotation class Binds
annotation class IntoSet

open class ListenableWorker(c: Context, p: WorkerParameters)
class WorkerParameters
abstract class WorkerFactory { abstract fun createWorker(appContext: Context, workerClassName: String, workerParameters: WorkerParameters): ListenableWorker? }
class SyncApi
class SyncWorker(c: Context, p: WorkerParameters, api: SyncApi) : ListenableWorker(c, p)

interface VendorPaymentCallback { fun onPaid(id: String); fun onFailed(reason: String) }
class VendorCall { fun cancel() {} }
class VendorPaymentSdk { fun pay(amount: Int, cb: VendorPaymentCallback) = VendorCall() }
class PaymentException(m: String) : Exception(m)
interface ProductApi { suspend fun load(id: String): Product }

sealed interface PaymentResult { data object NotSupported : PaymentResult }
class UpiSdk { suspend fun collect(a: Int): PaymentResult = TODO() }
class CardApi { suspend fun charge(a: Int): PaymentResult = TODO() }
fun startUpi(a: Int) {}
fun startCard(a: Int) {}
fun startWallet(a: Int) {}

val ViewModel.viewModelScope: kotlinx.coroutines.CoroutineScope get() = kotlinx.coroutines.GlobalScope

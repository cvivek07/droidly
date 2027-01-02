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
class FirebaseAnalytics { fun logEvent(n: String, b: Bundle?) {} }

class Session { val token = "t" }
val session = Session()
class Request { fun newBuilder() = Builder(); class Builder { fun header(a: String, b: String) = this; fun build() = Request() } }
class Response
interface Interceptor { fun intercept(chain: Chain): Response; interface Chain { fun request(): Request; fun proceed(r: Request): Response } }
class AuthInterceptor(s: Session) : Interceptor { override fun intercept(chain: Interceptor.Chain) = chain.proceed(chain.request()) }
class OkHttpClient { class Builder {
    fun connectTimeout(n: Long, u: java.util.concurrent.TimeUnit) = this
    fun addInterceptor(i: Interceptor) = this
    fun build() = OkHttpClient()
} }

data class Place(val lat: Double, val lng: Double)
fun interface VendorListener { fun onLocation(lat: Double, lng: Double) }
class VendorLocationSdk { fun start(l: VendorListener) {}; fun stop(l: VendorListener) {} }

data class Product(val id: String, val price: Int)
class OrderId
class Receipt
interface CartStore { suspend fun items(): List<Product>; suspend fun clear() }
interface OrderApi { suspend fun create(items: List<Product>, r: Receipt): OrderId }

annotation class Composable
fun Text(s: String) {}
class State<T>(val value: T)
operator fun <T> State<T>.getValue(a: Any?, p: KProperty<*>): T = value
fun <T> StateFlow<T>.collectAsStateWithLifecycle() = State(value)

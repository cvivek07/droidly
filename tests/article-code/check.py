#!/usr/bin/env python3
"""Compiles every Kotlin block of the given articles against Stubs.kt, each in its own package.
Usage: KT_CP=<classpath with kotlin-compiler-embeddable, stdlib, coroutines> python3 tests/article-code/check.py design_patterns singleton_pattern"""
import importlib.util, os, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); ART = os.path.join(HERE, '..', '..', 'tools', 'articles')
CP = os.environ['KT_CP']
IMPORTS = '''import stubs.*
import java.io.IOException
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.CopyOnWriteArraySet
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import kotlinx.coroutines.*
import kotlinx.coroutines.channels.*
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.sync.*
'''
# types a block leaves to the text around it
EXTRA = {
    'A complete chain of responsibility': 'fun isOnline() = true\n',
    'Adds the token to every request': 'interface TokenStore { val accessToken: String?; val refreshToken: String; fun save(a: String, r: String) }\nclass Request(val method: String = "GET") { fun header(n: String): String? = null; fun newBuilder() = B(); class B { fun header(a: String, b: String) = this; fun build() = Request() } }\nclass Response { val code = 200; val request = Request(); val priorResponse: Response? = null; fun close() {} }\ninterface Interceptor { fun intercept(chain: Chain): Response; interface Chain { fun request(): Request; fun proceed(r: Request): Response } }\nclass Route\ninterface Authenticator { fun authenticate(route: Route?, response: Response): Request? }\n',
    'One refresh, however many calls failed': 'interface TokenStore { val accessToken: String?; val refreshToken: String; fun save(a: String, r: String) }\nclass Request(val method: String = "GET") { fun header(n: String): String? = null; fun newBuilder() = B(); class B { fun header(a: String, b: String) = this; fun build() = Request() } }\nclass Response { val code = 200; val request = Request(); val priorResponse: Response? = null; fun close() {} }\ninterface Interceptor { fun intercept(chain: Chain): Response; interface Chain { fun request(): Request; fun proceed(r: Request): Response } }\nclass Route\ninterface Authenticator { fun authenticate(route: Route?, response: Response): Request? }\nclass Body(val accessToken: String, val refreshToken: String)\nclass Result2 { fun body(): Body? = null }\nclass Call2 { fun execute() = Result2() }\ninterface AuthApi { fun refresh(t: String): Call2 }\n',
    'Retries failed reads': 'class Request(val method: String = "GET") { fun header(n: String): String? = null; fun newBuilder() = B(); class B { fun header(a: String, b: String) = this; fun build() = Request() } }\nclass Response { val code = 200; val request = Request(); val priorResponse: Response? = null; fun close() {} }\ninterface Interceptor { fun intercept(chain: Chain): Response; interface Chain { fun request(): Request; fun proceed(r: Request): Response } }\nclass Route\ninterface Authenticator { fun authenticate(route: Route?, response: Response): Request? }\n',
    'Order chosen on purpose': 'class RetryInterceptor : Interceptor { override fun intercept(chain: Interceptor.Chain) = chain.proceed(chain.request()) }\nclass T2\nclass AuthInterceptor(t: T2) : Interceptor { override fun intercept(chain: Interceptor.Chain) = chain.proceed(chain.request()) }\nclass TokenAuthenticator(t: T2, a: Any)\nval tokens = T2()\nval authApi = Any()\nval loggingInterceptor = RetryInterceptor()\n',
    'Before: the screen decides how data works': 'data class Order(val id: String)\nclass OrderDto(val id: String)\nclass OrderEntity(val id: String)\nfun OrderDto.toEntity() = OrderEntity(id)\nfun OrderEntity.toOrder() = Order(id)\ninterface OrderApi { suspend fun orders(): List<OrderDto> }\ninterface OrderDao { suspend fun all(): List<OrderEntity>; fun observeAll(): Flow<List<OrderEntity>>; suspend fun replaceAll(l: List<OrderEntity>) }\nfun show(l: List<OrderEntity>) {}\nfun showError() {}\n',
    'Read from one place, write to one place': 'data class Order(val id: String)\nclass OrderDto(val id: String)\nclass OrderEntity(val id: String)\nfun OrderDto.toEntity() = OrderEntity(id)\nfun OrderEntity.toOrder() = Order(id)\ninterface OrderApi { suspend fun orders(): List<OrderDto> }\ninterface OrderDao { suspend fun all(): List<OrderEntity>; fun observeAll(): Flow<List<OrderEntity>>; suspend fun replaceAll(l: List<OrderEntity>) }\n',
    'The ViewModel is only about the screen again': 'data class Order(val id: String)\nclass OrderRepository { val orders: Flow<List<Order>> = flowOf(emptyList()); suspend fun refresh() {} }\n',
    'Three shapes, and two small functions': 'annotation class Serializable\nannotation class Entity(val tableName: String)\nannotation class PrimaryKey\nclass Rupees(val paise: Long)\nenum class OrderStatus { PLACED, UNKNOWN }\n',
    'Offline is now one line in a test': 'data class Order(val id: String)\n',
    'Fixed: listeners can leave at any time': 'fun interface CartListener { fun onChanged(items: Int) }\n',
    'Add and remove in matching callbacks': 'fun interface CartListener { fun onChanged(items: Int) }\nclass Cart { fun addListener(l: CartListener) {}; fun removeListener(l: CartListener) {} }\nval cart = Cart()\n',
    'The tracker takes care of itself': 'class LocationSource { fun start() {}; fun stop() {} }\n',
    'What is the second boolean?': 'fun imageRequest(u: String, w: Int, h: Int, a: Boolean, b: Boolean, r: Int) = Any()\n',
    'A builder with Kotlin manners': 'class ImageRequest(url: String, width: Int, retries: Int)\n',
    'Copied into every screen that tracks something': 'interface Tracker { fun track(event: String) }\nclass LogTracker : Tracker { override fun track(event: String) {} }\nclass FirebaseTracker(a: FirebaseAnalytics) : Tracker { override fun track(event: String) {} }\n',
    'One decision, one place': 'class LogTracker : Tracker { override fun track(event: String) {} }\nclass FirebaseTracker(a: FirebaseAnalytics) : Tracker { override fun track(event: String) {} }\n',
    'Abstract factory: a matching set': 'interface PaymentGateway\nclass HttpClient\nclass CardPayments(h: HttpClient) : PaymentGateway\nclass FakePayments : PaymentGateway\nclass HttpOrders(h: HttpClient) : OrderApi { override suspend fun create(items: List<Product>, r: Receipt) = OrderId() }\nclass FakeOrders : OrderApi { override suspend fun create(items: List<Product>, r: Receipt) = OrderId() }\n',
    'The factory function style': 'class MemoryCache(mb: Int) : ImageCache { override fun get(key: String): ByteArray? = null }\nobject NoCache : ImageCache { override fun get(key: String): ByteArray? = null }\n',
    'A one-time callback becomes a suspend function': 'interface PaymentGateway { suspend fun charge(amount: Int): Receipt }\n',
    'Fixed: both paths use the cache': 'interface ProductRepository { suspend fun product(id: String): Product; suspend fun search(text: String): List<Product>; suspend fun products(ids: List<String>): List<Product> }\n',
    'One line describes the whole stack': 'interface ProductRepository { suspend fun product(id: String): Product; suspend fun search(text: String): List<Product>; suspend fun products(ids: List<String>): List<Product> }\nclass CachedProducts(r: ProductRepository) : ProductRepository by r\nclass LoggedProducts(r: ProductRepository, log: (String) -> Unit) : ProductRepository by r\nclass NetworkProducts(a: ProductApi) : ProductRepository { override suspend fun product(id: String): Product = TODO(); override suspend fun search(text: String): List<Product> = TODO(); override suspend fun products(ids: List<String>): List<Product> = TODO() }\n',
    'Hilt collects them into the Set': 'interface PaymentMethod\nclass Upi : PaymentMethod\nclass Card : PaymentMethod\n',
    'All the rules on one screen': 'sealed interface OrderState { data object Placed : OrderState; data class Paid(val paymentId: String) : OrderState; data class Shipped(val trackingId: String) : OrderState; data object Delivered : OrderState; data class Cancelled(val reason: String) : OrderState }\n',
    'Two quick taps cannot cancel twice': 'sealed interface OrderState { data object Placed : OrderState }\nclass OrderEvent\nfun OrderState.next(e: OrderEvent): OrderState? = null\n',
    'After: the constructor tells the truth': 'interface PaymentGateway { fun charge(amount: Int) }\n',
    'The ViewModel calls one function': 'interface PaymentGateway { suspend fun charge(amount: Int): Receipt }\n',
}
d = tempfile.mkdtemp(); n = 0; names = {}
for a in sys.argv[1:]:
    sp = importlib.util.spec_from_file_location(a, os.path.join(ART, a + '.py')); m = importlib.util.module_from_spec(sp); sp.loader.exec_module(m)
    for b in m.ARTICLE['body']:
        if b[0] != 'code' or len(b) > 3: continue
        n += 1; f = f'B{n}.kt'; names[f] = f'{a}: {b[2]}'
        open(os.path.join(d, f), 'w').write(f'package b{n}\n{IMPORTS}{EXTRA.get(b[2], "")}{b[1]}\n')
r = subprocess.run(['java', '-cp', CP, 'org.jetbrains.kotlin.cli.jvm.K2JVMCompiler', '-no-stdlib', '-no-reflect', '-nowarn', '-cp', CP,
                    os.path.join(HERE, 'Stubs.kt'), *[os.path.join(d, f) for f in names], '-d', os.path.join(d, 'out')], capture_output=True, text=True)
err = [l for l in r.stderr.splitlines() if 'error:' in l]
for l in err:
    f = next((k for k in names if k + ':' in l), ''); print(names.get(f, '?'), '|', l.split('/')[-1])
print(f'{n} Kotlin blocks,', 'all compile' if not r.returncode else f'{len(err)} errors'); sys.exit(r.returncode)

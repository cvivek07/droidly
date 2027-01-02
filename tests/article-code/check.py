#!/usr/bin/env python3
"""Compiles every Kotlin block of the given articles against Stubs.kt, each in its own package.
Usage: KT_CP=<classpath with kotlin-compiler-embeddable, stdlib, coroutines> python3 tests/article-code/check.py design_patterns singleton_pattern"""
import importlib.util, os, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); ART = os.path.join(HERE, '..', '..', 'tools', 'articles')
CP = os.environ['KT_CP']
IMPORTS = '''import stubs.*
import java.io.IOException
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.*
import kotlinx.coroutines.channels.*
import kotlinx.coroutines.flow.*
'''
# types a block leaves to the text around it
EXTRA = {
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

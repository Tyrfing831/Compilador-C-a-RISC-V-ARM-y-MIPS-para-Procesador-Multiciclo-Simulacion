"""
Analizador Semántico (subconjunto de C)
=======================================
Recorre el AST y verifica que el programa tenga sentido según las reglas de C:

  * Tabla de símbolos con ámbitos anidados (global, función, bloque).
  * Las variables y funciones deben declararse antes de usarse (como en C;
    para llamar a una función definida más abajo se necesita un prototipo).
  * Tipos: int y char son enteros y se convierten entre sí; los arreglos
    (int[] / char[]) solo pueden indexarse o pasarse a parámetros arreglo.
  * Asignaciones solo a valores-l (variables escalares o elementos de arreglo).
  * Llamadas: número y tipo de argumentos. Las funciones de biblioteca
    (printf, scanf, putchar, getchar, puts) se validan aparte; '&' solo se
    admite en los argumentos de scanf (no hay punteros).
  * return acorde al tipo de la función; break solo dentro de bucles o switch,
    continue solo dentro de bucles.
  * switch: expresión entera, valores de case constantes y sin repetir, un solo default.
  * Inicializadores globales constantes; tamaños de arreglo válidos.
  * Existencia de int main().

Los errores se acumulan; también se generan advertencias.
El AST queda anotado: cada expresión tiene `tipo_inferido` y cada
Variable / DeclaracionVar / Parametro tiene `simbolo` (lo usa el generador).
"""

from dataclasses import dataclass, field
from sintactico import (
    Programa, Funcion, Parametro, DeclaracionVar, Bloque, Si, Mientras,
    HacerMientras, Para, Switch, Retorno, Romper, Continuar, SentenciaExpr, SentenciaVacia,
    Asignacion, IncDec, Condicional, OpBinaria, OpUnaria, Literal, Cadena, Variable,
    Indice, Llamada, Nodo,
)

ERROR = "<error>"
ENTEROS = ("int", "char")
MAX_PARAMETROS = 8            # a0..a7 en la convención de llamadas de RISC-V
FUNCIONES_INTERNAS = {"printf", "putchar", "scanf", "getchar", "puts"}
ESPECIFICADORES = {"d": "entero", "i": "entero", "u": "entero", "c": "entero",
                   "x": "entero", "s": "cadena"}
ESPECIFICADORES_SCANF = ("d", "i", "c", "s")


def bytes_cadena(s: str) -> list[int]:
    """Bytes de una cadena en memoria (UTF-8, así los acentos ocupan 2 bytes)."""
    return list(s.encode("utf-8"))


def _error_especificador(e: str) -> str:
    if e.isdigit() or e in "-+ .#*":
        return "el ancho, la precisión y las banderas (p. ej. %5d o %-3d) no están soportados"
    if e in "fFeEgG":
        return f"'%{e}' es para números flotantes y este compilador solo maneja enteros"
    if e in "lh":
        return f"los modificadores de tamaño ('%{e}...') no están soportados; use %d"
    return f"especificador '%{e}' no soportado"


def es_arreglo(t: str) -> bool:
    return t.endswith("[]")


def tipo_base(t: str) -> str:
    return t[:-2] if es_arreglo(t) else t


def a_32_bits(v: int) -> int:
    v &= 0xFFFFFFFF
    return v - (1 << 32) if v & 0x80000000 else v


def partes_formato(fmt: str):
    """Divide un formato de printf en [('texto', s) | ('esp', letra)]. Lanza ValueError."""
    partes, texto, i = [], "", 0
    while i < len(fmt):
        c = fmt[i]
        if c == "%":
            if i + 1 >= len(fmt):
                raise ValueError("'%' al final del formato")
            e = fmt[i + 1]
            if e == "%":
                texto += "%"
            elif e in ESPECIFICADORES:
                if texto:
                    partes.append(("texto", texto))
                    texto = ""
                partes.append(("esp", e))
            else:
                raise ValueError(_error_especificador(e) + " (use %d %i %u %c %x %s %%)")
            i += 2
        else:
            texto += c
            i += 1
    if texto:
        partes.append(("texto", texto))
    return partes


def partes_scanf(fmt: str) -> list[str]:
    """Especificadores de un formato de scanf. Los espacios se ignoran (scanf
    ya salta los blancos antes de %d y %s); otro texto literal no se admite."""
    partes, i = [], 0
    while i < len(fmt):
        c = fmt[i]
        if c == "%":
            e = fmt[i + 1] if i + 1 < len(fmt) else ""
            if e in ESPECIFICADORES_SCANF and e:
                partes.append(e)
            elif e == "":
                raise ValueError("'%' al final del formato")
            else:
                raise ValueError(_error_especificador(e) + " (scanf admite %d %i %c %s)")
            i += 2
        elif c in " \t\n":
            i += 1
        else:
            raise ValueError(f"texto literal '{c}' en el formato de scanf no soportado; "
                             f"use solo especificadores como \"%d\"")
    return partes


# ---------------------------------------------------------------------------
# Tabla de símbolos
# ---------------------------------------------------------------------------

@dataclass(eq=False)
class Simbolo:
    nombre: str
    categoria: str                 # "variable" | "parametro" | "funcion"
    tipo: str                      # "int", "char", "int[]", ... o tipo de retorno
    linea: int
    parametros: list = field(default_factory=list)   # funciones: tipos de parámetros
    tamano: int | None = None      # arreglos: número de elementos
    es_global: bool = False
    definida: bool = False         # funciones: ya tiene cuerpo
    interna: bool = False          # printf, putchar
    usado: bool = False
    desplazamiento: int | None = None   # lo asigna el generador (offset respecto a s0)


class Ambito:
    def __init__(self, nombre: str, padre: "Ambito | None" = None):
        self.nombre = nombre
        self.padre = padre
        self.simbolos: dict[str, Simbolo] = {}

    def definir(self, s: Simbolo) -> bool:
        if s.nombre in self.simbolos:
            return False
        self.simbolos[s.nombre] = s
        return True

    def buscar(self, nombre: str) -> Simbolo | None:
        a = self
        while a:
            if nombre in a.simbolos:
                return a.simbolos[nombre]
            a = a.padre
        return None


class ErrorSemantico(Exception):
    def __init__(self, errores: list[str]):
        super().__init__("\n".join(errores))
        self.errores = errores


# ---------------------------------------------------------------------------
# Analizador
# ---------------------------------------------------------------------------

class AnalizadorSemantico:
    def __init__(self):
        self.global_ = Ambito("global")
        self.actual = self.global_
        self.funcion_actual: Simbolo | None = None
        self.bucles = 0
        self.switches = 0
        self.errores: list[str] = []
        self.advertencias: list[str] = []
        self.historial_ambitos: list[Ambito] = []
        for nombre in FUNCIONES_INTERNAS:
            self.global_.definir(Simbolo(nombre, "funcion", "int", 0, interna=True,
                                         definida=True, es_global=True))

    # -- utilidades -------------------------------------------------------
    def _error(self, nodo: Nodo, msg: str):
        self.errores.append(f"[Error semántico] línea {nodo.linea}: {msg}")

    def _advertencia(self, nodo_o_linea, msg: str):
        linea = nodo_o_linea if isinstance(nodo_o_linea, int) else nodo_o_linea.linea
        self.advertencias.append(f"[Advertencia] línea {linea}: {msg}")

    def _entrar(self, nombre: str):
        self.actual = Ambito(nombre, self.actual)
        self.historial_ambitos.append(self.actual)

    def _salir(self):
        for s in self.actual.simbolos.values():
            if s.categoria == "variable" and not s.usado:
                self._advertencia(s.linea, f"la variable '{s.nombre}' se declaró pero no se usa")
        self.actual = self.actual.padre

    @staticmethod
    def _asignable(destino: str, origen: str) -> bool:
        if ERROR in (destino, origen):
            return True
        if es_arreglo(destino) or es_arreglo(origen):
            return destino == origen
        return destino in ENTEROS and origen in ENTEROS

    def _exigir_entero(self, nodo, t, contexto) -> bool:
        if t == ERROR or t in ENTEROS:
            return True
        if es_arreglo(t):
            self._error(nodo, f"{contexto}: no se puede usar el arreglo como valor (tipo {t})")
        elif t == "void":
            self._error(nodo, f"{contexto}: una función void no produce valor")
        else:
            self._error(nodo, f"{contexto}: se esperaba un entero, se obtuvo {t}")
        return False

    # -- programa ---------------------------------------------------------
    def analizar(self, programa: Programa):
        for d in programa.declaraciones:
            self.visitar(d)

        main = self.global_.simbolos.get("main")
        if main is None or main.categoria != "funcion" or not main.definida:
            self.errores.append("[Error semántico] el programa no define la función 'int main()'")
        else:
            if main.tipo != "int":
                self._error(Nodo(linea=main.linea), "'main' debe devolver int")
            if main.parametros:
                self._error(Nodo(linea=main.linea), "'main' no debe recibir parámetros")

        for s in self.global_.simbolos.values():
            if s.categoria == "funcion" and not s.definida and s.usado:
                self._error(Nodo(linea=s.linea),
                            f"la función '{s.nombre}' se declaró y se usa, pero nunca se define")
            if s.categoria == "variable" and not s.usado:
                self._advertencia(s.linea, f"la variable global '{s.nombre}' no se usa")

        if self.errores:
            raise ErrorSemantico(self.errores)
        return programa

    def visitar(self, nodo):
        return getattr(self, f"_visitar_{type(nodo).__name__}")(nodo)

    # -- funciones --------------------------------------------------------
    def _visitar_Funcion(self, n: Funcion):
        tipos_params = [p.tipo + ("[]" if p.es_arreglo else "") for p in n.parametros]
        if n.nombre in FUNCIONES_INTERNAS:
            self._error(n, f"'{n.nombre}' es una función de biblioteca y no puede redefinirse")
            return
        if len(n.parametros) > MAX_PARAMETROS:
            self._error(n, f"'{n.nombre}' tiene {len(n.parametros)} parámetros; "
                           f"se admiten como máximo {MAX_PARAMETROS} (registros a0-a7)")

        sim = self.global_.simbolos.get(n.nombre)
        if sim is None:
            sim = Simbolo(n.nombre, "funcion", n.tipo_retorno, n.linea,
                          parametros=tipos_params, es_global=True)
            self.global_.definir(sim)
        elif sim.categoria != "funcion":
            self._error(n, f"'{n.nombre}' ya fue declarado como variable (línea {sim.linea})")
            return
        else:
            if sim.tipo != n.tipo_retorno or sim.parametros != tipos_params:
                self._error(n, f"la firma de '{n.nombre}' no coincide con su declaración "
                               f"previa en la línea {sim.linea}")
            if sim.definida and n.cuerpo is not None:
                self._error(n, f"la función '{n.nombre}' ya fue definida (línea {sim.linea})")
                return

        n.simbolo = sim
        if n.cuerpo is None:                 # prototipo
            return
        sim.definida = True
        sim.linea = n.linea

        self.funcion_actual = sim
        self._entrar(f"función {n.nombre}")
        for p, t in zip(n.parametros, tipos_params):
            ps = Simbolo(p.nombre, "parametro", t, p.linea)
            p.simbolo = ps
            if not self.actual.definir(ps):
                self._error(p, f"parámetro '{p.nombre}' repetido en '{n.nombre}'")
        for s in n.cuerpo.sentencias:        # el cuerpo comparte ámbito con los parámetros
            self.visitar(s)
        self._salir()
        self.funcion_actual = None

        if n.tipo_retorno != "void" and not self._siempre_retorna(n.cuerpo):
            if n.nombre == "main":
                pass                          # en C, main sin return devuelve 0
            else:
                self._advertencia(n, f"la función '{n.nombre}' puede terminar sin devolver un valor")

    # -- declaraciones de variables --------------------------------------
    def _visitar_DeclaracionVar(self, n: DeclaracionVar):
        es_glob = self.actual is self.global_
        tipo = n.tipo + ("[]" if n.es_arreglo else "")
        v = n.valor

        if n.es_arreglo:
            if v is None:
                if n.tamano is None:
                    self._error(n, f"el arreglo '{n.nombre}' necesita un tamaño o un inicializador")
            elif isinstance(v, Cadena):
                if n.tipo != "char":
                    self._error(n, f"solo un arreglo char puede inicializarse con una cadena")
                largo = len(bytes_cadena(v.valor))
                if n.tamano is None:
                    n.tamano = largo + 1
                elif largo > n.tamano:
                    self._error(n, f"la cadena ({largo} bytes) no cabe en '{n.nombre}[{n.tamano}]'")
            elif isinstance(v, list):
                if n.tamano is None:
                    n.tamano = len(v)
                elif len(v) > n.tamano:
                    self._error(n, f"demasiados inicializadores para '{n.nombre}[{n.tamano}]'")
                for e in v:
                    self._exigir_entero(e, self.visitar(e), f"inicializador de '{n.nombre}'")
            else:
                self._error(n, f"el arreglo '{n.nombre}' debe inicializarse con {{...}}")
            if n.tamano is not None and n.tamano <= 0:
                self._error(n, f"el tamaño del arreglo '{n.nombre}' debe ser mayor que 0")
        elif v is not None:
            if isinstance(v, list):
                self._error(n, f"'{n.nombre}' no es un arreglo; no admite inicializador {{...}}")
            else:
                self._exigir_entero(v, self.visitar(v), f"inicialización de '{n.nombre}'")

        # Inicializadores globales: deben ser constantes (se calculan aquí)
        if es_glob and v is not None:
            if isinstance(v, list):
                consts = [self._constante(e) for e in v]
                if None in consts:
                    self._error(n, f"el inicializador global de '{n.nombre}' debe ser constante")
                n.valor_constante = [c or 0 for c in consts]
            elif isinstance(v, Nodo) and not isinstance(v, Cadena):
                c = self._constante(v)
                if c is None:
                    self._error(n, f"el inicializador global de '{n.nombre}' debe ser constante")
                n.valor_constante = c or 0

        sim = Simbolo(n.nombre, "variable", tipo, n.linea, tamano=n.tamano, es_global=es_glob)
        n.simbolo = sim
        if not self.actual.definir(sim):
            previo = self.actual.simbolos[n.nombre]
            self._error(n, f"'{n.nombre}' ya fue declarado en este ámbito (línea {previo.linea})")

    def _constante(self, e):
        if isinstance(e, Literal):
            return e.valor
        if isinstance(e, OpUnaria):
            v = self._constante(e.operando)
            if v is None:
                return None
            if e.operador == "&":
                return None
            return a_32_bits({"-": -v, "+": v, "~": ~v, "!": int(not v)}[e.operador])
        if isinstance(e, Condicional):
            c = self._constante(e.condicion)
            if c is None:
                return None
            return self._constante(e.si if c else e.no)
        if isinstance(e, OpBinaria):
            a, b = self._constante(e.izq), self._constante(e.der)
            if a is None or b is None:
                return None
            op = e.operador
            if op in ("/", "%") and b == 0:
                self._error(e, "división entre cero en expresión constante")
                return 0
            ops = {
                "+": lambda: a + b, "-": lambda: a - b, "*": lambda: a * b,
                "/": lambda: int(a / b), "%": lambda: a - int(a / b) * b,
                "<<": lambda: a << (b & 31), ">>": lambda: a >> (b & 31),
                "&": lambda: a & b, "|": lambda: a | b, "^": lambda: a ^ b,
                "<": lambda: int(a < b), "<=": lambda: int(a <= b),
                ">": lambda: int(a > b), ">=": lambda: int(a >= b),
                "==": lambda: int(a == b), "!=": lambda: int(a != b),
                "&&": lambda: int(bool(a and b)), "||": lambda: int(bool(a or b)),
            }
            return a_32_bits(ops[op]())
        return None

    # -- sentencias -------------------------------------------------------
    def _visitar_Bloque(self, n: Bloque):
        self._entrar("bloque")
        for s in n.sentencias:
            self.visitar(s)
        self._salir()

    def _visitar_SentenciaVacia(self, n):
        pass

    def _condicion(self, expr, sentencia: str):
        self._exigir_entero(expr, self.visitar(expr), f"condición de '{sentencia}'")

    def _visitar_Si(self, n: Si):
        self._condicion(n.condicion, "if")
        self.visitar(n.entonces)
        if n.sino:
            self.visitar(n.sino)

    def _cuerpo_bucle(self, cuerpo):
        self.bucles += 1
        self.visitar(cuerpo)
        self.bucles -= 1

    def _visitar_Mientras(self, n: Mientras):
        self._condicion(n.condicion, "while")
        self._cuerpo_bucle(n.cuerpo)

    def _visitar_HacerMientras(self, n: HacerMientras):
        self._cuerpo_bucle(n.cuerpo)
        self._condicion(n.condicion, "do-while")

    def _visitar_Para(self, n: Para):
        self._entrar("for")
        if isinstance(n.inicio, list):
            for d in n.inicio:
                self.visitar(d)
        elif n.inicio is not None:
            self.visitar(n.inicio)
        if n.condicion:
            self._condicion(n.condicion, "for")
        if n.paso:
            self.visitar(n.paso)
        self._cuerpo_bucle(n.cuerpo)
        self._salir()

    def _visitar_Switch(self, n: Switch):
        self._exigir_entero(n.expresion, self.visitar(n.expresion), "expresión de 'switch'")
        if not n.casos:
            self._advertencia(n, "switch vacío")
        vistos: dict[int, int] = {}
        linea_default = None
        self._entrar("switch")
        self.switches += 1
        for c in n.casos:
            if c.valor is None:
                if linea_default is not None:
                    self._error(c, f"más de un 'default' en el switch (el primero está en la línea {linea_default})")
                linea_default = c.linea
            else:
                self._exigir_entero(c.valor, self.visitar(c.valor), "valor de 'case'")
                v = self._constante(c.valor)
                if v is None:
                    self._error(c, "el valor de 'case' debe ser una constante entera")
                elif v in vistos:
                    self._error(c, f"valor de 'case' repetido: {v} (ya aparece en la línea {vistos[v]})")
                else:
                    vistos[v] = c.linea
                c.valor_constante = v or 0
            for s in c.sentencias:
                self.visitar(s)
        self.switches -= 1
        self._salir()

    def _visitar_Romper(self, n):
        if self.bucles == 0 and self.switches == 0:
            self._error(n, "'break' fuera de un bucle o switch")

    def _visitar_Continuar(self, n):
        if self.bucles == 0:
            self._error(n, "'continue' fuera de un bucle")

    def _visitar_Retorno(self, n: Retorno):
        f = self.funcion_actual
        if n.valor is None:
            if f.tipo != "void":
                self._error(n, f"la función '{f.nombre}' debe devolver un valor de tipo {f.tipo}")
            return
        t = self.visitar(n.valor)
        if f.tipo == "void":
            self._error(n, f"la función void '{f.nombre}' no puede devolver un valor")
        else:
            self._exigir_entero(n.valor, t, f"return de '{f.nombre}'")

    def _visitar_SentenciaExpr(self, n: SentenciaExpr):
        self.visitar(n.expresion)
        if not isinstance(n.expresion, (Llamada, Asignacion, IncDec)):
            self._advertencia(n, "expresión sin efecto")

    # -- expresiones (devuelven el tipo) ----------------------------------
    def _anotar(self, n: Nodo, tipo: str) -> str:
        n.tipo_inferido = tipo
        return tipo

    def _visitar_Literal(self, n: Literal):
        return self._anotar(n, n.tipo)

    def _visitar_Cadena(self, n: Cadena):
        return self._anotar(n, "char[]")

    def _visitar_Variable(self, n: Variable):
        s = self.actual.buscar(n.nombre)
        if s is None:
            self._error(n, f"'{n.nombre}' no ha sido declarado")
            return self._anotar(n, ERROR)
        if s.categoria == "funcion":
            self._error(n, f"'{n.nombre}' es una función; falta '(...)' para llamarla")
            return self._anotar(n, ERROR)
        s.usado = True
        n.simbolo = s
        return self._anotar(n, s.tipo)

    def _visitar_Indice(self, n: Indice):
        t = self.visitar(n.arreglo)
        ti = self.visitar(n.indice)
        self._exigir_entero(n.indice, ti, "índice de arreglo")
        if t == ERROR:
            return self._anotar(n, ERROR)
        if not es_arreglo(t):
            self._error(n, f"solo se pueden indexar arreglos (se intentó indexar un {t})")
            return self._anotar(n, ERROR)
        return self._anotar(n, tipo_base(t))

    def _es_valor_l(self, n) -> bool:
        return isinstance(n, Indice) or (isinstance(n, Variable) and
                                         not es_arreglo(getattr(n, "tipo_inferido", "")))

    def _visitar_Asignacion(self, n: Asignacion):
        tv = self.visitar(n.valor)
        to = self.visitar(n.objetivo)
        if to == ERROR:
            return self._anotar(n, ERROR)
        if not self._es_valor_l(n.objetivo):
            if isinstance(n.objetivo, Variable):
                self._error(n, f"no se puede asignar a un arreglo completo ('{n.objetivo.nombre}')")
            else:
                self._error(n, "el lado izquierdo de la asignación no es asignable (no es un valor-l)")
            return self._anotar(n, ERROR)
        self._exigir_entero(n.valor, tv, f"asignación '{n.operador}'")
        return self._anotar(n, to)

    def _visitar_IncDec(self, n: IncDec):
        t = self.visitar(n.objetivo)
        if t == ERROR:
            return self._anotar(n, ERROR)
        if not self._es_valor_l(n.objetivo):
            self._error(n, f"el operando de '{n.operador}' debe ser una variable o elemento de arreglo")
            return self._anotar(n, ERROR)
        return self._anotar(n, t)

    def _visitar_Condicional(self, n: Condicional):
        self._condicion(n.condicion, "?:")
        ts, tn = self.visitar(n.si), self.visitar(n.no)
        if es_arreglo(ts) and ts == tn:                 # p. ej. c ? "sí" : "no"
            return self._anotar(n, ts)
        ok = self._exigir_entero(n.si, ts, "operador ?:")
        ok = self._exigir_entero(n.no, tn, "operador ?:") and ok
        return self._anotar(n, "int" if ok and ERROR not in (ts, tn) else ERROR)

    def _visitar_OpUnaria(self, n: OpUnaria):
        if n.operador == "&":
            self.visitar(n.operando)
            self._error(n, "el operador '&' (dirección de memoria) solo se admite en los argumentos "
                           "de scanf; este compilador no maneja punteros")
            return self._anotar(n, ERROR)
        t = self.visitar(n.operando)
        if not self._exigir_entero(n, t, f"operador '{n.operador}'") or t == ERROR:
            return self._anotar(n, ERROR)
        return self._anotar(n, "int")

    def _visitar_OpBinaria(self, n: OpBinaria):
        ti = self.visitar(n.izq)
        td = self.visitar(n.der)
        ok = self._exigir_entero(n.izq, ti, f"operador '{n.operador}'")
        ok = self._exigir_entero(n.der, td, f"operador '{n.operador}'") and ok
        if not ok or ERROR in (ti, td):
            return self._anotar(n, ERROR)
        if n.operador in ("/", "%") and isinstance(n.der, Literal) and n.der.valor == 0:
            self._advertencia(n, "división entre cero")
        return self._anotar(n, "int")

    def _visitar_Llamada(self, n: Llamada):
        s = self.actual.buscar(n.nombre)
        if s is not None and s.interna and s.nombre == "scanf":
            s.usado = True
            self._validar_scanf(n)
            return self._anotar(n, "int")
        tipos = [self.visitar(a) for a in n.argumentos]
        if s is None:
            self._error(n, f"la función '{n.nombre}' no ha sido declarada "
                           f"(defínala antes o agregue un prototipo)")
            return self._anotar(n, ERROR)
        if s.categoria != "funcion":
            self._error(n, f"'{n.nombre}' no es una función")
            return self._anotar(n, ERROR)
        s.usado = True

        if s.nombre == "printf":
            self._validar_printf(n, tipos)
        elif s.interna and s.nombre == "putchar":
            if len(tipos) != 1:
                self._error(n, f"'putchar' espera 1 argumento, recibió {len(tipos)}")
            else:
                self._exigir_entero(n.argumentos[0], tipos[0], "argumento de 'putchar'")
        elif s.interna and s.nombre == "getchar":
            if tipos:
                self._error(n, f"'getchar' no recibe argumentos, recibió {len(tipos)}")
        elif s.interna and s.nombre == "puts":
            if len(tipos) != 1:
                self._error(n, f"'puts' espera 1 argumento, recibió {len(tipos)}")
            elif tipos[0] not in ("char[]", ERROR):
                self._error(n, f"'puts' requiere una cadena o arreglo char, no {tipos[0]}")
        elif len(tipos) != len(s.parametros):
            self._error(n, f"'{n.nombre}' espera {len(s.parametros)} argumento(s), "
                           f"pero recibió {len(tipos)}")
        else:
            for i, (esperado, real) in enumerate(zip(s.parametros, tipos), 1):
                if real == "void":
                    self._error(n, f"argumento {i} de '{n.nombre}': una función void no produce valor")
                elif not self._asignable(esperado, real):
                    self._error(n, f"argumento {i} de '{n.nombre}': se esperaba {esperado}, se recibió {real}")
        return self._anotar(n, s.tipo)

    def _validar_printf(self, n: Llamada, tipos):
        if not n.argumentos or not isinstance(n.argumentos[0], Cadena):
            self._error(n, "el primer argumento de 'printf' debe ser una cadena literal")
            return
        try:
            partes = partes_formato(n.argumentos[0].valor)
        except ValueError as e:
            self._error(n, f"printf: {e}")
            return
        n.formato = partes
        esps = [p[1] for p in partes if p[0] == "esp"]
        args = list(zip(n.argumentos[1:], tipos[1:]))
        if len(esps) != len(args):
            self._error(n, f"printf: el formato tiene {len(esps)} especificador(es) "
                           f"pero se pasaron {len(args)} valor(es)")
            return
        for i, (e, (arg, t)) in enumerate(zip(esps, args), 1):
            if ESPECIFICADORES[e] == "cadena":
                if t not in ("char[]", ERROR):
                    self._error(arg, f"printf: '%s' (valor {i}) requiere una cadena o arreglo char, no {t}")
            else:
                self._exigir_entero(arg, t, f"printf: '%{e}' (valor {i})")

    def _validar_scanf(self, n: Llamada):
        args = n.argumentos
        if not args or not isinstance(args[0], Cadena):
            for a in args:
                self.visitar(a)
            self._error(n, "el primer argumento de 'scanf' debe ser una cadena literal, p. ej. \"%d\"")
            return
        try:
            esps = partes_scanf(args[0].valor)
        except ValueError as e:
            self._error(n, f"scanf: {e}")
            return
        n.formato_scanf = esps
        destinos = args[1:]
        if len(esps) != len(destinos):
            self._error(n, f"scanf: el formato tiene {len(esps)} especificador(es) "
                           f"pero se pasaron {len(destinos)} destino(s)")
            return
        for i, (e, d) in enumerate(zip(esps, destinos), 1):
            if e == "s":
                t = self.visitar(d) if not (isinstance(d, OpUnaria) and d.operador == "&") else "&"
                if t == "&":
                    self._error(d, f"scanf: '%s' (destino {i}) recibe el arreglo sin '&', p. ej. scanf(\"%s\", nombre)")
                elif isinstance(d, Cadena) or t not in ("char[]", ERROR):
                    self._error(d, f"scanf: '%s' (destino {i}) requiere un arreglo char")
                elif t != ERROR and (getattr(d, "simbolo", None) is None or d.simbolo.tamano is None):
                    self._error(d, f"scanf: '%s' (destino {i}) necesita un arreglo char con tamaño "
                                   f"conocido (no un parámetro)")
                continue
            if not (isinstance(d, OpUnaria) and d.operador == "&"):
                t = self.visitar(d)
                self._error(d, f"scanf: falta '&' antes del destino {i}; scanf necesita la dirección "
                               f"de la variable, p. ej. scanf(\"%{e}\", &x)")
                continue
            t = self.visitar(d.operando)
            if t == ERROR:
                continue
            if not self._es_valor_l(d.operando):
                self._error(d, f"scanf: '&' (destino {i}) debe aplicarse a una variable o a un elemento de arreglo")
            elif t not in ENTEROS:
                self._error(d, f"scanf: '%{e}' (destino {i}) requiere una variable int o char, no {t}")
            else:
                d.tipo_inferido = t + "*"

    # -- análisis de flujo: ¿toda ruta termina en return? -----------------
    def _siempre_retorna(self, n) -> bool:
        if isinstance(n, Retorno):
            return True
        if isinstance(n, Bloque):
            return any(self._siempre_retorna(s) for s in n.sentencias)
        if isinstance(n, Si):
            return n.sino is not None and self._siempre_retorna(n.entonces) \
                and self._siempre_retorna(n.sino)
        if isinstance(n, HacerMientras):
            return self._siempre_retorna(n.cuerpo)
        if isinstance(n, Switch):
            # Con default y sin break, toda entrada cae hasta el último caso
            return (any(c.valor is None for c in n.casos)
                    and not any(self._rompe(s) for c in n.casos for s in c.sentencias)
                    and any(self._siempre_retorna(s) for s in n.casos[-1].sentencias))
        return False

    def _rompe(self, n) -> bool:
        """¿Contiene un break que saldría del switch actual?"""
        if isinstance(n, Romper):
            return True
        if isinstance(n, Bloque):
            return any(self._rompe(s) for s in n.sentencias)
        if isinstance(n, Si):
            return self._rompe(n.entonces) or (n.sino is not None and self._rompe(n.sino))
        return False                      # los bucles y switch internos capturan su propio break

    # -- reporte ----------------------------------------------------------
    def imprimir_tabla(self):
        def fila(s: Simbolo):
            tipo = s.tipo
            if s.categoria == "funcion":
                tipo = f"{s.tipo}({', '.join(s.parametros)})"
            elif s.tamano is not None and es_arreglo(s.tipo):
                tipo = f"{tipo_base(s.tipo)}[{s.tamano}]"
            ubic = "global" if s.es_global else (
                f"{s.desplazamiento}(s0)" if s.desplazamiento is not None else "")
            print(f"  {s.nombre:<20}{s.categoria:<12}{tipo:<24}{s.linea:<7}{ubic}")

        print(f"  {'NOMBRE':<20}{'CATEGORÍA':<12}{'TIPO':<24}{'LÍNEA':<7}UBICACIÓN")
        print("  " + "-" * 73)
        print("  Ámbito: global")
        for s in self.global_.simbolos.values():
            if not s.interna:
                fila(s)
        for a in self.historial_ambitos:
            if a.simbolos:
                print(f"  Ámbito: {a.nombre}")
                for s in a.simbolos.values():
                    fila(s)


def analizar_semantica(programa: Programa) -> AnalizadorSemantico:
    a = AnalizadorSemantico()
    a.analizar(programa)
    return a


if __name__ == "__main__":
    import sys
    from lexico import tokenizar
    from sintactico import parsear
    fuente = open(sys.argv[1], encoding="utf-8").read()
    try:
        a = analizar_semantica(parsear(tokenizar(fuente)))
        a.imprimir_tabla()
        for w in a.advertencias:
            print(w)
        print("Análisis semántico correcto.")
    except ErrorSemantico as e:
        print(e)

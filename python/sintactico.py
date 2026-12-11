"""
Analizador Sintáctico (subconjunto de C)
========================================
Parser descendente recursivo. Recibe los tokens del analizador léxico y
construye un Árbol de Sintaxis Abstracta (AST).

Gramática (EBNF):

    programa        → ( funcion | declaracion )* EOF
    funcion         → tipo ID "(" parametros ")" ( bloque | ";" )      // definición o prototipo
    parametros      → "void" | ε | parametro ( "," parametro )*
    parametro       → tipo_dato ID ( "[" "]" )?
    declaracion     → tipo_dato declarador ( "," declarador )* ";"
    declarador      → ID ( "[" NUM? "]" )? ( "=" inicializador )?
    inicializador   → expresion | "{" expresion ( "," expresion )* "}" | CADENA

    bloque          → "{" sentencia* "}"
    sentencia       → declaracion | bloque | ";"
                    | "if" "(" expresion ")" sentencia ( "else" sentencia )?
                    | "while" "(" expresion ")" sentencia
                    | "do" sentencia "while" "(" expresion ")" ";"
                    | "for" "(" ( declaracion | expresion? ";" ) expresion? ";" expresion? ")" sentencia
                    | "switch" "(" expresion ")" "{" ( etiqueta_caso sentencia* )* "}"
                    | "return" expresion? ";"
                    | "break" ";" | "continue" ";"
                    | expresion ";"
    etiqueta_caso   → "case" expresion_constante ":" | "default" ":"

    expresion       → asignacion
    asignacion      → condicional ( op_asig asignacion )?     // asociativa a la derecha
    condicional     → o_logico ( "?" expresion ":" condicional )?
    op_asig         → "=" | "+=" | "-=" | "*=" | "/=" | "%=" | "&=" | "|=" | "^=" | "<<=" | ">>="
    o_logico        → y_logico ( "||" y_logico )*
    y_logico        → o_bits ( "&&" o_bits )*
    o_bits          → xor_bits ( "|" xor_bits )*
    xor_bits        → y_bits ( "^" y_bits )*
    y_bits          → igualdad ( "&" igualdad )*
    igualdad        → relacional ( ( "==" | "!=" ) relacional )*
    relacional      → desplazamiento ( ( "<" | "<=" | ">" | ">=" ) desplazamiento )*
    desplazamiento  → aditiva ( ( "<<" | ">>" ) aditiva )*
    aditiva         → multiplicativa ( ( "+" | "-" ) multiplicativa )*
    multiplicativa  → unaria ( ( "*" | "/" | "%" ) unaria )*
    unaria          → ( "-" | "+" | "!" | "~" | "&" | "++" | "--" ) unaria | postfija
                      // "&" (dirección) solo se acepta luego, en los argumentos de scanf
    postfija        → primaria ( "[" expresion "]" | "++" | "--" )*
    primaria        → NUM | CARACTER | CADENA | ID | ID "(" argumentos? ")" | "(" expresion ")"

    tipo            → tipo_dato | "void"
    tipo_dato       → "int" | "char"
"""

from dataclasses import dataclass, field
from lexico import Token, tokenizar


# ---------------------------------------------------------------------------
# Nodos del AST
# ---------------------------------------------------------------------------

@dataclass
class Nodo:
    linea: int = field(default=0, kw_only=True)


@dataclass
class Programa(Nodo):
    declaraciones: list


@dataclass
class Parametro(Nodo):
    tipo: str
    nombre: str
    es_arreglo: bool = False


@dataclass
class Funcion(Nodo):
    tipo_retorno: str
    nombre: str
    parametros: list
    cuerpo: "Bloque | None"          # None = prototipo


@dataclass
class DeclaracionVar(Nodo):
    tipo: str
    nombre: str
    es_arreglo: bool = False
    tamano: int | None = None        # None en arreglos = se deduce del inicializador
    valor: object = None             # expresión, lista de expresiones o Cadena


@dataclass
class Bloque(Nodo):
    sentencias: list


@dataclass
class Si(Nodo):
    condicion: Nodo
    entonces: Nodo
    sino: Nodo | None


@dataclass
class Mientras(Nodo):
    condicion: Nodo
    cuerpo: Nodo


@dataclass
class HacerMientras(Nodo):
    cuerpo: Nodo
    condicion: Nodo


@dataclass
class Para(Nodo):
    inicio: object                   # lista de DeclaracionVar, expresión o None
    condicion: Nodo | None
    paso: Nodo | None
    cuerpo: Nodo


@dataclass
class Caso(Nodo):
    valor: Nodo | None               # None = default
    sentencias: list


@dataclass
class Switch(Nodo):
    expresion: Nodo
    casos: list                      # lista de Caso, en el orden del código


@dataclass
class Retorno(Nodo):
    valor: Nodo | None


@dataclass
class Romper(Nodo):
    pass


@dataclass
class Continuar(Nodo):
    pass


@dataclass
class SentenciaExpr(Nodo):
    expresion: Nodo


@dataclass
class SentenciaVacia(Nodo):
    pass


@dataclass
class Asignacion(Nodo):
    operador: str                    # "=", "+=", "-=", ...
    objetivo: Nodo                   # Variable o Indice
    valor: Nodo


@dataclass
class IncDec(Nodo):
    operador: str                    # "++" | "--"
    prefijo: bool
    objetivo: Nodo


@dataclass
class Condicional(Nodo):            # condicion ? si : no
    condicion: Nodo
    si: Nodo
    no: Nodo


@dataclass
class OpBinaria(Nodo):
    operador: str
    izq: Nodo
    der: Nodo


@dataclass
class OpUnaria(Nodo):
    operador: str                    # "-", "+", "!", "~", "&"
    operando: Nodo


@dataclass
class Literal(Nodo):
    tipo: str                        # "int" | "char"
    valor: int


@dataclass
class Cadena(Nodo):
    valor: str


@dataclass
class Variable(Nodo):
    nombre: str


@dataclass
class Indice(Nodo):
    arreglo: Nodo
    indice: Nodo


@dataclass
class Llamada(Nodo):
    nombre: str
    argumentos: list


# ---------------------------------------------------------------------------
# Errores
# ---------------------------------------------------------------------------

class ErrorSintactico(Exception):
    def __init__(self, mensaje, token: Token):
        super().__init__(
            f"[Error sintáctico] línea {token.linea}, columna {token.columna}: {mensaje}")
        self.token = token


# ---------------------------------------------------------------------------
# Parser
# ---------------------------------------------------------------------------

TIPOS_DATO = ("INT", "CHAR")

OPS_ASIGNACION = ("ASIGNACION", "SUMA_ASIG", "RESTA_ASIG", "MULT_ASIG", "DIV_ASIG",
                  "MOD_ASIG", "AND_BIT_ASIG", "OR_BIT_ASIG", "XOR_ASIG",
                  "SHL_ASIG", "SHR_ASIG")


class AnalizadorSintactico:
    def __init__(self, tokens: list[Token]):
        self.tokens = tokens
        self.pos = 0

    # -- utilidades -------------------------------------------------------
    def _actual(self) -> Token:
        return self.tokens[self.pos]

    def _ver(self, k=1) -> Token:
        return self.tokens[min(self.pos + k, len(self.tokens) - 1)]

    def _es(self, *tipos) -> bool:
        return self._actual().tipo in tipos

    def _avanzar(self) -> Token:
        tok = self._actual()
        if tok.tipo != "EOF":
            self.pos += 1
        return tok

    def _coincide(self, *tipos) -> Token | None:
        return self._avanzar() if self._es(*tipos) else None

    def _esperar(self, tipo: str, descripcion: str) -> Token:
        if self._es(tipo):
            return self._avanzar()
        raise ErrorSintactico(f"se esperaba {descripcion}, se encontró {self._describir()}",
                              self._actual())

    def _describir(self, tok=None):
        tok = tok or self._actual()
        return "fin de archivo" if tok.tipo == "EOF" else f"'{tok.valor}'"

    # -- programa ---------------------------------------------------------
    def analizar(self) -> Programa:
        decls = []
        while not self._es("EOF"):
            if self._es("VOID") or (self._es(*TIPOS_DATO)
                                    and self._ver(1).tipo == "ID"
                                    and self._ver(2).tipo == "PAREN_IZQ"):
                decls.append(self._funcion())
            elif self._es(*TIPOS_DATO):
                decls.extend(self._declaracion())
            else:
                raise ErrorSintactico(
                    f"se esperaba una función o declaración global, se encontró {self._describir()}",
                    self._actual())
        return Programa(decls, linea=1)

    def _tipo_dato(self) -> str:
        if self._es(*TIPOS_DATO):
            return self._avanzar().valor
        raise ErrorSintactico(f"se esperaba un tipo (int, char), se encontró {self._describir()}",
                              self._actual())

    def _funcion(self) -> Funcion:
        tok = self._actual()
        tipo = self._avanzar().valor if self._es("VOID") else self._tipo_dato()
        nombre = self._esperar("ID", "nombre de función").valor
        self._esperar("PAREN_IZQ", "'('")
        params = []
        if self._es("VOID") and self._ver(1).tipo == "PAREN_DER":
            self._avanzar()
        elif not self._es("PAREN_DER"):
            while True:
                ptok = self._actual()
                ptipo = self._tipo_dato()
                pnombre = self._esperar("ID", "nombre de parámetro").valor
                es_arr = False
                if self._coincide("CORCH_IZQ"):
                    self._esperar("CORCH_DER", "']' (los parámetros arreglo se escriben 'tipo nombre[]')")
                    es_arr = True
                params.append(Parametro(ptipo, pnombre, es_arr, linea=ptok.linea))
                if not self._coincide("COMA"):
                    break
        self._esperar("PAREN_DER", "')'")
        if self._coincide("PUNTO_COMA"):
            return Funcion(tipo, nombre, params, None, linea=tok.linea)
        return Funcion(tipo, nombre, params, self._bloque(), linea=tok.linea)

    def _declaracion(self) -> list:
        tipo = self._tipo_dato()
        decls = []
        while True:
            tok = self._esperar("ID", "nombre de variable")
            d = DeclaracionVar(tipo, tok.valor, linea=tok.linea)
            if self._coincide("CORCH_IZQ"):
                d.es_arreglo = True
                if not self._es("CORCH_DER"):
                    n = self._esperar("NUM", "tamaño constante del arreglo")
                    d.tamano = int(n.valor)
                self._esperar("CORCH_DER", "']'")
            if self._coincide("ASIGNACION"):
                d.valor = self._inicializador()
            decls.append(d)
            if not self._coincide("COMA"):
                break
        self._esperar("PUNTO_COMA", "';'")
        return decls

    def _inicializador(self):
        if self._coincide("LLAVE_IZQ"):
            elems = [self._asignacion()]
            while self._coincide("COMA"):
                if self._es("LLAVE_DER"):        # coma final permitida
                    break
                elems.append(self._asignacion())
            self._esperar("LLAVE_DER", "'}'")
            return elems
        return self._asignacion()

    def _bloque(self) -> Bloque:
        tok = self._esperar("LLAVE_IZQ", "'{'")
        sentencias = []
        while not self._es("LLAVE_DER", "EOF"):
            s = self._sentencia()
            sentencias.extend(s) if isinstance(s, list) else sentencias.append(s)
        self._esperar("LLAVE_DER", "'}'")
        return Bloque(sentencias, linea=tok.linea)

    # -- sentencias -------------------------------------------------------
    def _sentencia(self):
        tok = self._actual()
        if self._es(*TIPOS_DATO):
            return self._declaracion()
        if self._es("LLAVE_IZQ"):
            return self._bloque()
        if self._coincide("PUNTO_COMA"):
            return SentenciaVacia(linea=tok.linea)
        if self._coincide("IF"):
            cond = self._condicion_entre_parentesis("if")
            entonces = self._sentencia_unica()
            sino = self._sentencia_unica() if self._coincide("ELSE") else None
            return Si(cond, entonces, sino, linea=tok.linea)
        if self._coincide("WHILE"):
            cond = self._condicion_entre_parentesis("while")
            return Mientras(cond, self._sentencia_unica(), linea=tok.linea)
        if self._coincide("DO"):
            cuerpo = self._sentencia_unica()
            self._esperar("WHILE", "'while' después del cuerpo de 'do'")
            cond = self._condicion_entre_parentesis("while")
            self._esperar("PUNTO_COMA", "';'")
            return HacerMientras(cuerpo, cond, linea=tok.linea)
        if self._coincide("FOR"):
            return self._para(tok)
        if self._coincide("SWITCH"):
            return self._switch(tok)
        if self._es("CASE", "DEFAULT"):
            raise ErrorSintactico(f"'{tok.valor}' fuera de un switch", tok)
        if self._coincide("RETURN"):
            valor = None if self._es("PUNTO_COMA") else self._expresion()
            self._esperar("PUNTO_COMA", "';'")
            return Retorno(valor, linea=tok.linea)
        if self._coincide("BREAK"):
            self._esperar("PUNTO_COMA", "';'")
            return Romper(linea=tok.linea)
        if self._coincide("CONTINUE"):
            self._esperar("PUNTO_COMA", "';'")
            return Continuar(linea=tok.linea)
        expr = self._expresion()
        self._esperar("PUNTO_COMA", "';'")
        return SentenciaExpr(expr, linea=tok.linea)

    def _sentencia_unica(self):
        """Cuerpo de if/while/for: una declaración suelta se envuelve en un bloque."""
        tok = self._actual()
        s = self._sentencia()
        return Bloque(s, linea=tok.linea) if isinstance(s, list) else s

    def _condicion_entre_parentesis(self, palabra):
        self._esperar("PAREN_IZQ", f"'(' después de {palabra}")
        cond = self._expresion()
        self._esperar("PAREN_DER", "')'")
        return cond

    def _switch(self, tok) -> Switch:
        expr = self._condicion_entre_parentesis("switch")
        self._esperar("LLAVE_IZQ", "'{' después de switch (...)")
        casos = []
        while not self._es("LLAVE_DER", "EOF"):
            t = self._actual()
            if self._coincide("CASE"):
                valor = self._o_logico()
                self._esperar("DOS_PUNTOS", "':' después del valor de case")
                casos.append(Caso(valor, [], linea=t.linea))
            elif self._coincide("DEFAULT"):
                self._esperar("DOS_PUNTOS", "':' después de default")
                casos.append(Caso(None, [], linea=t.linea))
            else:
                if not casos:
                    raise ErrorSintactico(
                        f"se esperaba 'case' o 'default' al inicio del switch, se encontró {self._describir()}", t)
                s = self._sentencia()
                casos[-1].sentencias.extend(s) if isinstance(s, list) else casos[-1].sentencias.append(s)
        self._esperar("LLAVE_DER", "'}' al final del switch")
        return Switch(expr, casos, linea=tok.linea)

    def _para(self, tok) -> Para:
        self._esperar("PAREN_IZQ", "'(' después de for")
        if self._es(*TIPOS_DATO):
            inicio = self._declaracion()                # consume ';'
        else:
            inicio = None if self._es("PUNTO_COMA") else self._expresion()
            self._esperar("PUNTO_COMA", "';'")
        cond = None if self._es("PUNTO_COMA") else self._expresion()
        self._esperar("PUNTO_COMA", "';'")
        paso = None if self._es("PAREN_DER") else self._expresion()
        self._esperar("PAREN_DER", "')'")
        return Para(inicio, cond, paso, self._sentencia_unica(), linea=tok.linea)

    # -- expresiones ------------------------------------------------------
    def _expresion(self):
        return self._asignacion()

    def _asignacion(self):
        izq = self._condicional()
        if self._es(*OPS_ASIGNACION):
            op = self._avanzar()
            der = self._asignacion()
            return Asignacion(op.valor, izq, der, linea=op.linea)
        return izq

    def _condicional(self):
        cond = self._o_logico()
        if self._es("INTERROGACION"):
            tok = self._avanzar()
            si = self._expresion()
            self._esperar("DOS_PUNTOS", "':' del operador condicional (c ? a : b)")
            no = self._condicional()
            return Condicional(cond, si, no, linea=tok.linea)
        return cond

    def _binaria(self, siguiente, *tipos_op):
        izq = siguiente()
        while self._es(*tipos_op):
            op = self._avanzar()
            izq = OpBinaria(op.valor, izq, siguiente(), linea=op.linea)
        return izq

    def _o_logico(self):
        return self._binaria(self._y_logico, "OR")

    def _y_logico(self):
        return self._binaria(self._o_bits, "AND")

    def _o_bits(self):
        return self._binaria(self._xor_bits, "OR_BIT")

    def _xor_bits(self):
        return self._binaria(self._y_bits, "XOR")

    def _y_bits(self):
        return self._binaria(self._igualdad, "AND_BIT")

    def _igualdad(self):
        return self._binaria(self._relacional, "IGUAL", "DIFERENTE")

    def _relacional(self):
        return self._binaria(self._desplazamiento, "MENOR", "MENOR_IGUAL", "MAYOR", "MAYOR_IGUAL")

    def _desplazamiento(self):
        return self._binaria(self._aditiva, "SHL", "SHR")

    def _aditiva(self):
        return self._binaria(self._multiplicativa, "SUMA", "RESTA")

    def _multiplicativa(self):
        return self._binaria(self._unaria, "MULT", "DIV", "MOD")

    def _unaria(self):
        if self._es("INCREMENTO", "DECREMENTO"):
            op = self._avanzar()
            return IncDec(op.valor, True, self._unaria(), linea=op.linea)
        if self._es("RESTA", "SUMA", "NOT", "NOT_BIT", "AND_BIT"):
            op = self._avanzar()
            return OpUnaria(op.valor, self._unaria(), linea=op.linea)
        if self._es("MULT"):
            raise ErrorSintactico("los punteros (operador '*' unario) no están soportados", self._actual())
        return self._postfija()

    def _postfija(self):
        expr = self._primaria()
        while True:
            if self._es("CORCH_IZQ"):
                tok = self._avanzar()
                idx = self._expresion()
                self._esperar("CORCH_DER", "']'")
                expr = Indice(expr, idx, linea=tok.linea)
            elif self._es("INCREMENTO", "DECREMENTO"):
                op = self._avanzar()
                expr = IncDec(op.valor, False, expr, linea=op.linea)
            else:
                return expr

    def _primaria(self):
        tok = self._actual()
        if self._coincide("NUM"):
            return Literal("int", int(tok.valor), linea=tok.linea)
        if self._coincide("CARACTER"):
            return Literal("char", int(tok.valor), linea=tok.linea)
        if self._coincide("CADENA"):
            texto = tok.valor
            while self._es("CADENA"):                 # "a" "b" -> "ab"
                texto += self._avanzar().valor
            return Cadena(texto, linea=tok.linea)
        if self._coincide("ID"):
            if self._coincide("PAREN_IZQ"):
                args = []
                if not self._es("PAREN_DER"):
                    args.append(self._asignacion())
                    while self._coincide("COMA"):
                        args.append(self._asignacion())
                self._esperar("PAREN_DER", "')'")
                return Llamada(tok.valor, args, linea=tok.linea)
            return Variable(tok.valor, linea=tok.linea)
        if self._coincide("PAREN_IZQ"):
            expr = self._expresion()
            self._esperar("PAREN_DER", "')'")
            return expr
        raise ErrorSintactico(f"se esperaba una expresión, se encontró {self._describir()}", tok)


def parsear(tokens: list[Token]) -> Programa:
    return AnalizadorSintactico(tokens).analizar()


# ---------------------------------------------------------------------------
# Impresión del AST en forma de árbol
# ---------------------------------------------------------------------------

def imprimir_ast(nodo, prefijo="", es_ultimo=True, etiqueta=""):
    conector = "└── " if es_ultimo else "├── "
    rama = prefijo + ("    " if es_ultimo else "│   ")
    eti = f"{etiqueta}: " if etiqueta else ""

    if isinstance(nodo, list):
        print(f"{prefijo}{conector}{eti}[{len(nodo)}]")
        for i, h in enumerate(nodo):
            imprimir_ast(h, rama, i == len(nodo) - 1)
        return
    if not isinstance(nodo, Nodo):
        print(f"{prefijo}{conector}{eti}{nodo!r}")
        return

    simples, hijos = [], []
    for campo, valor in vars(nodo).items():
        if campo in ("linea", "tipo_inferido", "simbolo"):
            continue
        if isinstance(valor, (Nodo, list)):
            hijos.append((campo, valor))
        elif valor is not None and valor is not False:
            simples.append(f"{campo}={valor!r}")
    print(f"{prefijo}{conector}{eti}{type(nodo).__name__}({', '.join(simples)})  [l.{nodo.linea}]")
    for i, (campo, valor) in enumerate(hijos):
        imprimir_ast(valor, rama, i == len(hijos) - 1, campo)


if __name__ == "__main__":
    import sys
    fuente = open(sys.argv[1], encoding="utf-8").read() if len(sys.argv) > 1 else \
        "int main() { int a[3] = {1,2,3}; a[1] += 2 * a[0]++; return a[1]; }"
    imprimir_ast(parsear(tokenizar(fuente)))

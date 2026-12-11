"""
Analizador Léxico (subconjunto de C)
====================================
Convierte el código fuente C en una lista de tokens.

Reconoce:
  * Palabras reservadas: int char void if else while for do return break continue
    switch case default
  * Identificadores, enteros decimales/hexadecimales/octales, caracteres ('a', '\\n')
    y cadenas ("hola\\n", pueden llevar acentos: se guardan en UTF-8)
  * Operadores aritméticos, relacionales, lógicos, de bits, de asignación
    compuesta (+=, -=, ...), incremento/decremento (++ --), ternario (? :)
  * Comentarios // y /* */
  * Preprocesador: #include y #pragma se ignoran; #define NOMBRE valor y #undef
    se sustituyen aquí mismo (constantes sin parámetros).

Cada token tiene: tipo, valor (lexema), línea y columna.
"""

import re
from dataclasses import dataclass


PALABRAS_RESERVADAS = {
    "int": "INT",
    "char": "CHAR",
    "void": "VOID",
    "if": "IF",
    "else": "ELSE",
    "while": "WHILE",
    "for": "FOR",
    "do": "DO",
    "return": "RETURN",
    "break": "BREAK",
    "continue": "CONTINUE",
    "switch": "SWITCH",
    "case": "CASE",
    "default": "DEFAULT",
}

# Ordenados de mayor a menor longitud para reconocer siempre el más largo
OPERADORES = {
    "<<=": "SHL_ASIG", ">>=": "SHR_ASIG",
    "==": "IGUAL", "!=": "DIFERENTE", "<=": "MENOR_IGUAL", ">=": "MAYOR_IGUAL",
    "&&": "AND", "||": "OR", "<<": "SHL", ">>": "SHR",
    "++": "INCREMENTO", "--": "DECREMENTO",
    "+=": "SUMA_ASIG", "-=": "RESTA_ASIG", "*=": "MULT_ASIG", "/=": "DIV_ASIG",
    "%=": "MOD_ASIG", "&=": "AND_BIT_ASIG", "|=": "OR_BIT_ASIG", "^=": "XOR_ASIG",
    "+": "SUMA", "-": "RESTA", "*": "MULT", "/": "DIV", "%": "MOD",
    "=": "ASIGNACION", "<": "MENOR", ">": "MAYOR", "!": "NOT",
    "&": "AND_BIT", "|": "OR_BIT", "^": "XOR", "~": "NOT_BIT",
    "(": "PAREN_IZQ", ")": "PAREN_DER", "{": "LLAVE_IZQ", "}": "LLAVE_DER",
    "[": "CORCH_IZQ", "]": "CORCH_DER", ";": "PUNTO_COMA", ",": "COMA",
    ":": "DOS_PUNTOS", "?": "INTERROGACION",
}

ESCAPES = {"n": "\n", "t": "\t", "r": "\r", "0": "\0", "\\": "\\", "'": "'", '"': '"'}


@dataclass
class Token:
    tipo: str
    valor: str
    linea: int
    columna: int

    def __repr__(self):
        return f"Token({self.tipo}, {self.valor!r}, {self.linea}:{self.columna})"


class ErrorLexico(Exception):
    def __init__(self, mensaje, linea, columna):
        super().__init__(f"[Error léxico] línea {linea}, columna {columna}: {mensaje}")
        self.mensaje = mensaje
        self.linea = linea
        self.columna = columna


def es_digito(c):
    return c != "" and "0" <= c <= "9"


def es_letra(c):
    return c != "" and (c == "_" or "a" <= c <= "z" or "A" <= c <= "Z")


def es_alnum(c):
    return es_letra(c) or es_digito(c)


class AnalizadorLexico:
    def __init__(self, codigo: str):
        self.codigo = codigo
        self.pos = 0
        self.linea = 1
        self.columna = 1
        self.tokens: list[Token] = []
        self.macros: dict[str, list[Token]] = {}       # #define NOMBRE valor

    # -- utilidades -------------------------------------------------------
    def _actual(self):
        return self.codigo[self.pos] if self.pos < len(self.codigo) else ""

    def _siguiente(self, k=1):
        p = self.pos + k
        return self.codigo[p] if p < len(self.codigo) else ""

    def _avanzar(self):
        c = self._actual()
        self.pos += 1
        if c == "\n":
            self.linea += 1
            self.columna = 1
        else:
            self.columna += 1
        return c

    # -- espacios, comentarios y preprocesador ----------------------------
    def _saltar_ignorables(self):
        while self.pos < len(self.codigo):
            c = self._actual()
            if c in " \t\r\n":
                self._avanzar()
            elif c == "#" and self._inicio_de_linea():          # #include, #define...
                self._directiva()
            elif c == "/" and self._siguiente() == "/":
                while self._actual() not in ("\n", ""):
                    self._avanzar()
            elif c == "/" and self._siguiente() == "*":
                lin, col = self.linea, self.columna
                self._avanzar(); self._avanzar()
                while not (self._actual() == "*" and self._siguiente() == "/"):
                    if self._actual() == "":
                        raise ErrorLexico("comentario de bloque sin cerrar", lin, col)
                    self._avanzar()
                self._avanzar(); self._avanzar()
            else:
                break

    def _inicio_de_linea(self):
        i = self.pos - 1
        while i >= 0 and self.codigo[i] in " \t":
            i -= 1
        return i < 0 or self.codigo[i] == "\n"

    def _directiva(self):
        """Preprocesador mínimo: #include y #pragma se ignoran, #define/#undef
        definen constantes sin parámetros; las demás directivas son error."""
        lin, col = self.linea, self.columna
        inicio = self.pos
        while self._actual() not in ("\n", ""):
            self._avanzar()
        texto = self.codigo[inicio:self.pos]
        m = re.match(r"#\s*([A-Za-z_]*)\s*(.*)$", texto)
        nombre, resto = m.group(1), m.group(2).strip()
        if nombre in ("include", "pragma", ""):
            return
        if nombre == "define":
            md = re.match(r"([A-Za-z_]\w*)(\(?)(.*)$", resto)
            if not md:
                raise ErrorLexico("#define necesita un nombre", lin, col)
            if md.group(2):
                raise ErrorLexico(f"las macros con parámetros ('{md.group(1)}(...)') no están soportadas; "
                                  f"use una función", lin, col)
            try:
                cuerpo = AnalizadorLexico(md.group(3)).analizar()[:-1]
            except ErrorLexico as e:
                raise ErrorLexico(f"en el valor de #define {md.group(1)}: {e.mensaje}", lin, col)
            self.macros[md.group(1)] = cuerpo
            return
        if nombre == "undef":
            self.macros.pop(resto, None)
            return
        raise ErrorLexico(f"directiva de preprocesador no soportada: #{nombre} "
                          f"(solo #include, #define y #undef)", lin, col)

    def _expandir(self, nombre, linea, columna, vistos):
        """Sustituye una constante #define por sus tokens (con macros anidadas)."""
        salida = []
        for t in self.macros[nombre]:
            if t.tipo == "ID" and t.valor in self.macros and t.valor not in vistos:
                salida.extend(self._expandir(t.valor, linea, columna, vistos | {t.valor}))
            else:
                salida.append(Token(t.tipo, t.valor, linea, columna))
        return salida

    # -- reconocedores ----------------------------------------------------
    def _numero(self):
        lin, col = self.linea, self.columna
        inicio = self.pos
        if self._actual() == "0" and self._siguiente() in "xX" and self._siguiente():
            self._avanzar(); self._avanzar()
            if not self._es_hex(self._actual()):
                raise ErrorLexico("número hexadecimal sin dígitos", lin, col)
            while self._es_hex(self._actual()):
                self._avanzar()
        else:
            while es_digito(self._actual()):
                self._avanzar()
        if es_letra(self._actual()) or self._actual() == ".":
            raise ErrorLexico(
                f"número mal formado '{self.codigo[inicio:self.pos]}{self._actual()}'"
                + (" (este compilador no admite flotantes)" if self._actual() == "." else ""),
                lin, col)
        lexema = self.codigo[inicio:self.pos]
        if lexema[:2] in ("0x", "0X"):
            valor = int(lexema[2:], 16)
        elif len(lexema) > 1 and lexema[0] == "0":              # octal, como en C
            if any(d in "89" for d in lexema):
                raise ErrorLexico(f"'{lexema}' no es octal válido (empieza con 0 y tiene 8 o 9)", lin, col)
            valor = int(lexema, 8)
        else:
            valor = int(lexema, 10)
        if valor > 0xFFFFFFFF:
            raise ErrorLexico(f"la constante {lexema} no cabe en 32 bits", lin, col)
        return Token("NUM", str(valor), lin, col)

    @staticmethod
    def _es_hex(c):
        return c != "" and c in "0123456789abcdefABCDEF"

    def _escape(self):
        self._avanzar()                       # '\'
        e = self._actual()
        if e not in ESCAPES:
            raise ErrorLexico(f"secuencia de escape inválida '\\{e}'", self.linea, self.columna)
        self._avanzar()
        return ESCAPES[e]

    def _caracter(self):
        lin, col = self.linea, self.columna
        self._avanzar()                       # comilla simple
        c = self._actual()
        if c in ("'", "\n", ""):
            raise ErrorLexico("literal de carácter vacío o sin cerrar", lin, col)
        ch = self._escape() if c == "\\" else self._avanzar()
        if self._actual() != "'":
            raise ErrorLexico("literal de carácter sin cerrar o con más de un carácter", lin, col)
        self._avanzar()
        if ord(ch) > 127:
            raise ErrorLexico(f"'{ch}' no es un carácter ASCII; un char ocupa 1 byte "
                              f"(use una cadena \"{ch}\" para texto con acentos)", lin, col)
        return Token("CARACTER", str(ord(ch)), lin, col)

    def _identificador(self):
        lin, col = self.linea, self.columna
        inicio = self.pos
        while es_alnum(self._actual()):
            self._avanzar()
        lexema = self.codigo[inicio:self.pos]
        return Token(PALABRAS_RESERVADAS.get(lexema, "ID"), lexema, lin, col)

    def _cadena(self):
        lin, col = self.linea, self.columna
        self._avanzar()
        chars = []
        while self._actual() != '"':
            c = self._actual()
            if c in ("", "\n"):
                raise ErrorLexico("cadena sin cerrar", lin, col)
            chars.append(self._escape() if c == "\\" else self._avanzar())
        self._avanzar()
        return Token("CADENA", "".join(chars), lin, col)

    # -- principal --------------------------------------------------------
    def analizar(self) -> list[Token]:
        while True:
            self._saltar_ignorables()
            c = self._actual()
            if c == "":
                break
            if es_digito(c):
                self.tokens.append(self._numero())
            elif es_letra(c):
                tok = self._identificador()
                if tok.tipo == "ID" and tok.valor in self.macros:
                    self.tokens.extend(self._expandir(tok.valor, tok.linea, tok.columna, {tok.valor}))
                else:
                    self.tokens.append(tok)
            elif c == '"':
                self.tokens.append(self._cadena())
            elif c == "'":
                self.tokens.append(self._caracter())
            else:
                for largo in (3, 2, 1):
                    op = self.codigo[self.pos:self.pos + largo]
                    if len(op) == largo and op in OPERADORES:
                        lin, col = self.linea, self.columna
                        for _ in range(largo):
                            self._avanzar()
                        self.tokens.append(Token(OPERADORES[op], op, lin, col))
                        break
                else:
                    raise ErrorLexico(f"carácter no reconocido '{c}'", self.linea, self.columna)

        self.tokens.append(Token("EOF", "", self.linea, self.columna))
        return self.tokens


def tokenizar(codigo: str) -> list[Token]:
    return AnalizadorLexico(codigo).analizar()


if __name__ == "__main__":
    import sys
    fuente = open(sys.argv[1], encoding="utf-8").read() if len(sys.argv) > 1 else \
        "int x = 0x1F + 'a'; x += 2; // prueba"
    for t in tokenizar(fuente):
        print(t)

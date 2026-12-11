"""
Generador de Código RISC-V
==========================
Traduce el AST verificado por el analizador semántico a ensamblador
RISC-V de 32 bits (RV32IM por defecto, o RV32I puro).

Convenciones usadas (ABI estándar de RISC-V):
  * a0-a7 : argumentos de función;  a0 : valor de retorno
  * ra    : dirección de retorno;   sp : pila;   s0 : apuntador de marco (fp)
  * t0    : acumulador de expresiones;  t1, t2 : operandos temporales
  * t6    : auxiliar para direcciones con desplazamientos grandes

Marco de pila de cada función (crece hacia abajo, alineado a 16 bytes):

        direcciones altas
        +------------------+  <- s0 (= sp al entrar)
        | ra               |  -4(s0)
        | s0 anterior      |  -8(s0)
        | parámetros       |  -12(s0), -16(s0), ...
        | variables locales|
        | arreglos locales |
        +------------------+  <- sp
        | temporales push  |  (durante la evaluación de expresiones)
        direcciones bajas

Entorno de ejecución: simulador RARS. La E/S usa llamadas al sistema (ecall):
  a7=1 imprime entero, a7=4 imprime cadena, a7=11 imprime carácter,
  a7=34 imprime entero en hexadecimal, a7=93 termina con código en a0.

Con isa="rv32i" (sin extensión M) las operaciones *, / y % se hacen con
rutinas por software (__mulsi3, __divmodsi4) que se agregan al final.

Con isa="monociclo" o "multiciclo" solo se usan las 33 instrucciones del
procesador del curso (R, I, cargas, almacenamientos y saltos B; sin jal, lui,
ecall ni mul/div). Este compilador no emula llamadas a funciones ni * / %
en esos modos: para eso está la versión web (web/js/curso.js).
"""

from sintactico import (
    Programa, Funcion, DeclaracionVar, Bloque, Si, Mientras, HacerMientras,
    Para, Switch, Retorno, Romper, Continuar, SentenciaExpr, SentenciaVacia, Asignacion,
    IncDec, OpBinaria, OpUnaria, Literal, Cadena, Variable, Indice, Llamada, Nodo,
)
from semantico import es_arreglo, tipo_base, a_32_bits, bytes_cadena

TAM_BUFER_ENTRADA = 256


def byte_con_signo(b: int) -> int:
    return b - 256 if b > 127 else b

ISAS = ("monociclo", "multiciclo", "rv32im", "rv32i")
ISAS_REDUCIDAS = ("monociclo", "multiciclo")
SP_INICIAL_MC = 4096          # igual que la versión web: pila al final de 4 KiB de datos

# Nombres que chocan con mnemónicos/registros y no deben usarse como etiquetas tal cual
RESERVADOS_ASM = {
    "add", "addi", "sub", "and", "andi", "or", "ori", "xor", "xori", "sll", "slli",
    "srl", "srli", "sra", "srai", "slt", "slti", "sltu", "sltiu", "lw", "lh", "lb",
    "lbu", "lhu", "sw", "sh", "sb", "beq", "bne", "blt", "bge", "bltu", "bgeu",
    "beqz", "bnez", "j", "jal", "jalr", "jr", "call", "ret", "li", "la", "mv", "neg",
    "not", "nop", "seqz", "snez", "mul", "div", "rem", "divu", "remu", "lui", "auipc",
    "ecall", "ebreak", "b", "tail", "ble", "bgt", "fence", "zero", "ra", "sp", "gp",
    "tp", "fp", "pc",
} | {f"{p}{i}" for p, n in (("t", 7), ("s", 12), ("a", 8), ("x", 32)) for i in range(n)}

ECALL = {"int": 1, "cadena": 4, "char": 11, "hex": 34, "sin_signo": 36, "salir": 93,
         "leer_cadena": 8}
ECALL_PRINTF = {"d": ECALL["int"], "i": ECALL["int"], "u": ECALL["sin_signo"],
                "c": ECALL["char"], "x": ECALL["hex"], "s": ECALL["cadena"]}

# Rutinas de biblioteca que se agregan al final solo si el programa las usa
ORDEN_RUTINAS = ["__mulsi3", "__divmodsi4", "__getc", "__ungetc", "__es_espacio",
                 "__scanf_int", "__scanf_char", "__scanf_str"]
DEPENDENCIAS = {
    "__scanf_int": ["__getc", "__ungetc", "__es_espacio"],
    "__scanf_str": ["__getc", "__ungetc", "__es_espacio"],
    "__scanf_char": ["__getc"],
}

_SEP = "# " + "-" * 66
# Entrada estándar al estilo de C sobre la llamada ReadString de RARS (a7 = 8):
# se lee una línea completa a un búfer y se entrega byte por byte.
RUTINAS_ENTRADA = {
    "__getc": [
        _SEP,
        "# __getc: a0 = siguiente byte de la entrada, o -1 si se acabó.",
        "# Si el búfer está vacío, lee una línea nueva con ReadString (incluye el '\\n').",
        _SEP,
        "__getc:",
        "    la t3, __entrada_pos",
        "    lw t4, 0(t3)                  # posición actual",
        "    la t5, __entrada_buf",
        "    add t6, t5, t4",
        "    lbu a0, 0(t6)",
        "    bnez a0, __getc_ok",
        "    mv a0, t5                     # búfer agotado: leer otra línea",
        f"    li a1, {TAM_BUFER_ENTRADA}",
        "    li a7, 8                      # ecall ReadString",
        "    ecall",
        "    li t4, 0",
        "    lbu a0, 0(t5)",
        "    bnez a0, __getc_ok",
        "    li a0, -1                     # fin de la entrada (EOF)",
        "    ret",
        "__getc_ok:",
        "    addi t4, t4, 1",
        "    sw t4, 0(t3)",
        "    ret",
    ],
    "__ungetc": [
        _SEP,
        "# __ungetc: devuelve a la entrada el último byte leído",
        _SEP,
        "__ungetc:",
        "    la t3, __entrada_pos",
        "    lw t4, 0(t3)",
        "    addi t4, t4, -1",
        "    sw t4, 0(t3)",
        "    ret",
    ],
    "__es_espacio": [
        _SEP,
        "# __es_espacio: t3 = 1 si a0 es ' ', '\\t', '\\n' o '\\r'; si no, t3 = 0",
        _SEP,
        "__es_espacio:",
        "    li t3, 1",
        "    li t4, 32",
        "    beq a0, t4, __es_espacio_fin",
        "    li t4, 10",
        "    beq a0, t4, __es_espacio_fin",
        "    li t4, 9",
        "    beq a0, t4, __es_espacio_fin",
        "    li t4, 13",
        "    beq a0, t4, __es_espacio_fin",
        "    li t3, 0",
        "__es_espacio_fin:",
        "    ret",
    ],
    "__scanf_int": [
        _SEP,
        "# __scanf_int: lee un entero decimal como %d.",
        "# Devuelve a0 = valor y a1 = 1 (leído), 0 (no es número) o -1 (fin de la entrada).",
        _SEP,
        "__scanf_int:",
        "    addi sp, sp, -16",
        "    sw ra, 12(sp)",
        "    sw s1, 8(sp)",
        "    sw s2, 4(sp)",
        "    sw s3, 0(sp)",
        "__scanf_int_esp:",
        "    call __getc                   # saltar espacios y saltos de línea",
        "    bltz a0, __scanf_int_eof",
        "    call __es_espacio",
        "    bnez t3, __scanf_int_esp",
        "    li s1, 0                      # valor acumulado",
        "    li s2, 0                      # 1 si es negativo",
        "    li s3, 0                      # dígitos leídos",
        "    li t3, 45                     # '-'",
        "    bne a0, t3, __scanf_int_mas",
        "    li s2, 1",
        "    call __getc",
        "    j __scanf_int_dig",
        "__scanf_int_mas:",
        "    li t3, 43                     # '+'",
        "    bne a0, t3, __scanf_int_dig",
        "    call __getc",
        "__scanf_int_dig:",
        "    li t3, 48                     # '0'",
        "    blt a0, t3, __scanf_int_fin",
        "    li t3, 57                     # '9'",
        "    bgt a0, t3, __scanf_int_fin",
        "    slli t4, s1, 3",
        "    slli t5, s1, 1",
        "    add s1, t4, t5                # valor * 10 (sin usar mul)",
        "    addi a0, a0, -48",
        "    add s1, s1, a0",
        "    addi s3, s3, 1",
        "    call __getc",
        "    j __scanf_int_dig",
        "__scanf_int_fin:",
        "    bltz a0, __scanf_int_res",
        "    call __ungetc                 # el byte que no es dígito queda en la entrada",
        "__scanf_int_res:",
        "    li a1, 0",
        "    beqz s3, __scanf_int_salir    # sin dígitos: no hubo conversión",
        "    li a1, 1",
        "    mv a0, s1",
        "    beqz s2, __scanf_int_salir",
        "    neg a0, a0",
        "__scanf_int_salir:",
        "    lw ra, 12(sp)",
        "    lw s1, 8(sp)",
        "    lw s2, 4(sp)",
        "    lw s3, 0(sp)",
        "    addi sp, sp, 16",
        "    ret",
        "__scanf_int_eof:",
        "    li a1, -1",
        "    j __scanf_int_salir",
    ],
    "__scanf_char": [
        _SEP,
        "# __scanf_char: lee un byte como %c. a0 = byte, a1 = 1 o -1 (fin de la entrada)",
        _SEP,
        "__scanf_char:",
        "    addi sp, sp, -16",
        "    sw ra, 12(sp)",
        "    call __getc",
        "    li a1, 1",
        "    bgez a0, __scanf_char_ok",
        "    li a1, -1",
        "__scanf_char_ok:",
        "    lw ra, 12(sp)",
        "    addi sp, sp, 16",
        "    ret",
    ],
    "__scanf_str": [
        _SEP,
        "# __scanf_str: lee una palabra como %s en el arreglo a0 de a1 bytes.",
        "# Devuelve a1 = 1 (leída) o -1 (fin de la entrada).",
        _SEP,
        "__scanf_str:",
        "    addi sp, sp, -16",
        "    sw ra, 12(sp)",
        "    sw s1, 8(sp)",
        "    sw s2, 4(sp)",
        "    mv s1, a0                     # destino",
        "    addi s2, a1, -1               # espacio libre (deja lugar para el '\\0')",
        "__scanf_str_esp:",
        "    call __getc                   # saltar espacios y saltos de línea",
        "    bltz a0, __scanf_str_eof",
        "    call __es_espacio",
        "    bnez t3, __scanf_str_esp",
        "__scanf_str_car:",
        "    blez s2, __scanf_str_dev      # arreglo lleno",
        "    sb a0, 0(s1)",
        "    addi s1, s1, 1",
        "    addi s2, s2, -1",
        "    call __getc",
        "    bltz a0, __scanf_str_fin",
        "    call __es_espacio",
        "    beqz t3, __scanf_str_car",
        "__scanf_str_dev:",
        "    call __ungetc",
        "__scanf_str_fin:",
        "    sb zero, 0(s1)                # terminar la cadena",
        "    li a1, 1",
        "    j __scanf_str_salir",
        "__scanf_str_eof:",
        "    li a1, -1",
        "__scanf_str_salir:",
        "    lw ra, 12(sp)",
        "    lw s1, 8(sp)",
        "    lw s2, 4(sp)",
        "    addi sp, sp, 16",
        "    ret",
    ],
}

OPS_INMEDIATO = {"+": "addi", "&": "andi", "|": "ori", "^": "xori", "<": "slti",
                 "<<": "slli", ">>": "srai"}
SALTO_INVERSO = {"<": "bge", ">=": "blt", ">": "ble", "<=": "bgt", "==": "bne", "!=": "beq"}
SALTO_DIRECTO = {"<": "blt", ">=": "bge", ">": "bgt", "<=": "ble", "==": "beq", "!=": "bne"}


class ErrorGeneracion(Exception):
    pass


def cabe_12_bits(v: int) -> bool:
    return -2048 <= v <= 2047


class GeneradorRISCV:
    def __init__(self, isa: str = "monociclo", comentarios: bool = True, sp_inicial: int = SP_INICIAL_MC):
        if isa not in ISAS:
            raise ValueError(f"ISA no soportada: {isa} (opciones: {', '.join(ISAS)})")
        self.isa = isa
        self.es_reducida = isa in ISAS_REDUCIDAS
        self.comentarios = comentarios
        self.sp_inicial = sp_inicial
        self.texto: list[str] = []
        self.datos: list[str] = []
        self.cadenas: dict[str, str] = {}
        self.constantes: dict[int, str] = {}
        self.contador_etiquetas = 0
        self.rutinas_usadas: set[str] = set()
        self.etiquetas_funcion: dict[str, str] = {}
        # Estado por función
        self.funcion: Funcion | None = None
        self.tam_marco = 0
        self.etiqueta_fin = ""
        self.pila_bucles: list[tuple[str, str]] = []   # (etiqueta continue, etiqueta break)

    # ======================================================================
    # Utilidades de emisión
    # ======================================================================
    def _e(self, instr: str, comentario: str = ""):
        linea = f"    {instr}"
        if comentario and self.comentarios:
            linea = f"{linea:<34}# {comentario}"
        self.texto.append(linea)

    def _etiqueta(self, nombre: str):
        self.texto.append(f"{nombre}:")

    def _comentario(self, texto: str):
        if self.comentarios:
            self.texto.append(f"    # {texto}")

    def _nueva_etiqueta(self, desc: str) -> str:
        self.contador_etiquetas += 1
        return f"L{self.contador_etiquetas}_{desc}"

    def _push(self, reg="t0"):
        self._e("addi sp, sp, -4")
        self._e(f"sw {reg}, 0(sp)", f"push {reg}")

    def _pop(self, reg):
        self._e(f"lw {reg}, 0(sp)", f"pop {reg}")
        self._e("addi sp, sp, 4")

    def _constante(self, valor: int) -> str:
        v = a_32_bits(valor)
        if v not in self.constantes:
            self.constantes[v] = f"const_{len(self.constantes)}"
        return self.constantes[v]

    def _cargar_inmediato(self, reg: str, valor: int, comentario: str = ""):
        v = a_32_bits(valor)
        if not self.es_reducida:
            self._e(f"li {reg}, {v}", comentario)
        elif cabe_12_bits(v):
            self._e(f"addi {reg}, zero, {v}", comentario)
        else:
            etq = self._constante(v)
            self._e(f"lw {reg}, {etq}(zero)", comentario or f"constante {v}")

    def _copiar_reg(self, dest: str, fuente: str, comentario: str = ""):
        if self.es_reducida:
            self._e(f"add {dest}, {fuente}, zero", comentario)
        else:
            self._e(f"mv {dest}, {fuente}", comentario)

    def _salto_incondicional(self, etiqueta: str, comentario: str = ""):
        if self.es_reducida:
            self._e(f"beq zero, zero, {etiqueta}", comentario)
        else:
            self._e(f"j {etiqueta}", comentario)

    def _mem(self, instr: str, reg: str, desp: int, base: str = "s0", comentario=""):
        """lw/sw/lb/sb con desplazamiento; usa t6 si no cabe en 12 bits."""
        if cabe_12_bits(desp):
            self._e(f"{instr} {reg}, {desp}({base})", comentario)
        else:
            self._cargar_inmediato("t6", desp)
            self._e(f"add t6, t6, {base}")
            self._e(f"{instr} {reg}, 0(t6)", comentario)

    def _sumar_inmediato(self, dest: str, fuente: str, valor: int, comentario=""):
        if valor == 0 and dest == fuente:
            return
        if cabe_12_bits(valor):
            self._e(f"addi {dest}, {fuente}, {valor}", comentario)
        else:
            self._cargar_inmediato("t6", valor)
            self._e(f"add {dest}, {fuente}, t6", comentario)

    @staticmethod
    def _etiqueta_global(nombre: str) -> str:
        return f"g_{nombre}"

    def _etiqueta_func(self, nombre: str) -> str:
        if nombre == "main":
            return "main"
        return f"f_{nombre}" if nombre in RESERVADOS_ASM else nombre

    def _cadena(self, texto: str) -> str:
        if texto not in self.cadenas:
            self.cadenas[texto] = f"str_{len(self.cadenas)}"
        return self.cadenas[texto]

    # ======================================================================
    # Programa
    # ======================================================================
    def generar(self, programa: Programa) -> str:
        globales = [d for d in programa.declaraciones if isinstance(d, DeclaracionVar)]
        funciones = [d for d in programa.declaraciones
                     if isinstance(d, Funcion) and d.cuerpo is not None]

        if self.es_reducida:
            otras = [f.nombre for f in funciones if f.nombre != "main"]
            if otras:
                raise ErrorGeneracion(
                    f"el procesador del curso no tiene 'jal'/'jalr' y este compilador de Python no emula "
                    f"llamadas; mueva {', '.join(otras)} dentro de main() o use la versión web (web/compilador.html)"
                )

        for g in globales:
            self._global(g)
        for f in funciones:
            self._funcion(f)
        if "__getc" in self.rutinas_usadas:
            self.datos += [
                "    .align 2",
                "__entrada_pos:                    # siguiente byte por leer en __entrada_buf",
                "    .word 0",
                "__entrada_buf:                    # búfer de una línea de entrada (ecall ReadString)",
                f"    .space {TAM_BUFER_ENTRADA}",
            ]

        entorno = ("Monociclo (Harvard)" if self.isa == "monociclo"
                   else "Multiciclo/Segmentado" if self.isa == "multiciclo"
                   else "RARS (ecall)")
        salida = [
            "# " + "=" * 66,
            "#  Código generado por el compilador C -> RISC-V",
            f"#  ISA destino: {self.isa.upper()}   |   Entorno: {entorno}",
            "# " + "=" * 66,
            "",
            "    .data",
        ]
        salida += self.datos
        for valor, etq in self.constantes.items():
            salida.append("    .align 2")
            salida.append(f"{etq}:")
            salida.append(f"    .word {valor}")
        for texto, etq in self.cadenas.items():
            salida.append(f"{etq}:")
            salida.append(f"    {self._directiva_cadena(texto)}")
        if self.es_reducida:
            salida += [
                "",
                "    .text",
                "    .globl main",
                "# Solo las 33 instrucciones del procesador del curso (R, I, L, S, B; sin jal, lui ni ecall)",
                "",
            ]
        else:
            salida += [
                "",
                "    .text",
                "    .globl _start",
                "    .globl main",
                "# Punto de entrada: llama a main y termina con su valor de retorno",
                "_start:",
                "    call main",
                f"    li a7, {ECALL['salir']}                      # Exit2: código de salida en a0",
                "    ecall",
                "",
            ]
        salida += self.texto
        salida += self._rutinas_software()
        return "\n".join(salida) + "\n"

    @staticmethod
    def _directiva_cadena(texto: str) -> str:
        escapes = {"\n": "\\n", "\t": "\\t", '"': '\\"', "\\": "\\\\"}
        if all(c in escapes or 32 <= ord(c) < 127 for c in texto):
            return '.asciz "' + "".join(escapes.get(c, c) for c in texto) + '"'
        # Con acentos u otros caracteres: bytes UTF-8 (con signo, como los guarda .byte)
        return ".byte " + ", ".join(str(byte_con_signo(b)) for b in bytes_cadena(texto)) + ", 0"

    # ---------------------------------------------------------------------
    def _global(self, d: DeclaracionVar):
        etq = self._etiqueta_global(d.nombre)
        sim = d.simbolo
        self.datos.append("    .align 2")
        self.datos.append(f"{etq}:{'':<10}# {d.tipo}{'[%d]' % d.tamano if d.es_arreglo else ''} {d.nombre}")
        if not d.es_arreglo:
            self.datos.append(f"    .word {getattr(d, 'valor_constante', 0)}")
            return
        n = sim.tamano
        if isinstance(d.valor, Cadena):
            valores = [byte_con_signo(b) for b in bytes_cadena(d.valor.valor)] + [0]
            valores = valores[:n]
        else:
            valores = getattr(d, "valor_constante", [])
        directiva, tam = (".byte", 1) if d.tipo == "char" else (".word", 4)
        if valores:
            self.datos.append(f"    {directiva} {', '.join(str(v) for v in valores)}")
        resto = (n - len(valores)) * tam
        if resto:
            self.datos.append(f"    .space {resto}")

    # ======================================================================
    # Funciones
    # ======================================================================
    def _funcion(self, f: Funcion):
        self.funcion = f
        etq = self._etiqueta_func(f.nombre)
        self.etiqueta_fin = f"{etq}_fin"

        # 1. Asignar desplazamientos a parámetros y locales
        usado = 0 if self.es_reducida else 8         # en modo reducido no hay llamadas (ra/s0)
        for p in f.parametros:
            usado += 4
            p.simbolo.desplazamiento = -usado
        for d in self._locales(f.cuerpo):
            if d.es_arreglo:
                tam = d.simbolo.tamano * (1 if d.tipo == "char" else 4)
                tam = (tam + 3) & ~3
            else:
                tam = 4
            usado += tam
            d.simbolo.desplazamiento = -usado
        self.tam_marco = (usado + 15) & ~15 if not self.es_reducida else usado

        firma = ", ".join(f"{p.tipo}{'[]' if p.es_arreglo else ''} {p.nombre}" for p in f.parametros)
        self.texto.append("")
        self.texto.append(f"# {'-' * 66}")
        self.texto.append(f"# {f.tipo_retorno} {f.nombre}({firma})      [marco: {self.tam_marco} bytes]")
        self.texto.append(f"# {'-' * 66}")
        self._etiqueta(etq)

        # 2. Prólogo
        F = self.tam_marco
        if self.es_reducida:
            self._cargar_inmediato("sp", self.sp_inicial, "inicializar puntero de pila")
            self._copiar_reg("s0", "sp", "s0 = inicio del marco")
            if F:
                self._sumar_inmediato("sp", "sp", -F, "reservar marco")
        else:
            self._sumar_inmediato("sp", "sp", -F, "reservar marco")
            if cabe_12_bits(F):
                self._e(f"sw ra, {F - 4}(sp)", "guardar dirección de retorno")
                self._e(f"sw s0, {F - 8}(sp)", "guardar s0 del llamador")
            else:
                self._sumar_inmediato("t6", "sp", F)
                self._e("sw ra, -4(t6)", "guardar dirección de retorno")
                self._e("sw s0, -8(t6)", "guardar s0 del llamador")
            self._sumar_inmediato("s0", "sp", F, "s0 = inicio del marco")
            for i, p in enumerate(f.parametros):
                self._mem("sw", f"a{i}", p.simbolo.desplazamiento, comentario=f"parámetro {p.nombre}")

        # 3. Cuerpo
        for s in f.cuerpo.sentencias:
            self._sentencia(s)
        if f.nombre == "main":
            self._cargar_inmediato("a0", 0, "main devuelve 0 por defecto")

        # 4. Epílogo
        self._etiqueta(self.etiqueta_fin)
        if self.es_reducida:
            self._e(f"beq zero, zero, {self.etiqueta_fin}", "fin del programa (halt)")
        else:
            if cabe_12_bits(F):
                self._e(f"lw ra, {F - 4}(sp)", "restaurar dirección de retorno")
                self._e(f"lw s0, {F - 8}(sp)", "restaurar s0")
                self._e(f"addi sp, sp, {F}", "liberar marco")
            else:
                self._e("lw ra, -4(s0)", "restaurar dirección de retorno")
                self._e("mv t6, s0")
                self._e("lw s0, -8(s0)", "restaurar s0")
                self._e("mv sp, t6", "liberar marco")
            self._e("ret")
        self.funcion = None

    def _locales(self, nodo):
        """Todas las DeclaracionVar dentro del cuerpo (en cualquier bloque anidado)."""
        if isinstance(nodo, DeclaracionVar):
            yield nodo
        elif isinstance(nodo, list):
            for x in nodo:
                yield from self._locales(x)
        elif isinstance(nodo, Bloque):
            yield from self._locales(nodo.sentencias)
        elif isinstance(nodo, Si):
            yield from self._locales(nodo.entonces)
            if nodo.sino:
                yield from self._locales(nodo.sino)
        elif isinstance(nodo, (Mientras, HacerMientras)):
            yield from self._locales(nodo.cuerpo)
        elif isinstance(nodo, Para):
            if isinstance(nodo.inicio, list):
                yield from self._locales(nodo.inicio)
            yield from self._locales(nodo.cuerpo)
        elif isinstance(nodo, Switch):
            for c in nodo.casos:
                yield from self._locales(c.sentencias)

    # ======================================================================
    # Sentencias
    # ======================================================================
    def _sentencia(self, s):
        getattr(self, f"_s_{type(s).__name__}")(s)

    def _s_Bloque(self, n: Bloque):
        for s in n.sentencias:
            self._sentencia(s)

    def _s_SentenciaVacia(self, n):
        pass

    def _s_DeclaracionVar(self, n: DeclaracionVar):
        sim = n.simbolo
        if n.valor is None:
            return
        self._comentario(f"l.{n.linea}: inicializar {n.nombre}")
        if not n.es_arreglo:
            self._expr(n.valor)
            self._guardar_escalar(sim, "t0")
            return
        es_char = n.tipo == "char"
        instr, tam = ("sb", 1) if es_char else ("sw", 4)
        if isinstance(n.valor, Cadena):
            octetos = bytes_cadena(n.valor.valor)
            for i, b in enumerate(octetos):
                self._cargar_inmediato("t0", byte_con_signo(b), repr(chr(b)) if b < 128 else f"byte UTF-8 0x{b:02x}")
                self._mem(instr, "t0", sim.desplazamiento + i * tam)
            iniciales = len(octetos)
        else:
            for i, e in enumerate(n.valor):
                self._expr(e)
                self._mem(instr, "t0", sim.desplazamiento + i * tam, comentario=f"{n.nombre}[{i}]")
            iniciales = len(n.valor)
        for i in range(iniciales, sim.tamano):           # el resto se llena con ceros
            self._mem(instr, "zero", sim.desplazamiento + i * tam, comentario=f"{n.nombre}[{i}] = 0")

    def _s_SentenciaExpr(self, n: SentenciaExpr):
        self._comentario(f"l.{n.linea}")
        self._expr(n.expresion)

    def _s_Si(self, n: Si):
        self._comentario(f"l.{n.linea}: if")
        etq_sino = self._nueva_etiqueta("sino")
        etq_fin = self._nueva_etiqueta("finsi") if n.sino else etq_sino
        self._saltar_si_falso(n.condicion, etq_sino)
        self._sentencia(n.entonces)
        if n.sino:
            self._salto_incondicional(etq_fin)
            self._etiqueta(etq_sino)
            self._sentencia(n.sino)
        self._etiqueta(etq_fin)

    def _s_Mientras(self, n: Mientras):
        self._comentario(f"l.{n.linea}: while")
        inicio = self._nueva_etiqueta("while")
        fin = self._nueva_etiqueta("finwhile")
        self._etiqueta(inicio)
        self._saltar_si_falso(n.condicion, fin)
        self.pila_bucles.append((inicio, fin))
        self._sentencia(n.cuerpo)
        self.pila_bucles.pop()
        self._salto_incondicional(inicio)
        self._etiqueta(fin)

    def _s_HacerMientras(self, n: HacerMientras):
        self._comentario(f"l.{n.linea}: do-while")
        inicio = self._nueva_etiqueta("do")
        cond = self._nueva_etiqueta("docond")
        fin = self._nueva_etiqueta("findo")
        self._etiqueta(inicio)
        self.pila_bucles.append((cond, fin))
        self._sentencia(n.cuerpo)
        self.pila_bucles.pop()
        self._etiqueta(cond)
        self._saltar_si_verdadero(n.condicion, inicio)
        self._etiqueta(fin)

    def _s_Para(self, n: Para):
        self._comentario(f"l.{n.linea}: for")
        if isinstance(n.inicio, list):
            for d in n.inicio:
                self._sentencia(d)
        elif n.inicio is not None:
            self._expr(n.inicio)
        cond = self._nueva_etiqueta("for")
        paso = self._nueva_etiqueta("forpaso")
        fin = self._nueva_etiqueta("finfor")
        self._etiqueta(cond)
        if n.condicion is not None:
            self._saltar_si_falso(n.condicion, fin)
        self.pila_bucles.append((paso, fin))
        self._sentencia(n.cuerpo)
        self.pila_bucles.pop()
        self._etiqueta(paso)
        if n.paso is not None:
            self._expr(n.paso)
        self._salto_incondicional(cond)
        self._etiqueta(fin)

    def _s_Switch(self, n: Switch):
        """Cadena de comparaciones: cada case salta a su etiqueta; los casos se
        emiten en orden, así que sin break la ejecución cae al siguiente."""
        self._comentario(f"l.{n.linea}: switch")
        fin = self._nueva_etiqueta("finswitch")
        etiquetas = [self._nueva_etiqueta("default" if c.valor is None else "case") for c in n.casos]
        self._expr(n.expresion)
        destino_default = fin
        for c, etq in zip(n.casos, etiquetas):
            if c.valor is None:
                destino_default = etq
            elif c.valor_constante == 0:
                if self.es_reducida:
                    self._e(f"beq t0, zero, {etq}", "case 0")
                else:
                    self._e(f"beqz t0, {etq}", "case 0")
            else:
                self._cargar_inmediato("t1", c.valor_constante)
                self._e(f"beq t0, t1, {etq}", f"case {c.valor_constante}")
        self._salto_incondicional(destino_default, "default" if destino_default != fin else "ningún case coincide")
        # break sale del switch; continue sigue apuntando al bucle que lo contiene
        continuar = self.pila_bucles[-1][0] if self.pila_bucles else None
        self.pila_bucles.append((continuar, fin))
        for c, etq in zip(n.casos, etiquetas):
            self._etiqueta(etq)
            for s in c.sentencias:
                self._sentencia(s)
        self.pila_bucles.pop()
        self._etiqueta(fin)

    def _s_Romper(self, n):
        self._salto_incondicional(self.pila_bucles[-1][1], "break")

    def _s_Continuar(self, n):
        self._salto_incondicional(self.pila_bucles[-1][0], "continue")

    def _s_Retorno(self, n: Retorno):
        self._comentario(f"l.{n.linea}: return")
        if n.valor is not None:
            self._expr(n.valor)
            self._copiar_reg("a0", "t0", "valor de retorno")
        self._salto_incondicional(self.etiqueta_fin)

    # ======================================================================
    # Saltos condicionales (evitan materializar 0/1 cuando no hace falta)
    # ======================================================================
    def _operandos_t0_t1(self, izq, der):
        """Evalúa izq -> t0 y der -> t1."""
        self._expr(izq)
        if self._es_simple(der):
            self._cargar_simple(der, "t1")
        else:
            self._push("t0")
            self._expr(der)
            self._copiar_reg("t1", "t0")
            self._pop("t0")

    def _saltar_si_falso(self, c, etiqueta):
        if isinstance(c, OpBinaria) and c.operador in SALTO_INVERSO:
            self._operandos_t0_t1(c.izq, c.der)
            self._e(f"{SALTO_INVERSO[c.operador]} t0, t1, {etiqueta}")
        elif isinstance(c, OpBinaria) and c.operador == "&&":
            self._saltar_si_falso(c.izq, etiqueta)
            self._saltar_si_falso(c.der, etiqueta)
        elif isinstance(c, OpBinaria) and c.operador == "||":
            verdadero = self._nueva_etiqueta("ok")
            self._saltar_si_verdadero(c.izq, verdadero)
            self._saltar_si_falso(c.der, etiqueta)
            self._etiqueta(verdadero)
        elif isinstance(c, OpUnaria) and c.operador == "!":
            self._saltar_si_verdadero(c.operando, etiqueta)
        else:
            self._expr(c)
            if self.es_reducida:
                self._e(f"beq t0, zero, {etiqueta}")
            else:
                self._e(f"beqz t0, {etiqueta}")

    def _saltar_si_verdadero(self, c, etiqueta):
        if isinstance(c, OpBinaria) and c.operador in SALTO_DIRECTO:
            self._operandos_t0_t1(c.izq, c.der)
            self._e(f"{SALTO_DIRECTO[c.operador]} t0, t1, {etiqueta}")
        elif isinstance(c, OpBinaria) and c.operador == "||":
            self._saltar_si_verdadero(c.izq, etiqueta)
            self._saltar_si_verdadero(c.der, etiqueta)
        elif isinstance(c, OpBinaria) and c.operador == "&&":
            falso = self._nueva_etiqueta("no")
            self._saltar_si_falso(c.izq, falso)
            self._saltar_si_verdadero(c.der, etiqueta)
            self._etiqueta(falso)
        elif isinstance(c, OpUnaria) and c.operador == "!":
            self._saltar_si_falso(c.operando, etiqueta)
        else:
            self._expr(c)
            self._e(f"bnez t0, {etiqueta}")

    # ======================================================================
    # Acceso a variables
    # ======================================================================
    def _es_simple(self, e) -> bool:
        """Expresiones que se cargan en un registro sin usar otros temporales."""
        return isinstance(e, (Literal, Cadena)) or isinstance(e, Variable)

    def _cargar_simple(self, e, reg):
        if isinstance(e, Literal):
            self._cargar_inmediato(reg, e.valor)
        elif isinstance(e, Cadena):
            self._e(f"la {reg}, {self._cadena(e.valor)}")
        else:
            self._cargar_variable(e.simbolo, reg)

    def _cargar_variable(self, sim, reg):
        if es_arreglo(sim.tipo):                       # el valor de un arreglo es su dirección
            self._direccion_base(sim, reg)
        elif sim.es_global:
            etq = self._etiqueta_global(sim.nombre)
            if self.es_reducida:
                self._e(f"lw {reg}, {etq}(zero)", sim.nombre)
            else:
                self._e(f"la {reg}, {etq}")
                self._e(f"lw {reg}, 0({reg})", sim.nombre)
        else:
            self._mem("lw", reg, sim.desplazamiento, comentario=sim.nombre)

    def _guardar_escalar(self, sim, reg):
        if sim.tipo == "char":
            self._truncar_char(reg)
        if sim.es_global:
            etq = self._etiqueta_global(sim.nombre)
            if self.es_reducida:
                self._e(f"sw {reg}, {etq}(zero)", f"{sim.nombre} = {reg}")
            else:
                self._e(f"la t6, {etq}")
                self._e(f"sw {reg}, 0(t6)", f"{sim.nombre} = {reg}")
        else:
            self._mem("sw", reg, sim.desplazamiento, comentario=f"{sim.nombre} = {reg}")

    def _truncar_char(self, reg):
        self._e(f"slli {reg}, {reg}, 24", "convertir a char")
        self._e(f"srai {reg}, {reg}, 24")

    def _direccion_base(self, sim, reg):
        """Dirección del primer elemento de un arreglo."""
        if sim.es_global:
            etq = self._etiqueta_global(sim.nombre)
            if self.es_reducida:
                self._e(f"addi {reg}, zero, {etq}", f"&{sim.nombre}[0]")
            else:
                self._e(f"la {reg}, {etq}", f"&{sim.nombre}[0]")
        elif sim.categoria == "parametro":             # el parámetro guarda la dirección
            self._mem("lw", reg, sim.desplazamiento, comentario=f"&{sim.nombre}[0]")
        else:
            self._sumar_inmediato(reg, "s0", sim.desplazamiento, f"&{sim.nombre}[0]")

    def _direccion_elemento(self, n: Indice):
        """Deja en t0 la dirección de arreglo[indice]."""
        sim = n.arreglo.simbolo
        es_char = tipo_base(sim.tipo) == "char"
        tam = 1 if es_char else 4
        if isinstance(n.indice, Literal):
            self._direccion_base(sim, "t0")
            if n.indice.valor:
                self._sumar_inmediato("t0", "t0", n.indice.valor * tam)
            return
        self._expr(n.indice)
        if tam == 4:
            self._e("slli t0, t0, 2", "índice * 4")
        self._direccion_base(sim, "t1")
        self._e("add t0, t1, t0", f"&{sim.nombre}[i]")

    def _instr_elemento(self, n: Indice, cargar: bool) -> str:
        es_char = tipo_base(n.arreglo.simbolo.tipo) == "char"
        if cargar:
            return "lb" if es_char else "lw"
        return "sb" if es_char else "sw"

    # ======================================================================
    # Expresiones: el resultado queda en t0
    # ======================================================================
    def _expr(self, e):
        getattr(self, f"_x_{type(e).__name__}")(e)

    def _x_Literal(self, e: Literal):
        self._cargar_inmediato("t0", e.valor)

    def _x_Cadena(self, e: Cadena):
        self._e(f"la t0, {self._cadena(e.valor)}")

    def _x_Variable(self, e: Variable):
        self._cargar_variable(e.simbolo, "t0")

    def _x_Indice(self, e: Indice):
        self._direccion_elemento(e)
        self._e(f"{self._instr_elemento(e, True)} t0, 0(t0)", f"{e.arreglo.nombre}[...]")

    def _x_OpUnaria(self, e: OpUnaria):
        self._expr(e.operando)
        if e.operador == "-":
            self._e("neg t0, t0")
        elif e.operador == "~":
            self._e("not t0, t0")
        elif e.operador == "!":
            self._e("seqz t0, t0")

    def _x_OpBinaria(self, e: OpBinaria):
        op = e.operador
        if op in ("&&", "||"):
            falso, fin = self._nueva_etiqueta("falso"), self._nueva_etiqueta("fin")
            self._saltar_si_falso(e, falso)
            self._cargar_inmediato("t0", 1)
            self._salto_incondicional(fin)
            self._etiqueta(falso)
            self._cargar_inmediato("t0", 0)
            self._etiqueta(fin)
            return

        # Forma con inmediato: t0 = t0 op k
        if isinstance(e.der, Literal):
            k = e.der.valor
            if op == "-" and cabe_12_bits(-k):
                self._expr(e.izq)
                self._e(f"addi t0, t0, {-k}")
                return
            if op in OPS_INMEDIATO and cabe_12_bits(k) and (op not in ("<<", ">>") or 0 <= k < 32):
                self._expr(e.izq)
                self._e(f"{OPS_INMEDIATO[op]} t0, t0, {k}")
                return

        self._operandos_t0_t1(e.izq, e.der)
        self._operacion(op, "t0", "t0", "t1")

    def _x_Condicional(self, e):
        no = self._nueva_etiqueta("sino")
        fin = self._nueva_etiqueta("fincond")
        self._saltar_si_falso(e.condicion, no)
        self._expr(e.si)
        self._salto_incondicional(fin)
        self._etiqueta(no)
        self._expr(e.no)
        self._etiqueta(fin)

    def _usar(self, rutina):
        if rutina not in self.rutinas_usadas:
            self.rutinas_usadas.add(rutina)
            for dep in DEPENDENCIAS.get(rutina, []):
                self._usar(dep)

    def _operacion(self, op, d, a, b):
        """d = a op b (a y b son registros)."""
        if self.es_reducida and op in ("*", "/", "%"):
            raise ErrorGeneracion(
                f"el operador '{op}' necesita mul/div o una llamada a rutina (jal), que el procesador del curso "
                "no tiene; use la versión web (web/compilador.html), que la hace por software sin jal"
            )
        simples = {"+": "add", "-": "sub", "&": "and", "|": "or", "^": "xor",
                   "<<": "sll", ">>": "sra"}
        if op in simples:
            self._e(f"{simples[op]} {d}, {a}, {b}")
        elif op in ("*", "/", "%"):
            if self.isa == "rv32im":
                self._e(f"{ {'*': 'mul', '/': 'div', '%': 'rem'}[op]} {d}, {a}, {b}")
            else:
                rutina = "__mulsi3" if op == "*" else "__divmodsi4"
                self._usar(rutina)
                self._e(f"mv a0, {a}")
                self._e(f"mv a1, {b}")
                self._e(f"call {rutina}", f"{op} por software (RV32I sin extensión M)")
                self._e(f"mv {d}, {'a1' if op == '%' else 'a0'}")
        elif op == "<":
            self._e(f"slt {d}, {a}, {b}")
        elif op == ">":
            self._e(f"slt {d}, {b}, {a}")
        elif op == "<=":
            self._e(f"slt {d}, {b}, {a}")
            self._e(f"xori {d}, {d}, 1")
        elif op == ">=":
            self._e(f"slt {d}, {a}, {b}")
            self._e(f"xori {d}, {d}, 1")
        elif op == "==":
            self._e(f"sub {d}, {a}, {b}")
            self._e(f"seqz {d}, {d}")
        elif op == "!=":
            self._e(f"sub {d}, {a}, {b}")
            self._e(f"snez {d}, {d}")
        else:
            raise ErrorGeneracion(f"operador no soportado: {op}")

    # -- asignaciones -----------------------------------------------------
    def _x_Asignacion(self, e: Asignacion):
        op = e.operador[:-1]                       # "+=" -> "+", "=" -> ""
        obj = e.objetivo
        if isinstance(obj, Variable):
            sim = obj.simbolo
            self._expr(e.valor)
            if op:
                self._copiar_reg("t1", "t0")
                self._cargar_variable(sim, "t0")
                self._operacion(op, "t0", "t0", "t1")
            self._guardar_escalar(sim, "t0")
            return
        # Elemento de arreglo
        self._direccion_elemento(obj)
        self._push("t0")
        self._expr(e.valor)
        self._pop("t1")                            # t1 = dirección
        if op:
            self._e(f"{self._instr_elemento(obj, True)} t2, 0(t1)")
            self._operacion(op, "t0", "t2", "t0")
        if tipo_base(obj.arreglo.simbolo.tipo) == "char":
            self._truncar_char("t0")
        self._e(f"{self._instr_elemento(obj, False)} t0, 0(t1)", f"{obj.arreglo.nombre}[...] = t0")

    def _x_IncDec(self, e: IncDec):
        delta = 1 if e.operador == "++" else -1
        obj = e.objetivo
        if isinstance(obj, Variable):
            self._cargar_variable(obj.simbolo, "t0")
            self._e(f"addi t1, t0, {delta}")
            self._guardar_escalar(obj.simbolo, "t1")
            if e.prefijo:
                self._copiar_reg("t0", "t1")
            return
        self._direccion_elemento(obj)
        self._copiar_reg("t1", "t0")
        self._e(f"{self._instr_elemento(obj, True)} t0, 0(t1)")
        self._e(f"addi t2, t0, {delta}")
        self._e(f"{self._instr_elemento(obj, False)} t2, 0(t1)")
        if e.prefijo:
            self._copiar_reg("t0", "t2")
            if tipo_base(obj.arreglo.simbolo.tipo) == "char":
                self._truncar_char("t0")

    # -- llamadas ---------------------------------------------------------
    def _x_Llamada(self, e: Llamada):
        if self.es_reducida:
            raise ErrorGeneracion(
                f"l.{e.linea}: la llamada a '{e.nombre}()' requiere 'ecall' o 'jal'/'jalr', que el procesador "
                f"del curso no tiene; guarde los resultados en variables globales (o use la versión web)"
            )
        if e.nombre == "printf":
            self._printf(e)
            return
        if e.nombre == "putchar":
            self._expr(e.argumentos[0])
            self._e("mv a0, t0")
            self._e(f"li a7, {ECALL['char']}", "ecall: imprimir carácter")
            self._e("ecall")
            return
        if e.nombre == "puts":
            self._expr(e.argumentos[0])
            self._e("mv a0, t0")
            self._e(f"li a7, {ECALL['cadena']}", "ecall: imprimir cadena")
            self._e("ecall")
            self._e("li a0, 10")
            self._e(f"li a7, {ECALL['char']}", "puts agrega '\\n'")
            self._e("ecall")
            return
        if e.nombre == "getchar":
            self._usar("__getc")
            self._e("call __getc", "getchar(): siguiente carácter de la entrada")
            self._e("mv t0, a0")
            return
        if e.nombre == "scanf":
            self._scanf(e)
            return

        args = e.argumentos
        complejos = [a for a in args if not self._es_simple(a)]
        if complejos:
            # Evaluar y apilar los argumentos; el último va directo a su registro
            for a in args[:-1]:
                self._expr(a)
                self._push("t0")
            self._expr(args[-1])
            self._e(f"mv a{len(args) - 1}, t0")
            for i in reversed(range(len(args) - 1)):
                self._pop(f"a{i}")
        else:
            for i, a in enumerate(args):
                self._cargar_simple(a, f"a{i}")
        self._e(f"call {self._etiqueta_func(e.nombre)}")
        self._e("mv t0, a0", "resultado de la llamada")

    def _printf(self, e: Llamada):
        valores = e.argumentos[1:]
        # Como en C, todos los argumentos se evalúan antes de imprimir. Si alguno
        # no es simple (p. ej. una llamada que también imprime), se apilan primero.
        apilados = any(not self._es_simple(v) for v in valores)
        if apilados:
            self._comentario("evaluar los argumentos de printf antes de imprimir")
            for v in valores:
                self._expr(v)
                self._push("t0")
        n, k = len(valores), 0
        for clase, dato in e.formato:
            if clase == "texto":
                self._e(f"la a0, {self._cadena(dato)}")
                self._e(f"li a7, {ECALL['cadena']}", f"ecall: imprimir {dato!r}")
            else:
                if apilados:
                    self._e(f"lw a0, {(n - 1 - k) * 4}(sp)", f"argumento {k + 1} de printf")
                else:
                    self._cargar_simple(valores[k], "a0")
                k += 1
                self._e(f"li a7, {ECALL_PRINTF[dato]}", f"ecall: imprimir %{dato}")
            self._e("ecall")
        if apilados:
            self._e(f"addi sp, sp, {4 * n}", "descartar argumentos de printf")

    def _direccion(self, obj):
        """Deja en t0 la dirección de una variable escalar o de un elemento de arreglo."""
        if isinstance(obj, Indice):
            self._direccion_elemento(obj)
            return
        sim = obj.simbolo
        if sim.es_global:
            self._e(f"la t0, {self._etiqueta_global(sim.nombre)}", f"&{sim.nombre}")
        else:
            self._sumar_inmediato("t0", "s0", sim.desplazamiento, f"&{sim.nombre}")

    def _scanf(self, e: Llamada):
        """Como en C: devuelve cuántos valores leyó, 0 si el primero no coincide
        (el texto inválido queda en la entrada) o -1 si la entrada se acabó."""
        destinos = e.argumentos[1:]
        esps = e.formato_scanf
        n = len(destinos)
        fin = self._nueva_etiqueta("finscanf")
        if n:
            self._comentario("scanf: apilar las direcciones de destino")
        for esp, d in zip(esps, destinos):
            if esp == "s":
                self._expr(d)                                  # el arreglo ya es una dirección
            else:
                self._direccion(d.operando)
            self._push("t0")
        fallas = []
        for k, (esp, d) in enumerate(zip(esps, destinos)):
            desp = (n - 1 - k) * 4
            falla = self._nueva_etiqueta("scanffalla")
            fallas.append((k, falla))
            if esp == "s":
                self._usar("__scanf_str")
                self._e(f"lw a0, {desp}(sp)", f"destino {k + 1}: arreglo {d.simbolo.nombre}")
                self._e(f"li a1, {d.simbolo.tamano}", "tamaño del arreglo")
                self._e("call __scanf_str", "leer una palabra (%s)")
                self._e(f"blez a1, {falla}")
                continue
            rutina = "__scanf_char" if esp == "c" else "__scanf_int"
            self._usar(rutina)
            self._e(f"call {rutina}", f"leer %{esp}: a0 = valor, a1 = estado")
            self._e(f"blez a1, {falla}")
            self._e(f"lw t1, {desp}(sp)", f"dirección del destino {k + 1}")
            obj = d.operando
            if isinstance(obj, Indice) and tipo_base(obj.arreglo.simbolo.tipo) == "char":
                self._e("sb a0, 0(t1)")
            else:
                if isinstance(obj, Variable) and obj.simbolo.tipo == "char":
                    self._truncar_char("a0")
                self._e("sw a0, 0(t1)")
        self._e(f"li t0, {n}", "scanf devuelve cuántos valores leyó")
        if fallas:
            self._e(f"j {fin}")
        for i, (k, falla) in enumerate(fallas):
            self._etiqueta(falla)
            if k == 0:
                self._e("mv t0, a1", "0: no coincidió · -1: fin de la entrada")
            else:
                self._e(f"li t0, {k}", f"solo se leyeron {k} valor(es)")
            if i < len(fallas) - 1:
                self._e(f"j {fin}")
        self._etiqueta(fin)
        if n:
            self._e(f"addi sp, sp, {4 * n}", "descartar las direcciones")

    # ======================================================================
    # Rutinas de biblioteca: * / % por software (RV32I) y entrada estándar
    # ======================================================================
    def _rutinas_software(self) -> list[str]:
        r = []
        for nombre in ORDEN_RUTINAS:
            if nombre in self.rutinas_usadas and nombre in RUTINAS_ENTRADA:
                r += [""] + RUTINAS_ENTRADA[nombre]
        return self._rutinas_aritmeticas() + r

    def _rutinas_aritmeticas(self) -> list[str]:
        r = []
        if "__mulsi3" in self.rutinas_usadas:
            r += [
                "",
                "# " + "-" * 66,
                "# __mulsi3: a0 = a0 * a1   (suma y desplazamiento; usa t3-t5)",
                "# " + "-" * 66,
                "__mulsi3:",
                "    mv t3, a0                     # multiplicando",
                "    mv t4, a1                     # multiplicador",
                "    li a0, 0                      # acumulador",
                "__mulsi3_ciclo:",
                "    beqz t4, __mulsi3_fin",
                "    andi t5, t4, 1",
                "    beqz t5, __mulsi3_sig",
                "    add a0, a0, t3",
                "__mulsi3_sig:",
                "    slli t3, t3, 1",
                "    srli t4, t4, 1",
                "    j __mulsi3_ciclo",
                "__mulsi3_fin:",
                "    ret",
            ]
        if "__divmodsi4" in self.rutinas_usadas:
            r += [
                "",
                "# " + "-" * 66,
                "# __divmodsi4: a0 = a0 / a1 , a1 = a0 % a1  (con signo, como en C)",
                "# División con restauración de 32 pasos; usa a2, a3, t3-t5",
                "# " + "-" * 66,
                "__divmodsi4:",
                "    srai a2, a0, 31               # a2 = -1 si el dividendo es negativo",
                "    srai a3, a1, 31               # a3 = -1 si el divisor es negativo",
                "    xor a0, a0, a2",
                "    sub a0, a0, a2                # a0 = |dividendo|",
                "    xor a1, a1, a3",
                "    sub a1, a1, a3                # a1 = |divisor|",
                "    li t3, 0                      # residuo parcial",
                "    li t4, 32                     # contador de bits",
                "__divmodsi4_ciclo:",
                "    srli t5, a0, 31",
                "    slli t3, t3, 1",
                "    or t3, t3, t5                 # residuo = (residuo << 1) | bit alto",
                "    slli a0, a0, 1",
                "    bltu t3, a1, __divmodsi4_sig",
                "    sub t3, t3, a1",
                "    ori a0, a0, 1                 # bit del cociente = 1",
                "__divmodsi4_sig:",
                "    addi t4, t4, -1",
                "    bnez t4, __divmodsi4_ciclo",
                "    xor t3, t3, a2",
                "    sub t3, t3, a2                # el residuo lleva el signo del dividendo",
                "    xor a3, a3, a2                # cociente negativo si los signos difieren",
                "    xor a0, a0, a3",
                "    sub a0, a0, a3",
                "    mv a1, t3",
                "    ret",
            ]
        return r


def generar_codigo(programa: Programa, isa: str = "monociclo", comentarios: bool = True,
                   sp_inicial: int = SP_INICIAL_MC) -> str:
    return GeneradorRISCV(isa, comentarios, sp_inicial).generar(programa)

"""
Compilador C -> RISC-V - programa principal
===========================================
Ejecuta las cuatro fases:

    código C ──► [Léxico] ──► tokens ──► [Sintáctico] ──► AST
             ──► [Semántico] ──► AST anotado ──► [Generador] ──► ensamblador RISC-V (.s)

Uso:
    python compilador.py programa.c [-o salida.s] [--isa monociclo|multiciclo|rv32im|rv32i]
                         [--exportar hex|mem|bin|txt|coe|mif|logisim|todos]
                         [--tokens] [--ast] [--tabla] [--asm] [--todo] [--sin-comentarios]
"""

import argparse
import os
import sys

from lexico import tokenizar, ErrorLexico
from sintactico import parsear, imprimir_ast, ErrorSintactico
from semantico import AnalizadorSemantico, ErrorSemantico
from generador import GeneradorRISCV, ErrorGeneracion, ISAS, SP_INICIAL_MC
from exportador_binario import (
    ensamblar, exportar_programa, ErrorEnsamblado, FORMATOS_EXPORTACION,
)


def titulo(texto):
    print(f"\n{'=' * 70}\n {texto}\n{'=' * 70}")


def compilar(fuente: str, isa="monociclo", ver_tokens=False, ver_ast=False,
             ver_tabla=False, comentarios=True, sp_inicial=SP_INICIAL_MC) -> str | None:
    """Devuelve el código ensamblador o None si hubo errores."""
    # ---- Fase 1: Léxico -------------------------------------------------
    try:
        tokens = tokenizar(fuente)
    except ErrorLexico as e:
        print(e)
        return None
    if ver_tokens:
        titulo("FASE 1 · ANÁLISIS LÉXICO (tokens)")
        print(f"  {'TIPO':<14}{'LEXEMA':<20}POSICIÓN")
        for t in tokens:
            print(f"  {t.tipo:<14}{t.valor!r:<20}{t.linea}:{t.columna}")
    print(f"✔ Análisis léxico correcto ({len(tokens) - 1} tokens)")

    # ---- Fase 2: Sintáctico ---------------------------------------------
    try:
        ast = parsear(tokens)
    except ErrorSintactico as e:
        print(e)
        return None
    if ver_ast:
        titulo("FASE 2 · ANÁLISIS SINTÁCTICO (AST)")
        imprimir_ast(ast)
    print("✔ Análisis sintáctico correcto")

    # ---- Fase 3: Semántico ----------------------------------------------
    sem = AnalizadorSemantico()
    try:
        sem.analizar(ast)
    except ErrorSemantico:
        for w in sem.advertencias:
            print(w)
        for e in sem.errores:
            print(e)
        print(f"✘ Análisis semántico: {len(sem.errores)} error(es)")
        return None
    for w in sem.advertencias:
        print(w)
    print("✔ Análisis semántico correcto")

    # ---- Fase 4: Generación de código RISC-V ----------------------------
    try:
        asm = GeneradorRISCV(isa, comentarios, sp_inicial=sp_inicial).generar(ast)
    except ErrorGeneracion as e:
        print(f"✘ Error de generación ({isa.upper()}): {e}")
        return None
    if ver_tabla:            # después de generar, la tabla ya incluye los desplazamientos
        titulo("FASE 3 · TABLA DE SÍMBOLOS")
        sem.imprimir_tabla()
    print(f"✔ Código {isa.upper()} generado ({sum(1 for l in asm.splitlines() if l.startswith('    ') and not l.strip().startswith(('#', '.')))} instrucciones)")
    return asm


def main():
    p = argparse.ArgumentParser(description="Compilador de un subconjunto de C a ensamblador y binario RISC-V")
    p.add_argument("archivo", help="archivo fuente en C")
    p.add_argument("-o", "--salida", help="archivo .s de salida (por defecto: mismo nombre con .s)")
    p.add_argument("--isa", choices=ISAS, default="monociclo",
                   help="monociclo / multiciclo: solo instrucciones de 06 SEGMENTACION DEL PROCESADOR (por defecto); "
                        "rv32im / rv32i: RV32 completo para RARS")
    p.add_argument("--sp", type=int, default=SP_INICIAL_MC,
                   help=f"dirección inicial de sp para monociclo/multiciclo (por defecto: {SP_INICIAL_MC})")
    p.add_argument("--exportar", choices=FORMATOS_EXPORTACION,
                   help="exportar binario para el procesador (hex, mem, bin, txt, coe, mif, logisim, todos)")
    p.add_argument("--tokens", action="store_true", help="mostrar la lista de tokens")
    p.add_argument("--ast", action="store_true", help="mostrar el árbol sintáctico")
    p.add_argument("--tabla", action="store_true", help="mostrar la tabla de símbolos")
    p.add_argument("--asm", action="store_true", help="mostrar el ensamblador generado")
    p.add_argument("--todo", action="store_true", help="mostrar todas las fases")
    p.add_argument("--sin-comentarios", action="store_true", help="no comentar el ensamblador")
    a = p.parse_args()

    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except AttributeError:
        pass

    with open(a.archivo, encoding="utf-8") as f:
        fuente = f.read()

    asm = compilar(fuente, a.isa, a.tokens or a.todo, a.ast or a.todo,
                   a.tabla or a.todo, not a.sin_comentarios, sp_inicial=a.sp)
    if asm is None:
        sys.exit(1)

    salida = a.salida or os.path.splitext(a.archivo)[0] + ".s"
    with open(salida, "w", encoding="utf-8", newline="\n") as f:
        f.write(asm)
    if a.asm or a.todo:
        titulo(f"FASE 4 · ENSAMBLADOR RISC-V ({a.isa.upper()})")
        print(asm)
    print(f"\nCompilación exitosa → {salida}")

    if a.exportar:
        try:
            prog = ensamblar(asm, a.isa)
            base = os.path.splitext(salida)[0]
            archivos = exportar_programa(prog, base, a.exportar)
            print(f"✔ Binario exportado ({len(prog.instrucciones)} instrucciones, {len(prog.datos)} bytes .data):")
            if a.isa == "multiciclo":
                r = prog.riesgos
                print(
                    f"  Segmentación 5 etapas → Load-Use: {r['load_use']} | "
                    f"RAW (EX→EX): {r['raw_ex']} | RAW (MEM→EX): {r['raw_mem']} | Control (beq): {r['control']}"
                )
            for ruta in archivos:
                print(f"  → {ruta}")
        except ErrorEnsamblado as e:
            print(f"✘ Error al exportar binario: {e}")
            sys.exit(1)


if __name__ == "__main__":
    main()

"""
Ensamblador y Exportador Binario RISC-V (RV32I / RV32IM / procesador del curso)
===============================================================================
Ensambla el código generado (.s) a palabras de 32 bits en código máquina y lo
exporta en formatos listos para cargar en procesadores RISC-V en hardware o
simulación (FPGA, Verilog $readmemh/$readmemb, Vivado .coe, Quartus .mif,
Logisim v2.0 raw y binario crudo .bin).

En los modos del procesador del curso ('monociclo', 'multiciclo', 'segmentado',
'segmentado_nop') valida que, tras expandir las pseudoinstrucciones, solo queden
las 33 instrucciones de las presentaciones (00 a 06):
  R: add sub and or xor slt sltu sll srl sra
  I: addi andi ori xori slti sltiu slli srli srai
  L: lb lh lw lbu lhu        S: sb sh sw
  B: beq bne blt bge bltu bgeu
(no hay jal/jalr, lui/auipc, ecall ni mul/div). Acepta también el ensamblador de la
versión web, incluidas las direcciones largas %a11(etq) / %b11(etq).
"""

from __future__ import annotations

import argparse
import os
import re
import struct
import sys
from dataclasses import dataclass, field


ABI = [
    "zero", "ra", "sp", "gp", "tp", "t0", "t1", "t2",
    "s0", "s1", "a0", "a1", "a2", "a3", "a4", "a5",
    "a6", "a7", "s2", "s3", "s4", "s5", "s6", "s7",
    "s8", "s9", "s10", "s11", "t3", "t4", "t5", "t6",
]
REG = {n: i for i, n in enumerate(ABI)}
for i in range(32):
    REG[f"x{i}"] = i
REG["fp"] = 8

OP_R = {
    "add": (0x00, 0), "sub": (0x20, 0), "sll": (0x00, 1), "slt": (0x00, 2),
    "sltu": (0x00, 3), "xor": (0x00, 4), "srl": (0x00, 5), "sra": (0x20, 5),
    "or": (0x00, 6), "and": (0x00, 7),
    "mul": (0x01, 0), "mulh": (0x01, 1), "mulhsu": (0x01, 2), "mulhu": (0x01, 3),
    "div": (0x01, 4), "divu": (0x01, 5), "rem": (0x01, 6), "remu": (0x01, 7),
}
OP_I = {"addi": 0, "slti": 2, "sltiu": 3, "xori": 4, "ori": 6, "andi": 7}
OP_SH = {"slli": (0x00, 1), "srli": (0x00, 5), "srai": (0x20, 5)}
OP_L = {"lb": 0, "lh": 1, "lw": 2, "lbu": 4, "lhu": 5}
OP_S = {"sb": 0, "sh": 1, "sw": 2}
OP_B = {"beq": 0, "bne": 1, "blt": 4, "bge": 5, "bltu": 6, "bgeu": 7}

EXT_M = {"mul", "mulh", "mulhsu", "mulhu", "div", "divu", "rem", "remu"}
MODOS_CURSO = ("monociclo", "multiciclo", "segmentado", "segmentado_nop")
INSTRUCCIONES_CURSO = {
    "add", "sub", "and", "or", "xor", "slt", "sltu", "sll", "srl", "sra",
    "addi", "andi", "ori", "xori", "slti", "sltiu", "slli", "srli", "srai",
    "lb", "lh", "lw", "lbu", "lhu", "sb", "sh", "sw",
    "beq", "bne", "blt", "bge", "bltu", "bgeu",
}

OPCODE = {
    "R": 0b0110011,
    "I": 0b0010011,
    "L": 0b0000011,
    "S": 0b0100011,
    "B": 0b1100011,
    "JAL": 0b1101111,
    "JALR": 0b1100111,
    "LUI": 0b0110111,
    "AUIPC": 0b0010111,
    "SYS": 0b1110011,
}

FORMATOS_EXPORTACION = ("hex", "mem", "bin", "txt", "coe", "mif", "logisim", "todos")


class ErrorEnsamblado(Exception):
    pass


@dataclass
class InstruccionCodificada:
    pc: int
    word: int
    op: str
    fmt: str
    rd: int = 0
    rs1: int = 0
    rs2: int = 0
    imm: int = 0
    texto: str = ""
    fuente: str = ""
    linea: int = 0
    destino: str = ""


@dataclass
class ProgramaEnsamblado:
    isa: str
    text_base: int
    data_base: int
    instrucciones: list[InstruccionCodificada] = field(default_factory=list)
    datos: bytearray = field(default_factory=bytearray)
    etiquetas: dict[str, int] = field(default_factory=dict)
    riesgos: dict = field(default_factory=dict)

    def palabras_text(self) -> list[int]:
        return [ins.word & 0xFFFFFFFF for ins in self.instrucciones]

    def palabras_data(self) -> list[int]:
        if not self.datos:
            return []
        out = []
        for i in range(0, len(self.datos), 4):
            b0 = self.datos[i]
            b1 = self.datos[i + 1] if i + 1 < len(self.datos) else 0
            b2 = self.datos[i + 2] if i + 2 < len(self.datos) else 0
            b3 = self.datos[i + 3] if i + 3 < len(self.datos) else 0
            out.append((b0 | (b1 << 8) | (b2 << 16) | (b3 << 24)) & 0xFFFFFFFF)
        return out

    def palabras_unificadas(self) -> list[int]:
        """Imagen unificada para Multiciclo: .text desde 0x00000000 seguido de .data."""
        return self.palabras_text() + self.palabras_data()


def _quitar_comentario(linea: str) -> str:
    out = []
    en_cadena = False
    i = 0
    while i < len(linea):
        c = linea[i]
        if en_cadena and c == "\\":
            out.append(c)
            if i + 1 < len(linea):
                out.append(linea[i + 1])
            i += 2
            continue
        if c == '"':
            en_cadena = not en_cadena
        if c == "#" and not en_cadena:
            break
        out.append(c)
        i += 1
    return "".join(out).strip()


def _bytes_asciz(arg: str, linea: int) -> list[int]:
    s = arg.strip()
    if len(s) < 2 or s[0] != '"' or s[-1] != '"':
        raise ErrorEnsamblado(f"l.{linea}: cadena mal formada: {arg}")
    s = s[1:-1]
    esc = {"n": 10, "t": 9, '"': 34, "\\": 92, "0": 0, "r": 13}
    res: list[int] = []
    i = 0
    while i < len(s):
        if s[i] == "\\":
            if i + 1 >= len(s) or s[i + 1] not in esc:
                raise ErrorEnsamblado(f"l.{linea}: escape inválido en cadena")
            res.append(esc[s[i + 1]])
            i += 2
        else:
            res.extend(s[i].encode("utf-8"))
            i += 1
    return res


def _cabe12(v: int) -> bool:
    return -2048 <= v <= 2047


def _a_int32(v: int) -> int:
    v &= 0xFFFFFFFF
    return v - (1 << 32) if v & 0x80000000 else v


def _parsear_num(s: str, linea: int) -> int:
    try:
        return int(s, 0)
    except ValueError:
        raise ErrorEnsamblado(f"l.{linea}: número inválido '{s}'")


def _parsear_reg(s: str, linea: int) -> int:
    if s not in REG:
        raise ErrorEnsamblado(f"l.{linea}: registro inválido '{s}'")
    return REG[s]


def _parsear_memop(s: str, linea: int) -> tuple[str, int]:
    m = re.match(r"^([^\s()]+)\((\w+)\)$", s.strip())
    if not m:
        raise ErrorEnsamblado(f"l.{linea}: operando de memoria inválido '{s}'")
    return m.group(1), _parsear_reg(m.group(2), linea)


def _es_entero(s: str) -> bool:
    try:
        int(s, 0)
        return True
    except ValueError:
        return False


def ensamblar(asm: str, isa: str = "monociclo") -> ProgramaEnsamblado:
    """Ensambla código fuente RISC-V (.s) a código máquina de 32 bits."""
    es_mc = isa in MODOS_CURSO
    text_base = 0x00000000 if es_mc else 0x00400000
    seg = "text"
    pc = text_base
    datos = bytearray()
    etiquetas: dict[str, int] = {}
    etiquetas_datos: set[str] = set()
    pendientes_datos: list[tuple[int, str, int]] = []
    items: list[dict] = []

    def alinear(a: int):
        while len(datos) % a:
            datos.append(0)

    def expandir(op: str, args: list[str], linea: int) -> list[dict]:
        res = _expandir(op, args, linea)
        if es_mc:
            for it in res:
                if it["op"] not in INSTRUCCIONES_CURSO:
                    raise ErrorEnsamblado(
                        f"l.{linea}: '{it['op']}' no existe en el procesador del curso ({isa}); "
                        "solo hay tipo R: add sub and or xor slt sltu sll srl sra · tipo I: addi andi ori "
                        "xori slti sltiu slli srli srai · cargas: lb lh lw lbu lhu · almacenamientos: "
                        "sb sh sw · saltos: beq bne blt bge bltu bgeu"
                    )
        return res

    def _expandir(op: str, args: list[str], linea: int) -> list[dict]:
        if op in EXT_M and isa == "rv32i":
            raise ErrorEnsamblado(f"l.{linea}: '{op}' pertenece a la extensión M y la ISA es RV32I")

        def R(o: str, rd: int, rs1: int, rs2: int) -> dict:
            return {"op": o, "rd": rd, "rs1": rs1, "rs2": rs2}

        def I(o: str, rd: int, rs1: int, imm: int = 0, ref: dict | None = None) -> dict:
            d = {"op": o, "rd": rd, "rs1": rs1, "imm": imm}
            if ref:
                d["ref"] = ref
            return d

        if op in OP_R:
            return [R(op, _parsear_reg(args[0], linea), _parsear_reg(args[1], linea), _parsear_reg(args[2], linea))]
        if op in OP_I:
            if _es_entero(args[2]):
                return [I(op, _parsear_reg(args[0], linea), _parsear_reg(args[1], linea), _parsear_num(args[2], linea))]
            parte = re.match(r"^%(a11|b11)\((.+)\)$", args[2])   # dirección de más de 12 bits (web)
            ref = {"tipo": parte.group(1), "etq": parte.group(2)} if parte else {"tipo": "abs", "etq": args[2]}
            return [I(op, _parsear_reg(args[0], linea), _parsear_reg(args[1], linea), 0, ref)]
        if op in OP_SH:
            return [I(op, _parsear_reg(args[0], linea), _parsear_reg(args[1], linea), _parsear_num(args[2], linea))]
        if op in OP_L:
            off_s, base = _parsear_memop(args[1], linea)
            if _es_entero(off_s):
                return [I(op, _parsear_reg(args[0], linea), base, _parsear_num(off_s, linea))]
            return [I(op, _parsear_reg(args[0], linea), base, 0, {"tipo": "abs", "etq": off_s})]
        if op in OP_S:
            off_s, base = _parsear_memop(args[1], linea)
            if _es_entero(off_s):
                return [{"op": op, "rs2": _parsear_reg(args[0], linea), "rs1": base, "imm": _parsear_num(off_s, linea)}]
            return [{"op": op, "rs2": _parsear_reg(args[0], linea), "rs1": base, "imm": 0,
                     "ref": {"tipo": "abs", "etq": off_s}}]
        if op in OP_B:
            return [{"op": op, "rs1": _parsear_reg(args[0], linea), "rs2": _parsear_reg(args[1], linea),
                     "ref": {"tipo": "b", "etq": args[2]}}]

        # Pseudoinstrucciones e instrucciones extra para rv32i / rv32im
        if op == "beqz":
            return [{"op": "beq", "rs1": _parsear_reg(args[0], linea), "rs2": 0, "ref": {"tipo": "b", "etq": args[1]}}]
        if op == "bnez":
            return [{"op": "bne", "rs1": _parsear_reg(args[0], linea), "rs2": 0, "ref": {"tipo": "b", "etq": args[1]}}]
        if op == "bltz":
            return [{"op": "blt", "rs1": _parsear_reg(args[0], linea), "rs2": 0, "ref": {"tipo": "b", "etq": args[1]}}]
        if op == "bgez":
            return [{"op": "bge", "rs1": _parsear_reg(args[0], linea), "rs2": 0, "ref": {"tipo": "b", "etq": args[1]}}]
        if op == "blez":
            return [{"op": "bge", "rs1": 0, "rs2": _parsear_reg(args[0], linea), "ref": {"tipo": "b", "etq": args[1]}}]
        if op == "bgtz":
            return [{"op": "blt", "rs1": 0, "rs2": _parsear_reg(args[0], linea), "ref": {"tipo": "b", "etq": args[1]}}]
        if op == "bgt":
            return [{"op": "blt", "rs1": _parsear_reg(args[1], linea), "rs2": _parsear_reg(args[0], linea),
                     "ref": {"tipo": "b", "etq": args[2]}}]
        if op == "ble":
            return [{"op": "bge", "rs1": _parsear_reg(args[1], linea), "rs2": _parsear_reg(args[0], linea),
                     "ref": {"tipo": "b", "etq": args[2]}}]
        if op == "bgtu":
            return [{"op": "bltu", "rs1": _parsear_reg(args[1], linea), "rs2": _parsear_reg(args[0], linea),
                     "ref": {"tipo": "b", "etq": args[2]}}]
        if op == "bleu":
            return [{"op": "bgeu", "rs1": _parsear_reg(args[1], linea), "rs2": _parsear_reg(args[0], linea),
                     "ref": {"tipo": "b", "etq": args[2]}}]
        if op == "j":
            return [{"op": "jal", "rd": 0, "ref": {"tipo": "j", "etq": args[0]}}]
        if op == "jal":
            if len(args) == 1:
                return [{"op": "jal", "rd": 1, "ref": {"tipo": "j", "etq": args[0]}}]
            return [{"op": "jal", "rd": _parsear_reg(args[0], linea), "ref": {"tipo": "j", "etq": args[1]}}]
        if op == "jalr":
            if len(args) == 1:
                return [I("jalr", 1, _parsear_reg(args[0], linea), 0)]
            if len(args) == 3:
                return [I("jalr", _parsear_reg(args[0], linea), _parsear_reg(args[1], linea), _parsear_num(args[2], linea))]
            off_s, base = _parsear_memop(args[1], linea)
            return [I("jalr", _parsear_reg(args[0], linea), base, _parsear_num(off_s, linea))]
        if op == "jr":
            return [I("jalr", 0, _parsear_reg(args[0], linea), 0)]
        if op == "ret":
            return [I("jalr", 0, 1, 0)]
        if op == "call":
            return [
                {"op": "auipc", "rd": 1, "ref": {"tipo": "hi", "etq": args[0]}},
                I("jalr", 1, 1, 0, {"tipo": "lo", "etq": args[0]}),
            ]
        if op == "la":
            rd = _parsear_reg(args[0], linea)
            return [
                {"op": "auipc", "rd": rd, "ref": {"tipo": "hi", "etq": args[1]}},
                I("addi", rd, rd, 0, {"tipo": "lo", "etq": args[1]}),
            ]
        if op == "li":
            rd = _parsear_reg(args[0], linea)
            v = _a_int32(_parsear_num(args[1], linea))
            if _cabe12(v):
                return [I("addi", rd, 0, v)]
            lo = ((v & 0xFFF) - 0x1000) if (v & 0x800) else (v & 0xFFF)
            hi = ((v - lo) >> 12) & 0xFFFFF
            res = [{"op": "lui", "rd": rd, "imm": hi}]
            if lo:
                res.append(I("addi", rd, rd, lo))
            return res
        if op in ("lui", "auipc"):
            return [{"op": op, "rd": _parsear_reg(args[0], linea), "imm": _parsear_num(args[1], linea) & 0xFFFFF}]
        if op == "mv":
            return [I("addi", _parsear_reg(args[0], linea), _parsear_reg(args[1], linea), 0)]
        if op == "neg":
            return [R("sub", _parsear_reg(args[0], linea), 0, _parsear_reg(args[1], linea))]
        if op == "not":
            return [I("xori", _parsear_reg(args[0], linea), _parsear_reg(args[1], linea), -1)]
        if op == "seqz":
            return [I("sltiu", _parsear_reg(args[0], linea), _parsear_reg(args[1], linea), 1)]
        if op == "snez":
            return [R("sltu", _parsear_reg(args[0], linea), 0, _parsear_reg(args[1], linea))]
        if op == "nop":
            return [I("addi", 0, 0, 0)]
        if op == "ecall":
            return [{"op": "ecall"}]
        raise ErrorEnsamblado(f"l.{linea}: instrucción desconocida '{op}'")

    # Pasada 1: directivas, etiquetas y expansión
    for idx_linea, raw in enumerate(asm.splitlines(), start=1):
        l = _quitar_comentario(raw)
        while True:
            m = re.match(r"^([A-Za-z_.$][\w.$]*):\s*(.*)$", l)
            if not m:
                break
            etq = m.group(1)
            if etq in etiquetas:
                raise ErrorEnsamblado(f"l.{idx_linea}: etiqueta repetida '{etq}'")
            if seg == "data":
                etiquetas[etq] = len(datos)
                etiquetas_datos.add(etq)
            else:
                etiquetas[etq] = pc
            l = m.group(2).strip()
        if not l:
            continue
        if l.startswith("."):
            partes = l.split(None, 1)
            d = partes[0]
            arg = partes[1].strip() if len(partes) > 1 else ""
            if d == ".data":
                seg = "data"
            elif d == ".text":
                seg = "text"
            elif d in (".globl", ".global"):
                pass
            elif d == ".align":
                alinear(1 << _parsear_num(arg, idx_linea))
            elif d == ".word":
                for v in [x.strip() for x in arg.split(",")]:
                    if re.match(r"^[A-Za-z_.$]", v):
                        pos = len(datos)
                        datos.extend(b"\x00\x00\x00\x00")
                        pendientes_datos.append((pos, v, idx_linea))
                    else:
                        w = _parsear_num(v, idx_linea) & 0xFFFFFFFF
                        datos.extend(struct.pack("<I", w))
            elif d == ".half":
                for v in [x.strip() for x in arg.split(",")]:
                    datos.extend(struct.pack("<H", _parsear_num(v, idx_linea) & 0xFFFF))
            elif d == ".byte":
                for v in [x.strip() for x in arg.split(",")]:
                    datos.append(_parsear_num(v, idx_linea) & 0xFF)
            elif d == ".space":
                datos.extend(b"\x00" * _parsear_num(arg, idx_linea))
            elif d in (".asciz", ".string"):
                datos.extend(_bytes_asciz(arg, idx_linea))
                datos.append(0)
            else:
                raise ErrorEnsamblado(f"l.{idx_linea}: directiva desconocida '{d}'")
            continue

        if seg != "text":
            raise ErrorEnsamblado(f"l.{idx_linea}: instrucción fuera de .text")
        partes = l.split(None, 1)
        op = partes[0]
        args = [a.strip() for a in partes[1].split(",")] if len(partes) > 1 else []
        exp = expandir(op, args, idx_linea)
        for k, it in enumerate(exp):
            it["pc"] = pc
            it["linea"] = idx_linea
            it["fuente"] = l
            if it.get("ref") and it["ref"]["tipo"] == "lo":
                it["ref"]["base"] = exp[k - 1]["pc"]
            items.append(it)
            pc += 4

    # Calcular base de .data según arquitectura
    text_bytes = len(items) * 4
    if isa == "multiciclo":            # una sola memoria: datos después del código
        data_base = text_bytes
    elif es_mc:                        # monociclo y segmentado: memorias separadas, datos desde 0
        data_base = 0x00000000
    else:
        data_base = 0x10010000

    for etq in etiquetas_datos:
        etiquetas[etq] += data_base

    # Pasada 2: resolver etiquetas y codificar a 32 bits
    codificadas: list[InstruccionCodificada] = []
    for it in items:
        destino = ""
        if "ref" in it:
            etq = it["ref"]["etq"]
            if etq not in etiquetas:
                raise ErrorEnsamblado(f"l.{it['linea']}: etiqueta indefinida '{etq}'")
            dest = etiquetas[etq]
            destino = etq
            tipo_ref = it["ref"]["tipo"]
            if tipo_ref in ("b", "j"):
                off = dest - it["pc"]
                lim = 4096 if tipo_ref == "b" else (1 << 20)
                if off < -lim or off >= lim:
                    raise ErrorEnsamblado(f"l.{it['linea']}: salto a '{etq}' fuera de rango ({off})")
                it["imm"] = off
            elif tipo_ref == "abs":
                if not _cabe12(dest):
                    raise ErrorEnsamblado(
                        f"l.{it['linea']}: dirección de '{etq}' ({dest}) excede los 12 bits con signo (-2048..2047)"
                    )
                it["imm"] = dest
            elif tipo_ref in ("a11", "b11"):   # addi rd, x0, %a11(etq); slli rd, rd, 11; ori rd, rd, %b11(etq)
                it["imm"] = (dest >> 11) if tipo_ref == "a11" else (dest & 0x7FF)
            else:
                base = it["ref"]["base"] if tipo_ref == "lo" else it["pc"]
                off = dest - base
                lo = ((off & 0xFFF) - 0x1000) if (off & 0x800) else (off & 0xFFF)
                it["imm"] = lo if tipo_ref == "lo" else (((off - lo) >> 12) & 0xFFFFF)

        cod = _codificar(it, destino)
        codificadas.append(cod)

    for pos, etq, linea in pendientes_datos:
        if etq not in etiquetas:
            raise ErrorEnsamblado(f"l.{linea}: etiqueta indefinida '{etq}'")
        datos[pos:pos + 4] = struct.pack("<I", etiquetas[etq] & 0xFFFFFFFF)

    riesgos = analizar_riesgos_pipeline(codificadas)
    return ProgramaEnsamblado(
        isa=isa,
        text_base=text_base,
        data_base=data_base,
        instrucciones=codificadas,
        datos=datos,
        etiquetas=etiquetas,
        riesgos=riesgos,
    )


def _codificar(it: dict, destino: str) -> InstruccionCodificada:
    op = it["op"]
    linea = it["linea"]

    def rango(v: int, a: int, b: int):
        if v < a or v > b:
            raise ErrorEnsamblado(f"l.{linea}: inmediato {v} fuera de rango para '{op}' ({a}..{b})")

    rd = it.get("rd", 0)
    rs1 = it.get("rs1", 0)
    rs2 = it.get("rs2", 0)
    imm = it.get("imm", 0)

    if op in OP_R:
        f7, f3 = OP_R[op]
        fmt = "R"
        w = (f7 << 25) | (rs2 << 20) | (rs1 << 15) | (f3 << 12) | (rd << 7) | OPCODE["R"]
        texto = f"{op} {ABI[rd]}, {ABI[rs1]}, {ABI[rs2]}"
    elif op in OP_SH:
        f7, f3 = OP_SH[op]
        fmt = "I"
        rango(imm, 0, 31)
        w = (f7 << 25) | (imm << 20) | (rs1 << 15) | (f3 << 12) | (rd << 7) | OPCODE["I"]
        texto = f"{op} {ABI[rd]}, {ABI[rs1]}, {imm}"
    elif op in OP_I or op in OP_L or op == "jalr":
        fmt = "I"
        rango(imm, -2048, 2047)
        if op in OP_I:
            f3, opc = OP_I[op], OPCODE["I"]
            texto = f"{op} {ABI[rd]}, {ABI[rs1]}, {imm}"
        elif op in OP_L:
            f3, opc = OP_L[op], OPCODE["L"]
            texto = f"{op} {ABI[rd]}, {imm}({ABI[rs1]})"
        else:
            f3, opc = 0, OPCODE["JALR"]
            texto = f"{op} {ABI[rd]}, {imm}({ABI[rs1]})"
        w = ((imm & 0xFFF) << 20) | (rs1 << 15) | (f3 << 12) | (rd << 7) | opc
    elif op in OP_S:
        fmt = "S"
        rango(imm, -2048, 2047)
        im = imm & 0xFFF
        f3 = OP_S[op]
        w = ((im >> 5) << 25) | (rs2 << 20) | (rs1 << 15) | (f3 << 12) | ((im & 31) << 7) | OPCODE["S"]
        texto = f"{op} {ABI[rs2]}, {imm}({ABI[rs1]})"
    elif op in OP_B:
        fmt = "B"
        im = imm & 0x1FFF
        f3 = OP_B[op]
        w = (
            (((im >> 12) & 1) << 31)
            | (((im >> 5) & 0x3F) << 25)
            | (rs2 << 20)
            | (rs1 << 15)
            | (f3 << 12)
            | (((im >> 1) & 0xF) << 8)
            | (((im >> 11) & 1) << 7)
            | OPCODE["B"]
        )
        texto = f"{op} {ABI[rs1]}, {ABI[rs2]}, {imm}"
    elif op == "jal":
        fmt = "J"
        im = imm & 0x1FFFFF
        w = (
            (((im >> 20) & 1) << 31)
            | (((im >> 1) & 0x3FF) << 21)
            | (((im >> 11) & 1) << 20)
            | (((im >> 12) & 0xFF) << 12)
            | (rd << 7)
            | OPCODE["JAL"]
        )
        texto = f"jal {ABI[rd]}, {imm}"
    elif op in ("lui", "auipc"):
        fmt = "U"
        opc = OPCODE["LUI"] if op == "lui" else OPCODE["AUIPC"]
        w = ((imm & 0xFFFFF) << 12) | (rd << 7) | opc
        texto = f"{op} {ABI[rd]}, 0x{imm & 0xFFFFF:x}"
    elif op == "ecall":
        fmt = "I"
        w = OPCODE["SYS"]
        texto = "ecall"
    else:
        raise ErrorEnsamblado(f"l.{linea}: no se puede codificar '{op}'")

    return InstruccionCodificada(
        pc=it["pc"],
        word=w & 0xFFFFFFFF,
        op=op,
        fmt=fmt,
        rd=rd,
        rs1=rs1,
        rs2=rs2,
        imm=imm,
        texto=texto,
        fuente=it["fuente"],
        linea=linea,
        destino=destino,
    )


# ==========================================================================
# Análisis de riesgos para segmentación (pipeline de 5 etapas)
# ==========================================================================

def _reg_escrito(ins: InstruccionCodificada) -> int:
    if ins.fmt in ("R", "I", "U", "J") and ins.op != "ecall":
        return ins.rd
    return 0


def _regs_leidos(ins: InstruccionCodificada) -> tuple[int, ...]:
    if ins.fmt in ("R", "S", "B"):
        return tuple(r for r in (ins.rs1, ins.rs2) if r != 0)
    if ins.fmt == "I" and ins.op != "ecall":
        return (ins.rs1,) if ins.rs1 != 0 else ()
    return ()


def analizar_riesgos_pipeline(instrucciones: list[InstruccionCodificada]) -> dict:
    """Detecta riesgos Load-Use, RAW (forwarding EX/MEM y MEM/WB) y de control."""
    load_use = 0
    raw_ex = 0
    raw_mem = 0
    control = 0
    detalles: list[dict] = []

    for i, ins in enumerate(instrucciones):
        if ins.fmt in ("B", "J") or ins.op == "jalr":
            control += 1
            detalles.append({"pc": ins.pc, "tipo": "control", "texto": ins.texto})
        rd = _reg_escrito(ins)
        if rd == 0:
            continue
        if i + 1 < len(instrucciones):
            sig = instrucciones[i + 1]
            if rd in _regs_leidos(sig):
                if ins.op in OP_L:
                    load_use += 1
                    detalles.append({"pc": sig.pc, "tipo": "load-use", "reg": ABI[rd], "texto": f"{ins.texto} -> {sig.texto}"})
                else:
                    raw_ex += 1
                    detalles.append({"pc": sig.pc, "tipo": "raw-ex", "reg": ABI[rd], "texto": f"{ins.texto} -> {sig.texto}"})
        if i + 2 < len(instrucciones):
            sig2 = instrucciones[i + 2]
            if rd in _regs_leidos(sig2):
                raw_mem += 1

    return {
        "total_instrucciones": len(instrucciones),
        "load_use": load_use,
        "raw_ex": raw_ex,
        "raw_mem": raw_mem,
        "control": control,
        "detalles": detalles,
    }


# ==========================================================================
# Exportación a formatos legibles por el procesador
# ==========================================================================

def _palabras_segmento(prog: ProgramaEnsamblado, segmento: str) -> list[int]:
    if segmento == "text":
        return prog.palabras_text()
    if segmento == "data":
        return prog.palabras_data()
    if segmento == "unificado":
        return prog.palabras_unificadas()
    raise ValueError(f"Segmento inválido: {segmento}")


def a_hex_lineas(prog: ProgramaEnsamblado, segmento: str = "text") -> str:
    palabras = _palabras_segmento(prog, segmento)
    return "".join(f"{w:08x}\n" for w in palabras)


def a_bin_texto(prog: ProgramaEnsamblado, segmento: str = "text") -> str:
    palabras = _palabras_segmento(prog, segmento)
    return "".join(f"{w:032b}\n" for w in palabras)


def a_binario_crudo(prog: ProgramaEnsamblado, segmento: str = "text") -> bytes:
    palabras = _palabras_segmento(prog, segmento)
    return b"".join(struct.pack("<I", w) for w in palabras)


def a_coe(prog: ProgramaEnsamblado, segmento: str = "text") -> str:
    palabras = _palabras_segmento(prog, segmento)
    cuerpo = ",\n".join(f"{w:08x}" for w in palabras) if palabras else "00000000"
    return (
        "memory_initialization_radix=16;\n"
        "memory_initialization_vector=\n"
        f"{cuerpo};\n"
    )


def a_mif(prog: ProgramaEnsamblado, segmento: str = "text") -> str:
    palabras = _palabras_segmento(prog, segmento)
    depth = max(len(palabras), 1)
    lineas = [
        "WIDTH=32;",
        f"DEPTH={depth};",
        "ADDRESS_RADIX=HEX;",
        "DATA_RADIX=HEX;",
        "CONTENT BEGIN",
    ]
    if palabras:
        for i, w in enumerate(palabras):
            lineas.append(f"    {i:04X} : {w:08X};")
    else:
        lineas.append("    0000 : 00000000;")
    lineas.append("END;")
    return "\n".join(lineas) + "\n"


def a_logisim(prog: ProgramaEnsamblado, segmento: str = "text") -> str:
    palabras = _palabras_segmento(prog, segmento)
    cuerpo = " ".join(f"{w:08x}" for w in palabras)
    return f"v2.0 raw\n{cuerpo}\n" if cuerpo else "v2.0 raw\n00000000\n"


def exportar_programa(
    prog: ProgramaEnsamblado,
    ruta_base: str,
    formato: str = "hex",
    incluir_data: bool = True,
) -> list[str]:
    """Exporta el programa ensamblado al formato o formatos solicitados."""
    if formato not in FORMATOS_EXPORTACION:
        raise ValueError(f"Formato no soportado: {formato}")

    formatos = ["hex", "mem", "bin", "txt", "coe", "mif", "logisim"] if formato == "todos" else [formato]
    generados: list[str] = []

    directorio = os.path.dirname(ruta_base)
    if directorio:
        os.makedirs(directorio, exist_ok=True)

    tiene_data = incluir_data and len(prog.datos) > 0

    for fmt in formatos:
        ext_map = {
            "hex": ".hex",
            "mem": ".mem",
            "bin": ".bin",
            "txt": "_bin.txt",
            "coe": ".coe",
            "mif": ".mif",
            "logisim": ".raw",
        }
        ext = ext_map[fmt]

        def escribir(sufijo: str, segmento: str):
            ruta = f"{ruta_base}{sufijo}{ext}"
            if fmt == "bin":
                with open(ruta, "wb") as f:
                    f.write(a_binario_crudo(prog, segmento))
            else:
                contenido = {
                    "hex": a_hex_lineas,
                    "mem": a_hex_lineas,
                    "txt": a_bin_texto,
                    "coe": a_coe,
                    "mif": a_mif,
                    "logisim": a_logisim,
                }[fmt](prog, segmento)
                with open(ruta, "w", encoding="utf-8", newline="\n") as f:
                    f.write(contenido)
            generados.append(ruta)

        escribir("", "text")
        if tiene_data:
            escribir("_data", "data")
        if prog.isa == "multiciclo" and tiene_data:
            escribir("_unificado", "unificado")

    return generados


def main():
    p = argparse.ArgumentParser(
        description="Ensambla y exporta código máquina RISC-V (32 bits) para procesador físico o simulación."
    )
    p.add_argument("archivo", help="Archivo fuente en ensamblador (.s) o C (.c)")
    p.add_argument("-o", "--salida", help="Prefijo/ruta base de salida (sin extensión)")
    p.add_argument("--isa", choices=MODOS_CURSO + ("rv32im", "rv32i"), default="monociclo",
                   help="segmentado y segmentado_nop solo para .s generados por la versión web "
                        "(el compilador de Python no planifica ni inserta NOPs)")
    p.add_argument("-f", "--formato", choices=FORMATOS_EXPORTACION, default="hex",
                   help="Formato binario de exportación (por defecto: hex para $readmemh)")
    p.add_argument("--sin-data", action="store_true", help="Exportar únicamente el segmento .text")
    p.add_argument("--riesgos", action="store_true", help="Mostrar análisis de riesgos de segmentación")
    a = p.parse_args()

    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except AttributeError:
        pass

    with open(a.archivo, encoding="utf-8") as f:
        contenido = f.read()

    if a.archivo.lower().endswith(".c"):
        if a.isa in ("segmentado", "segmentado_nop"):
            print("✘ Para el segmentado compila el programa en la versión web (planifica e inserta NOPs) "
                  "y exporta aquí el .s que genera")
            sys.exit(1)
        from compilador import compilar
        asm = compilar(contenido, isa=a.isa)
        if asm is None:
            sys.exit(1)
    else:
        asm = contenido

    try:
        prog = ensamblar(asm, a.isa)
    except ErrorEnsamblado as e:
        print(f"✘ Error de ensamblado: {e}")
        sys.exit(1)

    base = a.salida or os.path.splitext(a.archivo)[0]
    archivos = exportar_programa(prog, base, a.formato, incluir_data=not a.sin_data)

    print(
        f"✔ Ensamblado {a.isa.upper()}: {len(prog.instrucciones)} instrucciones "
        f"({len(prog.instrucciones) * 4} bytes .text, {len(prog.datos)} bytes .data)"
    )
    if a.riesgos or a.isa == "multiciclo":
        r = prog.riesgos
        print(
            f"  Segmentación 5 etapas → Load-Use: {r['load_use']} | "
            f"RAW (EX→EX): {r['raw_ex']} | RAW (MEM→EX): {r['raw_mem']} | Control (beq): {r['control']}"
        )
    for ruta in archivos:
        print(f"  → {ruta}")


if __name__ == "__main__":
    main()

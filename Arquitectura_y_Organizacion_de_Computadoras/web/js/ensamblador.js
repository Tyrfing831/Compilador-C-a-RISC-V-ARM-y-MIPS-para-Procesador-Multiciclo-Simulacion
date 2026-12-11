"use strict";
/* =====================================================================
   FASE 5: ENSAMBLADOR (pseudoinstrucciones -> código máquina RV32IMFD)
   Dos pasadas: la primera expande pseudoinstrucciones y asigna direcciones,
   la segunda resuelve etiquetas y codifica cada instrucción en 32 bits.
   ===================================================================== */
const DATA_BASE = 0x10010000, TEXT_BASE = 0x00400000, SP_INIT = 0x7FFFEFFC, GP_INIT = 0x10008000, HEAP_BASE = 0x10040000;
const ABI = ["zero","ra","sp","gp","tp","t0","t1","t2","s0","s1","a0","a1","a2","a3","a4","a5","a6","a7",
  "s2","s3","s4","s5","s6","s7","s8","s9","s10","s11","t3","t4","t5","t6"];
const FABI = ["ft0","ft1","ft2","ft3","ft4","ft5","ft6","ft7","fs0","fs1","fa0","fa1","fa2","fa3","fa4","fa5","fa6","fa7",
  "fs2","fs3","fs4","fs5","fs6","fs7","fs8","fs9","fs10","fs11","ft8","ft9","ft10","ft11"];
const REG = {}; ABI.forEach((n, i) => { REG[n] = i; REG["x" + i] = i; }); REG.fp = 8;
const FREG = {}; FABI.forEach((n, i) => { FREG[n] = i; FREG["f" + i] = i; });
const OP_R = { add: [0, 0], sub: [0x20, 0], sll: [0, 1], slt: [0, 2], sltu: [0, 3], xor: [0, 4], srl: [0, 5], sra: [0x20, 5],
  or: [0, 6], and: [0, 7], mul: [1, 0], mulh: [1, 1], mulhsu: [1, 2], mulhu: [1, 3], div: [1, 4], divu: [1, 5], rem: [1, 6], remu: [1, 7] };
const OP_I = { addi: 0, slti: 2, sltiu: 3, xori: 4, ori: 6, andi: 7 };
const OP_SH = { slli: [0, 1], srli: [0, 5], srai: [0x20, 5] };
const OP_L = { lb: 0, lh: 1, lw: 2, lbu: 4, lhu: 5 };
const OP_S = { sb: 0, sh: 1, sw: 2 };
const OP_B = { beq: 0, bne: 1, blt: 4, bge: 5, bltu: 6, bgeu: 7 };
const OP_FL = { flw: 2, fld: 3 }, OP_FS = { fsw: 2, fsd: 3 };
const OPCODE = { R: 0b0110011, I: 0b0010011, L: 0b0000011, S: 0b0100011, B: 0b1100011, JAL: 0b1101111, JALR: 0b1100111,
  LUI: 0b0110111, AUIPC: 0b0010111, SYS: 0b1110011, FL: 0b0000111, FS: 0b0100111, FP: 0b1010011 };
const EXT_M = new Set(["mul", "mulh", "mulhsu", "mulhu", "div", "divu", "rem", "remu"]);
const RM = { rne: 0, rtz: 1, rdn: 2, rup: 3, rmm: 4, dyn: 7 };
/* Instrucciones de punto flotante (formato R, opcode 1010011):
   nombre base → [funct5, funct3 fijo o null (= modo de redondeo), rs2 fijo o null, clase de rd, rs1, rs2] */
const OP_F = {
  fadd: [0b00000, null, null, "f", "f", "f"], fsub: [0b00001, null, null, "f", "f", "f"],
  fmul: [0b00010, null, null, "f", "f", "f"], fdiv: [0b00011, null, null, "f", "f", "f"],
  fsqrt: [0b01011, null, 0, "f", "f", null],
  fsgnj: [0b00100, 0, null, "f", "f", "f"], fsgnjn: [0b00100, 1, null, "f", "f", "f"], fsgnjx: [0b00100, 2, null, "f", "f", "f"],
  fmin: [0b00101, 0, null, "f", "f", "f"], fmax: [0b00101, 1, null, "f", "f", "f"],
  feq: [0b10100, 2, null, "x", "f", "f"], flt: [0b10100, 1, null, "x", "f", "f"], fle: [0b10100, 0, null, "x", "f", "f"],
};
const fmtF = s => s === "d" ? 1 : 0;

function quitarComentario(l) {
  let out = "", enc = false;
  for (let i = 0; i < l.length; i++) {
    const c = l[i];
    if (enc && c === "\\") { out += c + (l[i + 1] || ""); i++; continue; }
    if (c === '"') enc = !enc;
    if (c === "#" && !enc) break;
    out += c;
  }
  return out.trim();
}
function bytesAsciz(s) {
  s = s.trim();
  if (s[0] !== '"' || s[s.length - 1] !== '"') throw new Error("cadena mal formada");
  s = s.slice(1, -1);
  const esc = { n: 10, t: 9, '"': 34, "\\": 92, "0": 0, r: 13 }, r = [];
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "\\") { r.push(esc[s[i + 1]]); i++; } else r.push(...bytesCadena(s[i]));
  }
  return r;
}
const bin = (v, n) => (v >>> 0).toString(2).padStart(32, "0").slice(32 - n);
const hex8 = v => (v >>> 0).toString(16).padStart(8, "0");

/* opciones.ecall: solo las pruebas automáticas dejan pasar 'ecall' en el procesador del curso */
function ensamblar(asm, isa, opciones = {}) {
  const esCurso = esModoCurso(isa);
  const textBase = esCurso ? 0x00000000 : TEXT_BASE;
  const lineas = asm.split("\n");
  const etiquetas = new Map(), etiquetasDatos = new Set(), datos = [], items = [];
  const etiquetasPorPc = new Map(), pendientesDatos = [];   // .word etiqueta (se resuelve al final)
  let seg = "text", pc = textBase;
  const err = (m, i) => { throw new ErrorCompilacion("ensamblado", m, i + 1); };
  const reg = (s, i) => { const r = REG[s]; if (r === undefined) err(`registro inválido '${s}'`, i); return r; };
  const freg = (s, i) => { const r = FREG[s]; if (r === undefined) err(`registro flotante inválido '${s}'`, i); return r; };
  const num = (s, i) => { const v = Number(s); if (!Number.isInteger(v)) err(`número inválido '${s}'`, i); return v; };
  const esEnteroTxt = s => /^-?(?:0x[\da-fA-F]+|\d+)$/.test(s);
  const memop = (s, i) => {
    const m = /^([^\s()]+)\((\w+)\)$/.exec(s);
    if (!m) err(`operando de memoria inválido '${s}'`, i);
    return esEnteroTxt(m[1]) ? [num(m[1], i), reg(m[2], i), null] : [0, reg(m[2], i), m[1]];
  };
  const alinear = a => { while (datos.length % a) datos.push(0); };
  const bytesDe = (n, f) => { const b = new DataView(new ArrayBuffer(n)); f(b); return [...new Uint8Array(b.buffer)]; };

  lineas.forEach((raw, i) => {
    let l = quitarComentario(raw);
    let m;
    while ((m = /^([A-Za-z_.$][\w.$]*):\s*(.*)$/.exec(l))) {
      if (etiquetas.has(m[1])) err(`etiqueta repetida '${m[1]}'`, i);
      const dir = seg === "data" ? datos.length : pc;
      etiquetas.set(m[1], dir);
      if (seg === "data") etiquetasDatos.add(m[1]);
      if (seg === "text") { if (!etiquetasPorPc.has(dir)) etiquetasPorPc.set(dir, []); etiquetasPorPc.get(dir).push(m[1]); }
      l = m[2];
    }
    if (!l) return;
    if (l.startsWith(".")) {
      const sp = l.search(/\s/); const d = sp < 0 ? l : l.slice(0, sp); const arg = sp < 0 ? "" : l.slice(sp).trim();
      const lista = () => arg.split(",").map(v => v.trim());
      if (d === ".data") seg = "data";
      else if (d === ".text") seg = "text";
      else if (d === ".globl" || d === ".global") {}
      else if (d === ".align") alinear(1 << num(arg, i));
      else if (d === ".word") lista().forEach(v => {
        if (/^[A-Za-z_.$]/.test(v)) { datos.push(0, 0, 0, 0); pendientesDatos.push({ pos: datos.length - 4, etq: v, linea: i }); return; }
        const w = num(v, i) >>> 0; datos.push(w & 255, (w >>> 8) & 255, (w >>> 16) & 255, w >>> 24);
      });
      else if (d === ".half") lista().forEach(v => { const w = num(v, i) & 0xFFFF; datos.push(w & 255, w >>> 8); });
      else if (d === ".byte") lista().forEach(v => datos.push(num(v, i) & 255));
      else if (d === ".float") lista().forEach(v => datos.push(...bytesDe(4, b => b.setFloat32(0, Number(v), true))));
      else if (d === ".double") lista().forEach(v => datos.push(...bytesDe(8, b => b.setFloat64(0, Number(v), true))));
      else if (d === ".space") for (let k = 0; k < num(arg, i); k++) datos.push(0);
      else if (d === ".asciz" || d === ".string") datos.push(...bytesAsciz(arg), 0);
      else err(`directiva desconocida '${d}'`, i);
      return;
    }
    if (seg !== "text") err("instrucción fuera de .text", i);
    const sp = l.search(/\s/); const op = sp < 0 ? l : l.slice(0, sp);
    const a = sp < 0 ? [] : l.slice(sp).split(",").map(s => s.trim());
    const exp = expandir(op, a, i);
    if (esCurso) for (const it of exp)
      if (!INSTRUCCIONES_CURSO.has(it.op) && !(it.op === "ecall" && opciones.ecall))
        err(`'${it.op}' no existe en el procesador del curso (${NOMBRE_MODO[isa]}); solo hay tipo R: add sub and or xor slt sltu sll srl sra · tipo I: addi andi ori xori slti sltiu slli srli srai · cargas: lb lh lw lbu lhu · almacenamientos: sb sh sw · saltos: beq bne blt bge bltu bgeu`, i);
    exp.forEach((it, k) => {
      it.pc = pc; it.linea = i; it.fuente = l; it.primera = k === 0; it.nExp = exp.length;
      if (it.ref && it.ref.tipo === "lo") it.ref.base = exp[k - 1].pc;
      items.push(it); pc += 4;
    });
  });

  function expandir(op, a, i) {
    const R = (o, rd, rs1, rs2) => ({ op: o, rd, rs1, rs2 });
    const I = (o, rd, rs1, imm) => ({ op: o, rd, rs1, imm });
    if (EXT_M.has(op) && isa === "rv32i") err(`'${op}' pertenece a la extensión M y la ISA es RV32I`, i);
    if (/^f/.test(op) && op !== "fence" && isa !== "rv32imfd") err(`'${op}' pertenece a las extensiones F/D y la ISA es ${isa.toUpperCase()}`, i);
    if (op in OP_R) return [R(op, reg(a[0], i), reg(a[1], i), reg(a[2], i))];
    if (op in OP_I) {
      if (esEnteroTxt(a[2])) return [I(op, reg(a[0], i), reg(a[1], i), num(a[2], i))];
      const parte = /^%(a11|b11)\((.+)\)$/.exec(a[2]);     // partes de una dirección de más de 12 bits
      return [{ op, rd: reg(a[0], i), rs1: reg(a[1], i), imm: 0, ref: parte ? { tipo: parte[1], etq: parte[2] } : { tipo: "abs", etq: a[2] } }];
    }
    if (op in OP_SH) return [I(op, reg(a[0], i), reg(a[1], i), num(a[2], i))];
    if (op in OP_L) {
      const [o, b, etq] = memop(a[1], i);
      const it = I(op, reg(a[0], i), b, o);
      if (etq) it.ref = { tipo: "abs", etq };
      return [it];
    }
    if (op in OP_S) {
      const [o, b, etq] = memop(a[1], i);
      const it = { op, rs2: reg(a[0], i), rs1: b, imm: o };
      if (etq) it.ref = { tipo: "abs", etq };
      return [it];
    }
    if (op in OP_FL) { const [o, b] = memop(a[1], i); return [{ op, rd: freg(a[0], i), rs1: b, imm: o }]; }
    if (op in OP_FS) { const [o, b] = memop(a[1], i); return [{ op, rs2: freg(a[0], i), rs1: b, imm: o }]; }
    if (op in OP_B) return [{ op, rs1: reg(a[0], i), rs2: reg(a[1], i), ref: { tipo: "b", etq: a[2] } }];
    // punto flotante: fadd.d, fcvt.w.s, fmv.d ...
    let m = /^(f\w+?)\.(s|d)$/.exec(op);
    if (m && OP_F[m[1]]) {
      const [, , fixRs2, crd, crs1, crs2] = OP_F[m[1]];
      const it = { op, fop: m[1], fmt: m[2], rd: crd === "f" ? freg(a[0], i) : reg(a[0], i), rs1: freg(a[1], i), rs2: crs2 ? freg(a[2], i) : fixRs2 };
      if (OP_F[m[1]][1] === null) it.rm = a[crs2 ? 3 : 2] ? RM[a[crs2 ? 3 : 2]] : RM.dyn;
      return [it];
    }
    if (m && ["fmv", "fneg", "fabs"].includes(m[1])) {
      const f = { fmv: "fsgnj", fneg: "fsgnjn", fabs: "fsgnjx" }[m[1]];
      const rd = freg(a[0], i), rs = freg(a[1], i);
      return [{ op: `${f}.${m[2]}`, fop: f, fmt: m[2], rd, rs1: rs, rs2: rs }];
    }
    m = /^fcvt\.(w|wu|s|d)\.(w|wu|s|d)$/.exec(op);
    if (m) {
      const [, dst, src] = m;
      const rm = a[2] ? RM[a[2]] : RM.dyn;
      if (rm === undefined) err(`modo de redondeo inválido '${a[2]}'`, i);
      if ((dst === "s" || dst === "d") && (src === "s" || src === "d"))
        return [{ op, fcvt: "ff", fmt: dst, rd: freg(a[0], i), rs1: freg(a[1], i), rs2: fmtF(src), rm }];
      if (dst === "w" || dst === "wu") return [{ op, fcvt: "fi", fmt: src, rd: reg(a[0], i), rs1: freg(a[1], i), rs2: dst === "wu" ? 1 : 0, rm }];
      return [{ op, fcvt: "if", fmt: dst, rd: freg(a[0], i), rs1: reg(a[1], i), rs2: src === "wu" ? 1 : 0, rm }];
    }
    if (op === "fmv.x.w") return [{ op, fmvx: true, rd: reg(a[0], i), rs1: freg(a[1], i) }];
    if (op === "fmv.w.x") return [{ op, fmvw: true, rd: freg(a[0], i), rs1: reg(a[1], i) }];
    switch (op) {
      case "beqz": return [{ op: "beq", rs1: reg(a[0], i), rs2: 0, ref: { tipo: "b", etq: a[1] } }];
      case "bnez": return [{ op: "bne", rs1: reg(a[0], i), rs2: 0, ref: { tipo: "b", etq: a[1] } }];
      case "bltz": return [{ op: "blt", rs1: reg(a[0], i), rs2: 0, ref: { tipo: "b", etq: a[1] } }];
      case "bgez": return [{ op: "bge", rs1: reg(a[0], i), rs2: 0, ref: { tipo: "b", etq: a[1] } }];
      case "blez": return [{ op: "bge", rs1: 0, rs2: reg(a[0], i), ref: { tipo: "b", etq: a[1] } }];
      case "bgtz": return [{ op: "blt", rs1: 0, rs2: reg(a[0], i), ref: { tipo: "b", etq: a[1] } }];
      case "bgt": return [{ op: "blt", rs1: reg(a[1], i), rs2: reg(a[0], i), ref: { tipo: "b", etq: a[2] } }];
      case "ble": return [{ op: "bge", rs1: reg(a[1], i), rs2: reg(a[0], i), ref: { tipo: "b", etq: a[2] } }];
      case "bgtu": return [{ op: "bltu", rs1: reg(a[1], i), rs2: reg(a[0], i), ref: { tipo: "b", etq: a[2] } }];
      case "bleu": return [{ op: "bgeu", rs1: reg(a[1], i), rs2: reg(a[0], i), ref: { tipo: "b", etq: a[2] } }];
      case "j": return [{ op: "jal", rd: 0, ref: { tipo: "j", etq: a[0] } }];
      case "jal": return a.length === 1 ? [{ op: "jal", rd: 1, ref: { tipo: "j", etq: a[0] } }] : [{ op: "jal", rd: reg(a[0], i), ref: { tipo: "j", etq: a[1] } }];
      case "jalr":
        if (a.length === 1) return [I("jalr", 1, reg(a[0], i), 0)];
        if (a.length === 3) return [I("jalr", reg(a[0], i), reg(a[1], i), num(a[2], i))];
        { const [o, b] = memop(a[1], i); return [I("jalr", reg(a[0], i), b, o)]; }
      case "jr": return [I("jalr", 0, reg(a[0], i), 0)];
      case "ret": return [I("jalr", 0, 1, 0)];
      case "call": return [{ op: "auipc", rd: 1, ref: { tipo: "hi", etq: a[0] } }, { op: "jalr", rd: 1, rs1: 1, ref: { tipo: "lo", etq: a[0] } }];
      case "la": { const rd = reg(a[0], i); return [{ op: "auipc", rd, ref: { tipo: "hi", etq: a[1] } }, { op: "addi", rd, rs1: rd, ref: { tipo: "lo", etq: a[1] } }]; }
      case "li": {
        const rd = reg(a[0], i), v = num(a[1], i) | 0;
        if (cabe12(v)) return [I("addi", rd, 0, v)];
        const lo = (v << 20) >> 20, hi = ((v - lo) >>> 12) & 0xFFFFF;
        return lo ? [{ op: "lui", rd, imm: hi }, I("addi", rd, rd, lo)] : [{ op: "lui", rd, imm: hi }];
      }
      case "lui": case "auipc": return [{ op, rd: reg(a[0], i), imm: num(a[1], i) & 0xFFFFF }];
      case "mv": return [I("addi", reg(a[0], i), reg(a[1], i), 0)];
      case "neg": return [R("sub", reg(a[0], i), 0, reg(a[1], i))];
      case "not": return [I("xori", reg(a[0], i), reg(a[1], i), -1)];
      case "seqz": return [I("sltiu", reg(a[0], i), reg(a[1], i), 1)];
      case "snez": return [R("sltu", reg(a[0], i), 0, reg(a[1], i))];
      case "nop": return [I("addi", 0, 0, 0)];
      case "ecall": return [{ op: "ecall" }];
    }
    err(`instrucción desconocida '${op}'`, i);
  }

  // monociclo y segmentado: memorias separadas (Harvard), datos desde 0;
  // multiciclo: una sola memoria, los datos van después del código
  const dataBase = organizacion(isa) === "multiciclo" ? items.length * 4 : esCurso ? 0x00000000 : DATA_BASE;
  for (const k of etiquetasDatos) etiquetas.set(k, etiquetas.get(k) + dataBase);

  // Segunda pasada: resolver etiquetas y codificar
  for (const it of items) {
    if (it.ref) {
      if (!etiquetas.has(it.ref.etq)) err(`etiqueta indefinida '${it.ref.etq}'`, it.linea);
      const dest = etiquetas.get(it.ref.etq);
      it.destino = it.ref.etq;
      if (it.ref.tipo === "b" || it.ref.tipo === "j") {
        const off = dest - it.pc;
        const lim = it.ref.tipo === "b" ? 4096 : 1 << 20;
        if (off < -lim || off >= lim) err(`salto a '${it.ref.etq}' fuera de rango`, it.linea);
        it.imm = off;
      } else if (it.ref.tipo === "abs") {
        if (!cabe12(dest)) {
          const e = new ErrorCompilacion("ensamblado", `dirección de '${it.ref.etq}' (${dest}) fuera de 12 bits`, it.linea + 1);
          e.etiquetaLejana = it.ref.etq;     // el procesador del curso reintenta con addi + slli + ori
          throw e;
        }
        it.imm = dest;
      } else if (it.ref.tipo === "a11" || it.ref.tipo === "b11") {
        if (it.ref.tipo === "a11" && !cabe12(dest >> 11)) err(`dirección de '${it.ref.etq}' demasiado grande`, it.linea);
        it.imm = it.ref.tipo === "a11" ? dest >> 11 : dest & 0x7FF;
      } else {
        const off = dest - (it.ref.tipo === "lo" ? it.ref.base : it.pc);
        const lo = (off << 20) >> 20;
        it.imm = it.ref.tipo === "lo" ? lo : (((off - lo) >>> 12) & 0xFFFFF);
      }
    }
    codificar(it, err);
  }
  for (const p of pendientesDatos) {
    if (!etiquetas.has(p.etq)) err(`etiqueta indefinida '${p.etq}'`, p.linea);
    const w = etiquetas.get(p.etq) >>> 0;
    datos[p.pos] = w & 255; datos[p.pos + 1] = (w >>> 8) & 255; datos[p.pos + 2] = (w >>> 16) & 255; datos[p.pos + 3] = w >>> 24;
  }
  return { items, datos, etiquetas, etiquetasPorPc, textBase, dataBase, isa };
}

function codificar(it, err) {
  const { op } = it;
  let w, fmt;
  const rango = (v, a, b) => { if (v < a || v > b) err(`inmediato ${v} fuera de rango para '${op}'`, it.linea); };
  const R = (f7, rs2, rs1, f3, rd, opc) => (f7 << 25) | (rs2 << 20) | (rs1 << 15) | (f3 << 12) | (rd << 7) | opc;
  const rmTxt = it.rm !== undefined && it.rm !== RM.dyn ? `, ${Object.keys(RM).find(k => RM[k] === it.rm)}` : "";
  if (op in OP_R) {
    const [f7, f3] = OP_R[op]; fmt = "R";
    w = R(f7, it.rs2, it.rs1, f3, it.rd, OPCODE.R);
    it.texto = `${op} ${ABI[it.rd]}, ${ABI[it.rs1]}, ${ABI[it.rs2]}`;
  } else if (op in OP_SH) {
    const [f7, f3] = OP_SH[op]; fmt = "I"; rango(it.imm, 0, 31);
    w = (f7 << 25) | (it.imm << 20) | (it.rs1 << 15) | (f3 << 12) | (it.rd << 7) | OPCODE.I;
    it.texto = `${op} ${ABI[it.rd]}, ${ABI[it.rs1]}, ${it.imm}`; it.shift = true;
  } else if (op in OP_I || op in OP_L || op === "jalr" || op in OP_FL) {
    fmt = "I"; rango(it.imm, -2048, 2047);
    const [f3, opc] = op in OP_I ? [OP_I[op], OPCODE.I] : op in OP_L ? [OP_L[op], OPCODE.L] : op in OP_FL ? [OP_FL[op], OPCODE.FL] : [0, OPCODE.JALR];
    w = ((it.imm & 0xFFF) << 20) | (it.rs1 << 15) | (f3 << 12) | (it.rd << 7) | opc;
    const rd = op in OP_FL ? FABI[it.rd] : ABI[it.rd];
    it.texto = op in OP_I ? `${op} ${rd}, ${ABI[it.rs1]}, ${it.imm}` : `${op} ${rd}, ${it.imm}(${ABI[it.rs1]})`;
    if (op in OP_FL) it.frd = true;
  } else if (op in OP_S || op in OP_FS) {
    fmt = "S"; rango(it.imm, -2048, 2047);
    const im = it.imm & 0xFFF;
    const [f3, opc] = op in OP_S ? [OP_S[op], OPCODE.S] : [OP_FS[op], OPCODE.FS];
    w = ((im >> 5) << 25) | (it.rs2 << 20) | (it.rs1 << 15) | (f3 << 12) | ((im & 31) << 7) | opc;
    it.texto = `${op} ${op in OP_FS ? FABI[it.rs2] : ABI[it.rs2]}, ${it.imm}(${ABI[it.rs1]})`;
    if (op in OP_FS) it.frs2 = true;
  } else if (op in OP_B) {
    fmt = "B"; const im = it.imm & 0x1FFF;
    w = (((im >> 12) & 1) << 31) | (((im >> 5) & 0x3F) << 25) | (it.rs2 << 20) | (it.rs1 << 15) | (OP_B[op] << 12) |
        (((im >> 1) & 0xF) << 8) | (((im >> 11) & 1) << 7) | OPCODE.B;
    it.texto = `${op} ${ABI[it.rs1]}, ${ABI[it.rs2]}, ${it.imm}`;
  } else if (op === "jal") {
    fmt = "J"; const im = it.imm & 0x1FFFFF;
    w = (((im >> 20) & 1) << 31) | (((im >> 1) & 0x3FF) << 21) | (((im >> 11) & 1) << 20) | (((im >> 12) & 0xFF) << 12) | (it.rd << 7) | OPCODE.JAL;
    it.texto = `jal ${ABI[it.rd]}, ${it.imm}`;
  } else if (op === "lui" || op === "auipc") {
    fmt = "U";
    w = (it.imm << 12) | (it.rd << 7) | (op === "lui" ? OPCODE.LUI : OPCODE.AUIPC);
    it.texto = `${op} ${ABI[it.rd]}, 0x${it.imm.toString(16)}`;
  } else if (op === "ecall") {
    fmt = "I"; w = OPCODE.SYS; it.texto = "ecall"; it.rd = 0; it.rs1 = 0; it.imm = 0;
  } else if (it.fop) {
    const [f5, f3fijo, , crd] = OP_F[it.fop];
    fmt = "R"; it.fp = true;
    const f3 = f3fijo === null ? it.rm : f3fijo;
    w = R((f5 << 2) | fmtF(it.fmt), it.rs2, it.rs1, f3, it.rd, OPCODE.FP);
    it.frd = crd === "f"; it.frs1 = true; it.frs2 = true;
    it.texto = `${op} ${it.frd ? FABI[it.rd] : ABI[it.rd]}, ${FABI[it.rs1]}` + (it.fop === "fsqrt" ? "" : `, ${FABI[it.rs2]}`) + rmTxt;
  } else if (it.fcvt) {
    fmt = "R"; it.fp = true;
    const f5 = it.fcvt === "ff" ? 0b01000 : it.fcvt === "fi" ? 0b11000 : 0b11010;
    w = R((f5 << 2) | fmtF(it.fmt), it.rs2, it.rs1, it.rm, it.rd, OPCODE.FP);
    it.frd = it.fcvt !== "fi"; it.frs1 = it.fcvt !== "if";
    it.texto = `${op} ${it.frd ? FABI[it.rd] : ABI[it.rd]}, ${it.frs1 ? FABI[it.rs1] : ABI[it.rs1]}${rmTxt}`;
    it.rs2fijo = true;
  } else if (it.fmvx || it.fmvw) {
    fmt = "R"; it.fp = true;
    w = R(it.fmvx ? 0b1110000 : 0b1111000, 0, it.rs1, 0, it.rd, OPCODE.FP);
    it.frd = !!it.fmvw; it.frs1 = !!it.fmvx; it.rs2 = 0; it.rs2fijo = true;
    it.texto = `${op} ${it.frd ? FABI[it.rd] : ABI[it.rd]}, ${it.frs1 ? FABI[it.rs1] : ABI[it.rs1]}`;
  } else err(`no se puede codificar '${op}'`, it.linea);
  it.word = w >>> 0; it.fmt = fmt;
  it.campos = camposDe(it);
}

/* Divide la palabra en campos según el formato (para colorear y decodificar) */
function camposDe(it) {
  const w = it.word, bits = (hi, lo) => bin(w >>> lo, hi - lo + 1);
  const C = (nombre, hi, lo, clase, sig) => ({ nombre, hi, lo, clase, valor: bits(hi, lo), sig });
  const r = (n, f) => f ? `${FABI[n]} (f${n})` : `${ABI[n]} (x${n})`;
  const opc = C("opcode", 6, 0, "fn", "0b" + bits(6, 0));
  switch (it.fmt) {
    case "R":
      if (it.fp) return [C("funct7", 31, 25, "fn", it.op), it.rs2fijo ? C("rs2", 24, 20, "fn", "selector") : C("rs2", 24, 20, "rs2", r(it.rs2, it.frs2)),
        C("rs1", 19, 15, "rs1", r(it.rs1, it.frs1)), C(it.rm !== undefined ? "rm" : "funct3", 14, 12, "fn", it.rm !== undefined ? "redondeo" : it.op),
        C("rd", 11, 7, "rd", r(it.rd, it.frd)), opc];
      return [C("funct7", 31, 25, "fn", it.op), C("rs2", 24, 20, "rs2", r(it.rs2)), C("rs1", 19, 15, "rs1", r(it.rs1)),
        C("funct3", 14, 12, "fn", it.op), C("rd", 11, 7, "rd", r(it.rd)), opc];
    case "I":
      if (it.shift) return [C("funct7", 31, 25, "fn", it.op), C("shamt", 24, 20, "imm", String(it.imm)), C("rs1", 19, 15, "rs1", r(it.rs1)),
        C("funct3", 14, 12, "fn", it.op), C("rd", 11, 7, "rd", r(it.rd)), opc];
      return [C("imm[11:0]", 31, 20, "imm", String(it.imm)), C("rs1", 19, 15, "rs1", r(it.rs1)), C("funct3", 14, 12, "fn", it.op),
        C("rd", 11, 7, "rd", r(it.rd, it.frd)), opc];
    case "S": return [C("imm[11:5]", 31, 25, "imm", `imm = ${it.imm}`), C("rs2", 24, 20, "rs2", r(it.rs2, it.frs2)), C("rs1", 19, 15, "rs1", r(it.rs1)),
      C("funct3", 14, 12, "fn", it.op), C("imm[4:0]", 11, 7, "imm", ""), opc];
    case "B": return [C("imm[12|10:5]", 31, 25, "imm", `desp = ${it.imm}`), C("rs2", 24, 20, "rs2", r(it.rs2)), C("rs1", 19, 15, "rs1", r(it.rs1)),
      C("funct3", 14, 12, "fn", it.op), C("imm[4:1|11]", 11, 7, "imm", ""), opc];
    case "U": return [C("imm[31:12]", 31, 12, "imm", "0x" + it.imm.toString(16)), C("rd", 11, 7, "rd", r(it.rd)), opc];
    case "J": return [C("imm[20|10:1|11|19:12]", 31, 12, "imm", `desp = ${it.imm}`), C("rd", 11, 7, "rd", r(it.rd)), opc];
  }
}

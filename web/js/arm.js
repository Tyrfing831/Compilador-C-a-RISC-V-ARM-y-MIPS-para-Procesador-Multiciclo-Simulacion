"use strict";
/* =====================================================================
   ARMv7 A32 (Harris & Harris): monociclo y multiciclo
   Traduce el RISC-V del curso (ya bajado a sus 33 instrucciones) a ARM,
   lo ensambla a código máquina real y lo simula.
   Registros: r0-r9 = los 10 registros RISC-V más usados por el programa,
   r10 = dirección del banco de registros en memoria (__banco: 32 palabras,
   una por registro RISC-V), r11 y r12 = temporales del traductor,
   sp = sp, lr = ra. Los demás registros RISC-V viven en __banco.
   ARM no tiene registro cero ni slt: zero se reemplaza por #0 y slt por
   cmp + movlt/movge. El salto incondicional es b (no hay j en ARM).
   ===================================================================== */
const NOMBRES_ARM = ["r0", "r1", "r2", "r3", "r4", "r5", "r6", "r7", "r8", "r9", "r10", "r11", "r12", "sp", "lr", "pc"];
const REG_ARM = Object.fromEntries([...NOMBRES_ARM.map((n, i) => [n, i]), ["r13", 13], ["r14", 14], ["r15", 15], ["ip", 12], ["fp", 11]]);
const ARM_DP = { and: 0, eor: 1, sub: 2, rsb: 3, add: 4, adc: 5, sbc: 6, rsc: 7, tst: 8, teq: 9, cmp: 10, cmn: 11, orr: 12, mov: 13, bic: 14, mvn: 15 };
const ARM_COND = { eq: 0, ne: 1, cs: 2, hs: 2, cc: 3, lo: 3, mi: 4, pl: 5, vs: 6, vc: 7, hi: 8, ls: 9, ge: 10, lt: 11, gt: 12, le: 13, al: 14, "": 14 };
const ARM_COND_NOMBRE = ["eq", "ne", "hs", "lo", "mi", "pl", "vs", "vc", "hi", "ls", "ge", "lt", "gt", "le", "", "nv"];
const ARM_MEM = { ldr: { L: 1, B: 0 }, str: { L: 0, B: 0 }, ldrb: { L: 1, B: 1 }, strb: { L: 0, B: 1 } };
const ARM_MEMX = { ldrh: { L: 1, S: 0, H: 1 }, strh: { L: 0, S: 0, H: 1 }, ldrsb: { L: 1, S: 1, H: 0 }, ldrsh: { L: 1, S: 1, H: 1 } };
const ARM_DESPL = { lsl: 0, lsr: 1, asr: 2, ror: 3 };
const ARM_BASES = [...Object.keys(ARM_DP), ...Object.keys(ARM_MEM), ...Object.keys(ARM_MEMX), "b", "svc", "movi", "nop"].sort((a, b) => b.length - a.length);
const R_BANCO = 10, T1 = 11, T2 = 12;

/* ¿cabe v en el inmediato de 8 bits rotado? devuelve {imm8, rot} o null */
function inmediatoARM(v) {
  v >>>= 0;
  for (let rot = 0; rot < 16; rot++) {
    const x = rot ? ((v << (2 * rot)) | (v >>> (32 - 2 * rot))) >>> 0 : v;
    if (x <= 0xFF) return { imm8: x, rot };
  }
  return null;
}

/* ---------------- asignación de registros ---------------- */
function asignarRegistrosARM(items) {
  const usos = new Array(32).fill(0);
  for (const x of items) {
    if (x.t !== "ins") continue;
    const regs = x.f === "R" ? [x.rd, x.rs1, x.rs2] : x.f === "I" || x.f === "L" ? [x.rd, x.rs1]
      : x.f === "S" || x.f === "B" ? [x.rs1, x.rs2] : x.f === "SYS" ? [10, 11, 12, 17] : [];
    regs.forEach(r => { if (r !== undefined) usos[r]++; });
  }
  const mapa = new Array(32).fill(null);
  mapa[1] = { fisico: 14 }; mapa[2] = { fisico: 13 };
  const resto = [];
  for (let r = 5; r < 32; r++) resto.push(r);            // gp y tp no se usan en el procesador del curso
  mapa[3] = { banco: 3 }; mapa[4] = { banco: 4 };
  resto.sort((a, b) => usos[b] - usos[a] || a - b);
  resto.forEach((r, k) => { mapa[r] = k < 10 && usos[r] ? { fisico: k } : { banco: r }; });
  mapa.usos = usos;
  return mapa;
}

/* ---------------- traducción RISC-V del curso → ARM ---------------- */
function traducirARM(items, ctx = {}) {
  const mapa = ctx.mapaForzado || asignarRegistrosARM(items);
  ctx.mapaRegs = mapa;
  const out = cabeceraIsa(ctx.isa, "ARMv7 A32 (equivalentes de las 33 instrucciones del curso)",
    "Traducido del RISC-V del curso: r10 = banco de registros, r11/r12 = temporales, zero = #0", "@");
  const reparto = [];
  for (let r = 1; r < 32; r++) if (mapa[r] && (!mapa.usos || mapa.usos[r] || r <= 2)) reparto.push(`${ABI[r]}→${mapa[r].fisico !== undefined ? NOMBRES_ARM[mapa[r].fisico] : "banco+" + 4 * mapa[r].banco}`);
  out.push(`@  Registros: ${reparto.slice(0, 12).join(" ")}`, `@             ${reparto.slice(12).join(" ")}`);
  let com = "";
  const e = txt => { out.push(com ? ("    " + txt).padEnd(34) + "@ " + com : "    " + txt); com = ""; };
  const comentarioRaw = texto => {
    const [cod, c] = partirComentario(texto);
    const sangria = /^\s*/.exec(texto)[0];
    if (!cod) return c ? texto.replace("#", "@") : texto;
    return sangria + cod + (c ? "  @ " + c : "");
  };
  /* operando fuente: nombre del registro ARM (carga del banco o #0 a un temporal si hace falta) */
  const fuente = (n, tmp) => {
    if (n === 0) { e(`mov ${NOMBRES_ARM[tmp]}, #0`); return NOMBRES_ARM[tmp]; }
    const m = mapa[n];
    if (!m) throw new ErrorCompilacion("generacion", `el registro ${ABI[n]} no tiene equivalente en ARM`, 0);
    if (m.fisico !== undefined) return NOMBRES_ARM[m.fisico];
    e(`ldr ${NOMBRES_ARM[tmp]}, [r10, #${4 * m.banco}]`); return NOMBRES_ARM[tmp];
  };
  /* destino: registro donde calcular y función que termina (str al banco si hace falta) */
  const destino = n => {
    const m = mapa[n];
    if (!m) throw new ErrorCompilacion("generacion", `el registro ${ABI[n]} no tiene equivalente en ARM`, 0);
    if (m.fisico !== undefined) return [NOMBRES_ARM[m.fisico], () => {}];
    return ["r11", () => e(`str r11, [r10, #${4 * m.banco}]`)];
  };
  /* rd = constante (número o etiqueta) */
  const constante = (rd, v) => {
    if (!esNum(v)) { e(`movi ${rd}, ${v}`); return; }
    const n = Number(v) | 0;
    if (inmediatoARM(n)) { e(`mov ${rd}, #${n >>> 0 > 0xFF ? "0x" + (n >>> 0).toString(16) : n}`); return; }
    if (inmediatoARM(~n)) { e(`mvn ${rd}, #0x${(~n >>> 0).toString(16)}`); return; }
    let primero = true;
    for (let k = 0; k < 32; k += 8) {
      const parte = (n >>> 0) & (0xFF << k);
      if (!parte) continue;
      e(`${primero ? `mov ${rd}, ` : `orr ${rd}, ${rd}, `}#0x${(parte >>> 0).toString(16)}`); primero = false;
    }
  };
  /* operando 2 inmediato (o en r12 si no cabe) */
  const op2 = v => {
    if (esNum(v) && inmediatoARM(Number(v))) return `#${Number(v)}`;
    constante("r12", v); return "r12";
  };
  const DP_DE = { add: "add", sub: "sub", and: "and", or: "orr", xor: "eor" };
  const CMP = { slt: ["lt", "ge"], sltu: ["lo", "hs"], slti: ["lt", "ge"], sltiu: ["lo", "hs"] };
  const SALTO = { beq: "beq", bne: "bne", blt: "blt", bge: "bge", bltu: "blo", bgeu: "bhs" };
  const MEM_DE = { lw: "ldr", lbu: "ldrb", lb: "ldrsb", lh: "ldrsh", lhu: "ldrh", sw: "str", sb: "strb", sh: "strh" };
  /* acceso a memoria: [base, #off] con los límites de cada formato */
  const direccion = (rs1, imm, tmpBase, extendido) => {
    if (!esNum(imm)) {                                  // etiqueta (solo con base zero)
      if (rs1 !== 0) throw new ErrorCompilacion("generacion", `acceso a '${imm}' con registro base no soportado en ARM`, 0);
      e(`movi r12, ${imm}`); return "[r12]";
    }
    const off = Number(imm), lim = extendido ? 255 : 4095;
    if (rs1 === 0) { constante("r12", String(off)); return "[r12]"; }
    const b = fuente(rs1, tmpBase);
    if (off === 0) return `[${b}]`;
    if (Math.abs(off) <= lim) return `[${b}, #${off}]`;
    const alto = Math.abs(off) & ~0xFF, bajo = Math.abs(off) & 0xFF;
    e(`${off < 0 ? "sub" : "add"} r12, ${b}, #${alto}`);
    return bajo ? `[r12, #${off < 0 ? -bajo : bajo}]` : "[r12]";
  };

  let enCabecera = true, hayDatos = false;
  for (const x of items) {
    if (enCabecera && x.t === "raw" && /^\s*#/.test(x.texto)) continue;
    enCabecera = false;
    if (x.t === "raw") {
      out.push(comentarioRaw(x.texto));
      if (!hayDatos && x.dir && /^\.data\b/.test(x.dir)) { hayDatos = true; out.push("    .align 2", "__banco:                          @ banco de registros RISC-V que no caben en r0-r9", "    .space 128"); }
      continue;
    }
    if (x.t === "lbl") {
      out.push(x.com ? `${x.nombre}:`.padEnd(34) + "@ " + x.com : `${x.nombre}:`);
      if (x.nombre === "_start") e("movi r10, __banco");
      continue;
    }
    com = x.com || "";
    const { op } = x;
    switch (x.f) {
      case "R": {
        if (!x.rd) break;
        const [d, fin] = destino(x.rd);
        const a = fuente(x.rs1, T1), b = fuente(x.rs2, T2);
        if (op in CMP) { e(`cmp ${a}, ${b}`); e(`mov${CMP[op][0]} ${d}, #1`); e(`mov${CMP[op][1]} ${d}, #0`); }
        else if (op === "sll" || op === "srl" || op === "sra") { e(`and r12, ${b}, #31`); e(`mov ${d}, ${a}, ${{ sll: "lsl", srl: "lsr", sra: "asr" }[op]} r12`); }
        else e(`${DP_DE[op]} ${d}, ${a}, ${b}`);
        fin(); break;
      }
      case "I": {
        if (esNop(x)) { e("nop"); break; }
        if (!x.rd) break;
        const [d, fin] = destino(x.rd);
        if (op === "addi" && x.rs1 === 0) { constante(d, x.imm); fin(); break; }
        const a = fuente(x.rs1, T1);
        if (op === "addi") {
          if (esNum(x.imm) && Number(x.imm) < 0 && inmediatoARM(-Number(x.imm))) e(`sub ${d}, ${a}, #${-Number(x.imm)}`);
          else e(`add ${d}, ${a}, ${op2(x.imm)}`);
        } else if (op === "andi") {
          if (esNum(x.imm) && !inmediatoARM(Number(x.imm)) && inmediatoARM(~Number(x.imm))) e(`bic ${d}, ${a}, #${~Number(x.imm)}`);
          else e(`and ${d}, ${a}, ${op2(x.imm)}`);
        } else if (op === "ori") e(`orr ${d}, ${a}, ${op2(x.imm)}`);
        else if (op === "xori") {
          if (esNum(x.imm) && Number(x.imm) === -1) e(`mvn ${d}, ${a}`);
          else e(`eor ${d}, ${a}, ${op2(x.imm)}`);
        } else if (op in CMP) {
          if (esNum(x.imm) && Number(x.imm) < 0 && inmediatoARM(-Number(x.imm))) e(`cmn ${a}, #${-Number(x.imm)}`);
          else e(`cmp ${a}, ${op2(x.imm)}`);
          e(`mov${CMP[op][0]} ${d}, #1`); e(`mov${CMP[op][1]} ${d}, #0`);
        } else {                                        // slli srli srai
          const n = Number(x.imm), t = { slli: "lsl", srli: "lsr", srai: "asr" }[op];
          e(n ? `mov ${d}, ${a}, ${t} #${n}` : `mov ${d}, ${a}`);
        }
        fin(); break;
      }
      case "L": {
        if (!x.rd) break;
        const [d, fin] = destino(x.rd);
        const dir = direccion(x.rs1, x.imm, T2, op === "lh" || op === "lhu" || op === "lb");
        e(`${MEM_DE[op]} ${d}, ${dir}`);
        fin(); break;
      }
      case "S": {
        const v = fuente(x.rs2, T1);
        const dir = direccion(x.rs1, x.imm, T2, op === "sh");
        e(`${MEM_DE[op]} ${v}, ${dir}`); break;
      }
      case "B": {
        if (op === "beq" && x.rs1 === 0 && x.rs2 === 0) { e(`b ${x.etq}`); break; }
        if (x.rs2 === 0) e(`cmp ${fuente(x.rs1, T1)}, #0`);
        else { const a = fuente(x.rs1, T1), b = fuente(x.rs2, T2); e(`cmp ${a}, ${b}`); }
        e(`${SALTO[op]} ${x.etq}`); break;
      }
      case "SYS": e("svc #0"); break;
      default: throw new ErrorCompilacion("generacion", `no se puede traducir '${op}' a ARM`, 0);
    }
  }
  if (!hayDatos) out.push("", "    .data", "    .align 2", "__banco:", "    .space 128");
  return out.join("\n") + "\n";
}

/* ---------------- ensamblador ARMv7 A32 ---------------- */
function partirOpARM(op) {
  for (const b of ARM_BASES) {
    if (!op.startsWith(b)) continue;
    const resto = op.slice(b.length);
    if (resto in ARM_COND) return { base: b, cond: ARM_COND[resto] };
  }
  return null;
}
const DEF_ARM = {
  comentario: "@",
  expandir(opTxt, a, err, opciones) {
    const p = partirOpARM(opTxt);
    if (!p) {
      if (/^(j|jal|jalr|jr|bl|blx|bx)$/.test(opTxt)) err(`'${opTxt}' no se usa: el ARM de este procesador solo tiene los equivalentes de las 33 instrucciones del curso`);
      err(`instrucción ARM desconocida '${opTxt}'`);
    }
    const { base, cond } = p;
    const reg = s => { const v = REG_ARM[s]; if (v === undefined) err(`registro ARM inválido '${s}'`); return v; };
    const numero = s => { const v = Number(s.replace(/^#/, "")); if (!Number.isInteger(v)) err(`inmediato inválido '${s}'`); return v; };
    /* operando 2: #imm | reg | reg, lsl #n | reg, lsl rS */
    const operando2 = lista => {
      if (lista[0].startsWith("#")) {
        const v = numero(lista[0]), c = inmediatoARM(v);
        if (!c) err(`el inmediato ${v} no se puede codificar (8 bits rotados)`);
        return { I: 1, imm: v, imm8: c.imm8, rot: c.rot };
      }
      const rm = reg(lista[0]);
      if (lista.length === 1) return { I: 0, rm, tipo: 0, cant: 0 };
      const m = /^(lsl|lsr|asr|ror)\s+(#?\w+)$/.exec(lista[1]);
      if (!m) err(`desplazamiento inválido '${lista[1]}'`);
      if (m[2].startsWith("#")) {
        const n = numero(m[2]); if (n < 0 || n > 31) err(`desplazamiento ${n} fuera de rango`);
        return { I: 0, rm, tipo: ARM_DESPL[m[1]], cant: n };
      }
      return { I: 0, rm, tipo: ARM_DESPL[m[1]], rs: reg(m[2]) };
    };
    if (base === "nop") return [{ op: "mov", dp: 13, cond: 14, rd: 0, rn: 0, o2: { I: 0, rm: 0, tipo: 0, cant: 0 }, nop: true }];
    if (base === "movi") {          // rd = valor de 16 bits (etiqueta o número): mov + orr, siempre 2 instrucciones
      const rd = reg(a[0]);
      const v = /^-?\d+$/.test(a[1]) ? { valor: Number(a[1]) } : { ref: refInmediato(a[1]) };
      if (!v.ref && v.valor === undefined) err(`valor inválido '${a[1]}'`);
      return [Object.assign({ op: "mov", dp: 13, cond, rd, rn: 0, movi: "alto" }, v), Object.assign({ op: "orr", dp: 12, cond, rd, rn: rd, movi: "bajo" }, v.ref ? { ref: v.ref } : v)];
    }
    if (base in ARM_DP) {
      const dp = ARM_DP[base];
      if (dp >= 8 && dp <= 11) return [{ op: base, dp, cond, rd: 0, rn: reg(a[0]), o2: operando2(a.slice(1)), S: 1 }];
      if (dp === 13 || dp === 15) return [{ op: base, dp, cond, rd: reg(a[0]), rn: 0, o2: operando2(a.slice(1)) }];
      return [{ op: base, dp, cond, rd: reg(a[0]), rn: reg(a[1]), o2: operando2(a.slice(2)) }];
    }
    if (base in ARM_MEM || base in ARM_MEMX) {
      const m = /^\[\s*(\w+)\s*(?:,\s*#(-?\d+))?\s*\]$/.exec(a[1] || "");
      if (!m) err(`operando de memoria inválido '${a[1]}'`);
      const off = m[2] ? Number(m[2]) : 0, ext = base in ARM_MEMX;
      if (Math.abs(off) > (ext ? 255 : 4095)) err(`desplazamiento ${off} fuera de rango para '${base}'`);
      return [{ op: base, cond, rd: reg(a[0]), rn: reg(m[1]), off, ext }];
    }
    if (base === "b") return [{ op: "b", cond, ref: { tipo: "b", etq: a[0] } }];
    if (base === "svc") {
      if (!opciones.ecall) err("'svc' solo existe en las pruebas automáticas (el procesador del curso no tiene llamadas al sistema)");
      return [{ op: "svc", cond, imm: numero(a[0] || "#0") }];
    }
    err(`instrucción ARM desconocida '${opTxt}'`);
  },
  codificar(it, err, lejana) {
    const c = it.cond, n = i => NOMBRES_ARM[i], sufijo = ARM_COND_NOMBRE[c];
    if (it.movi) {
      let v = it.valor;
      if (it.ref) {
        const d = it.dest;
        v = it.ref.tipo === "a11" ? d >> 11 : it.ref.tipo === "b11" ? d & 0x7FF : d;
      }
      if (v < 0 || v > 0xFFFF) { if (it.ref) lejana(); err(`valor ${v} fuera de 16 bits`); }
      const parte = it.movi === "alto" ? v & 0xFF00 : v & 0xFF, cod = inmediatoARM(parte);
      it.o2 = { I: 1, imm: parte, imm8: cod.imm8, rot: cod.rot };
    }
    let w;
    if (it.op === "b") {
      const off = (it.dest - (it.pc + 8)) >> 2;
      if (off < -(1 << 23) || off >= (1 << 23)) err(`salto a '${it.ref.etq}' fuera de rango`);
      it.imm = off; it.fmt = "B";
      w = (c << 28) | (0b101 << 25) | (off & 0xFFFFFF);
      it.texto = `b${sufijo} ${off * 4 + 8 >= 0 ? "+" : ""}${off * 4 + 8}`;
    } else if (it.op === "svc") {
      it.fmt = "SVC"; w = (c << 28) | (0xF << 24) | (it.imm & 0xFFFFFF); it.texto = `svc${sufijo} #${it.imm}`;
    } else if (it.op in ARM_MEM) {
      const { L, B } = ARM_MEM[it.op], U = it.off >= 0 ? 1 : 0;
      it.fmt = "MEM";
      w = (c << 28) | (0b01 << 26) | (1 << 24) | (U << 23) | (B << 22) | (L << 20) | (it.rn << 16) | (it.rd << 12) | (Math.abs(it.off) & 0xFFF);
      it.texto = `${it.op}${sufijo} ${n(it.rd)}, [${n(it.rn)}${it.off ? `, #${it.off}` : ""}]`;
    } else if (it.op in ARM_MEMX) {
      const { L, S, H } = ARM_MEMX[it.op], U = it.off >= 0 ? 1 : 0, o = Math.abs(it.off);
      it.fmt = "MEMX";
      w = (c << 28) | (1 << 24) | (U << 23) | (1 << 22) | (L << 20) | (it.rn << 16) | (it.rd << 12) | ((o >> 4) << 8) | (1 << 7) | (S << 6) | (H << 5) | (1 << 4) | (o & 0xF);
      it.texto = `${it.op}${sufijo} ${n(it.rd)}, [${n(it.rn)}${it.off ? `, #${it.off}` : ""}]`;
    } else {
      const o = it.o2;
      it.fmt = "DP";
      const op2 = o.I ? (o.rot << 8) | o.imm8 : o.rs !== undefined ? (o.rs << 8) | (o.tipo << 5) | (1 << 4) | o.rm : (o.cant << 7) | (o.tipo << 5) | o.rm;
      w = (c << 28) | (o.I << 25) | (it.dp << 21) | ((it.S || 0) << 20) | (it.rn << 16) | (it.rd << 12) | op2;
      const t2 = o.I ? `#${o.imm}` : n(o.rm) + (o.rs !== undefined ? `, ${Object.keys(ARM_DESPL)[o.tipo]} ${n(o.rs)}` : o.cant ? `, ${Object.keys(ARM_DESPL)[o.tipo]} #${o.cant}` : "");
      it.texto = it.nop ? "nop" : it.dp >= 8 && it.dp <= 11 ? `${it.op}${sufijo} ${n(it.rn)}, ${t2}`
        : it.dp === 13 || it.dp === 15 ? `${it.op}${sufijo} ${n(it.rd)}, ${t2}` : `${it.op}${sufijo} ${n(it.rd)}, ${n(it.rn)}, ${t2}`;
    }
    it.word = w >>> 0;
    it.campos = camposARM(it);
  },
};
function camposARM(it) {
  const w = it.word >>> 0, n = i => `${NOMBRES_ARM[i]} (${i})`;
  const C = (nombre, hi, lo, clase, sig) => campoIsa(w, nombre, hi, lo, clase, sig);
  const cond = C("cond", 31, 28, "fn", ARM_COND_NOMBRE[it.cond] || "siempre");
  switch (it.fmt) {
    case "DP": return [cond, C("00", 27, 26, "fn", "procesamiento de datos"), C("I", 25, 25, "fn", it.o2.I ? "inmediato" : "registro"),
      C("opcode", 24, 21, "fn", it.op), C("S", 20, 20, "fn", it.S ? "actualiza banderas" : "no"), C("Rn", 19, 16, "rs1", n(it.rn)),
      C("Rd", 15, 12, "rd", n(it.rd)), C("operand2", 11, 0, it.o2.I ? "imm" : "rs2", it.o2.I ? `#${it.o2.imm}` : n(it.o2.rm))];
    case "MEM": return [cond, C("01", 27, 26, "fn", "memoria"), C("I", 25, 25, "fn", "desp. inmediato"), C("P", 24, 24, "fn", "pre-índice"),
      C("U", 23, 23, "fn", it.off >= 0 ? "suma" : "resta"), C("B", 22, 22, "fn", it.op.endsWith("b") ? "byte" : "palabra"), C("W", 21, 21, "fn", "sin escritura"),
      C("L", 20, 20, "fn", it.op.startsWith("ldr") ? "carga" : "guarda"), C("Rn", 19, 16, "rs1", n(it.rn)), C("Rd", 15, 12, it.op.startsWith("ldr") ? "rd" : "rs2", n(it.rd)),
      C("imm12", 11, 0, "imm", String(it.off))];
    case "MEMX": return [cond, C("000", 27, 25, "fn", "memoria extra"), C("P", 24, 24, "fn", "pre-índice"), C("U", 23, 23, "fn", it.off >= 0 ? "suma" : "resta"),
      C("1", 22, 22, "fn", "desp. inmediato"), C("W", 21, 21, "fn", "sin escritura"), C("L", 20, 20, "fn", it.op.startsWith("ldr") ? "carga" : "guarda"),
      C("Rn", 19, 16, "rs1", n(it.rn)), C("Rd", 15, 12, it.op.startsWith("ldr") ? "rd" : "rs2", n(it.rd)), C("immH", 11, 8, "imm", `desp = ${it.off}`),
      C("1SH1", 7, 4, "fn", it.op), C("immL", 3, 0, "imm", "")];
    case "B": return [cond, C("101", 27, 25, "fn", "salto"), C("L", 24, 24, "fn", "sin enlace"), C("imm24", 23, 0, "imm", `desp = ${it.imm} palabras`)];
    case "SVC": return [cond, C("1111", 27, 24, "fn", "svc"), C("imm24", 23, 0, "imm", String(it.imm))];
  }
}
function ensamblarARM(asm, isa, opciones = {}) {
  const prog = ensamblarComun(asm, isa, opciones, DEF_ARM);
  prog.mapaRegs = opciones.mapaRegs || null;
  return prog;
}

/* ---------------- simulador ARMv7 A32 (decodifica las palabras) ---------------- */
function simularARM(prog, entrada = "", opciones = {}) {
  const m = crearMaquina(prog, entrada, opciones), mapa = prog.mapaRegs;
  const R = new Int32Array(16);
  R[13] = SP_CURSO;
  let N = false, Z = false, C = false, V = false;
  const cumple = c => [Z, !Z, C, !C, N, !N, V, !V, C && !Z, !C || Z, N === V, N !== V, !Z && N === V, Z || N !== V, true, false][c];
  /* registro RISC-V a través del mapa (físico o en el banco apuntado por r10) */
  const leer = n => { const u = mapa ? mapa[n] : { fisico: n === 10 ? 0 : n }; return !u ? 0 : u.fisico !== undefined ? R[u.fisico] : m.lw(R[R_BANCO] + 4 * u.banco); };
  const escribir = (n, v) => { const u = mapa ? mapa[n] : { fisico: n === 10 ? 0 : n }; if (!u) return; if (u.fisico !== undefined) R[u.fisico] = v; else m.sw(R[R_BANCO] + 4 * u.banco, v); };
  const desplazar = (v, tipo, cant) => {
    switch (tipo) {
      case 0: return cant >= 32 ? 0 : v << cant;
      case 1: return cant >= 32 ? 0 : v >>> cant;
      case 2: return cant >= 32 ? v >> 31 : v >> cant;
      default: { const k = cant & 31; return k ? (v >>> k) | (v << (32 - k)) : v; }
    }
  };
  const fijarBanderas = (a, b, res, resta) => {
    N = res < 0; Z = res === 0;
    if (resta) { C = (a >>> 0) >= (b >>> 0); V = ((a ^ b) & (a ^ res)) < 0; }
    else { C = (a >>> 0) + (b >>> 0) > 0xFFFFFFFF; V = (~(a ^ b) & (a ^ res)) < 0; }
  };
  let pc = prog.etiquetas.get("_start") ?? 0;
  while (true) {
    if (++m.pasos > m.maxPasos) return m.fin({ error: `se detuvo tras ${m.maxPasos.toLocaleString("es")} instrucciones (¿bucle infinito?)` });
    const idx = pc >>> 2;
    if (pc % 4 || idx >= m.text.length) return m.fin({ error: `pc fuera del código: 0x${hex8(pc)}` });
    const ins = m.text[idx], cond = ins >>> 28;
    const rn = (ins >> 16) & 15, rd = (ins >> 12) & 15;
    let npc = pc + 4, tipo;
    try {
      const clase = (ins >>> 25) & 7;
      const esMemX = clase === 0 && (ins & 0x90) === 0x90 && (ins & 0x60) !== 0;
      if (clase === 0b101) {                                     // B
        tipo = "B";
        const off = (ins << 8) >> 8;
        if (cond === 14 && off === -2) { m.modelo.pasoTipo("B"); return m.fin({ codigo: leer(10) }); }
        if (cumple(cond)) npc = pc + 8 + off * 4;
      } else if (((ins >>> 24) & 15) === 0xF) {                  // SVC
        tipo = "SYS";
        if (cumple(cond)) {
          const s = m.sistema(leer(17), leer(10), leer(11), leer(12));
          if (s.fin) { m.modelo.pasoTipo("SYS"); return m.fin(s.fin); }
          if (s.r10 !== undefined) escribir(10, s.r10 | 0);
          if (s.r11 !== undefined) escribir(11, s.r11 | 0);
          if (m.bytesSalida.length > 200000) return m.fin({ error: "salida demasiado larga" });
        }
      } else if ((clase >> 1) === 0b01) {                        // LDR/STR (palabra o byte)
        if (ins & (1 << 25)) throw new Error("desplazamiento por registro no soportado");
        const L = (ins >> 20) & 1, B = (ins >> 22) & 1, U = (ins >> 23) & 1, off = ins & 0xFFF;
        tipo = L ? "L" : "S";
        if (cumple(cond)) {
          const dir = R[rn] + (U ? off : -off);
          if (L) R[rd] = B ? m.lbu(dir) : m.lw(dir);
          else if (B) m.sb(dir, R[rd]); else m.sw(dir, R[rd]);
        }
      } else if (esMemX) {                                       // LDRH/STRH/LDRSB/LDRSH
        const L = (ins >> 20) & 1, U = (ins >> 23) & 1, S = (ins >> 6) & 1, H = (ins >> 5) & 1;
        const off = (((ins >> 8) & 15) << 4) | (ins & 15);
        tipo = L ? "L" : "S";
        if (cumple(cond)) {
          const dir = R[rn] + (U ? off : -off);
          if (!L) m.sh(dir, R[rd]);
          else R[rd] = S ? (H ? m.lh(dir) : m.lb(dir)) : m.lhu(dir);
        }
      } else if ((clase >> 1) === 0) {                           // procesamiento de datos
        const I = (ins >> 25) & 1, opc = (ins >> 21) & 15;
        tipo = I ? "I" : "R";
        if (cumple(cond)) {
          let b;
          if (I) { const rot = ((ins >> 8) & 15) * 2, v = ins & 0xFF; b = rot ? (v >>> rot) | (v << (32 - rot)) : v; }
          else {
            const rm = ins & 15, t = (ins >> 5) & 3;
            b = ins & (1 << 4) ? desplazar(R[rm], t, R[(ins >> 8) & 15] & 0xFF) : desplazar(R[rm], t, (ins >> 7) & 31);
          }
          b |= 0;
          const a = R[rn];
          if (rd === 15 && opc !== 8 && opc !== 9 && opc !== 10 && opc !== 11) throw new Error("escritura en pc no soportada");
          switch (opc) {
            case 0: R[rd] = a & b; break;
            case 1: R[rd] = a ^ b; break;
            case 2: R[rd] = a - b; break;
            case 3: R[rd] = b - a; break;
            case 4: R[rd] = a + b; break;
            case 8: { const r = a & b; N = r < 0; Z = r === 0; break; }
            case 9: { const r = a ^ b; N = r < 0; Z = r === 0; break; }
            case 10: fijarBanderas(a, b, (a - b) | 0, true); break;
            case 11: fijarBanderas(a, b, (a + b) | 0, false); break;
            case 12: R[rd] = a | b; break;
            case 13: R[rd] = b; break;
            case 14: R[rd] = a & ~b; break;
            case 15: R[rd] = ~b; break;
            default: throw new Error(`operación ARM ${opc} no soportada`);
          }
        }
      } else throw new Error(`instrucción ARM no reconocida 0x${hex8(ins)}`);
    } catch (e) { return m.errorEn(e, pc); }
    m.modelo.pasoTipo(tipo, (ins >>> 0) === 0xE1A00000);
    pc = npc >>> 0;
  }
}

"use strict";
/* =====================================================================
   MIPS32 (Harris & Harris): monociclo y multiciclo
   Traduce el RISC-V del curso (ya bajado a sus 33 instrucciones) a MIPS32,
   lo ensambla a código máquina real y lo simula.
   Conjunto usado (equivalente a las 33 del curso):
     R: addu subu and or xor nor slt sltu sllv srlv srav sll srl sra
     I: addiu andi ori xori slti sltiu  lb lh lw lbu lhu sb sh sw  beq bne
   Sin tipo J (no hay j/jal), sin lui y sin ranura de retardo.
   $at es el temporal del traductor (blt/bge y lógicas con inmediato negativo).
   ===================================================================== */
const NOMBRES_MIPS = ["zero", "at", "v0", "v1", "a0", "a1", "a2", "a3", "t0", "t1", "t2", "t3", "t4", "t5", "t6", "t7",
  "s0", "s1", "s2", "s3", "s4", "s5", "s6", "s7", "t8", "t9", "k0", "k1", "gp", "sp", "fp", "ra"];
const REG_MIPS = Object.fromEntries([...NOMBRES_MIPS.map((n, i) => ["$" + n, i]), ...NOMBRES_MIPS.map((_, i) => ["$" + i, i])]);
/* registro RISC-V (x0..x31) → registro MIPS. gp y tp no se usan en el procesador del curso. */
const MAPA_MIPS = (() => {
  const m = new Array(32).fill(null);
  m[0] = 0; m[1] = 31; m[2] = 29;                              // zero, ra, sp
  for (let i = 0; i < 4; i++) { m[10 + i] = 4 + i; m[14 + i] = 8 + i; }   // a0-a3 → $a0-$a3, a4-a7 → $t0-$t3
  m[5] = 12; m[6] = 13; m[7] = 14;                             // t0-t2 → $t4-$t6
  m[28] = 15; m[29] = 24; m[30] = 25; m[31] = 2;               // t3-t6 → $t7 $t8 $t9 $v0
  m[8] = 30; m[9] = 16;                                        // s0 → $fp, s1 → $s0
  for (let i = 0; i < 7; i++) m[18 + i] = 17 + i;              // s2-s8 → $s1-$s7
  m[25] = 3; m[26] = 26; m[27] = 27;                           // s9 → $v1, s10-s11 → $k0-$k1
  return m;
})();
const MIPS_R = { addu: 0x21, subu: 0x23, and: 0x24, or: 0x25, xor: 0x26, nor: 0x27, slt: 0x2A, sltu: 0x2B };
const MIPS_RV = { sllv: 0x04, srlv: 0x06, srav: 0x07 };
const MIPS_SH = { sll: 0x00, srl: 0x02, sra: 0x03 };
const MIPS_I = { addiu: 0x09, slti: 0x0A, sltiu: 0x0B, andi: 0x0C, ori: 0x0D, xori: 0x0E };
const MIPS_MEM = { lb: 0x20, lh: 0x21, lw: 0x23, lbu: 0x24, lhu: 0x25, sb: 0x28, sh: 0x29, sw: 0x2B };
const MIPS_B = { beq: 0x04, bne: 0x05 };
const MIPS_LOGICAS = new Set(["andi", "ori", "xori"]);       // inmediato extendido con ceros

/* ---------------- traducción RISC-V del curso → MIPS32 ---------------- */
function cabeceraIsa(isa, isaNombre, nota, marca) {
  return [`${marca} ==================================================================`,
    `${marca}  Código generado por el compilador C -> RISC-V · MIPS · ARM`,
    `${marca}  ISA destino: ${isaNombre}   |   ${isa && NOMBRE_MODO[isa] ? NOMBRE_MODO[isa] : "procesador del curso"}`,
    `${marca}  ${nota}`,
    `${marca} ==================================================================`];
}
function traducirMIPS(items, ctx = {}) {
  const r = n => {
    const m = MAPA_MIPS[n];
    if (m === null || m === undefined) throw new ErrorCompilacion("generacion", `el registro ${ABI[n]} no tiene equivalente en MIPS`, 0);
    return "$" + NOMBRES_MIPS[m];
  };
  const out = cabeceraIsa(ctx.isa, "MIPS32 (equivalentes de las 33 instrucciones del curso)",
    "Traducido del RISC-V del curso: sin tipo J, sin lui y sin ranura de retardo; $at = temporal", "#");
  let enCabecera = true;
  for (const x of items) {
    if (enCabecera && x.t === "raw" && /^\s*#/.test(x.texto)) continue;
    enCabecera = false;
    if (x.t === "raw") { out.push(x.texto); continue; }
    if (x.t === "lbl") { out.push(x.com ? `${x.nombre}:`.padEnd(34) + "# " + x.com : `${x.nombre}:`); continue; }
    let com = x.com;
    const e = txt => { out.push(com ? ("    " + txt).padEnd(34) + "# " + com : "    " + txt); com = ""; };
    const { op } = x;
    switch (x.f) {
      case "R": {
        const nom = { add: "addu", sub: "subu", sll: "sllv", srl: "srlv", sra: "srav" }[op] || op;
        e(`${nom} ${r(x.rd)}, ${r(x.rs1)}, ${r(x.rs2)}`); break;
      }
      case "I": {
        if (esNop(x)) { e("nop"); break; }
        if (op === "addi") { e(`addiu ${r(x.rd)}, ${r(x.rs1)}, ${x.imm}`); break; }
        if (op === "slli" || op === "srli" || op === "srai") { e(`${op.slice(0, 3)} ${r(x.rd)}, ${r(x.rs1)}, ${x.imm}`); break; }
        if (MIPS_LOGICAS.has(op) && esNum(x.imm) && Number(x.imm) < 0) {
          if (op === "xori" && Number(x.imm) === -1) { e(`nor ${r(x.rd)}, ${r(x.rs1)}, $zero`); break; }
          e(`addiu $at, $zero, ${x.imm}`);
          e(`${op.slice(0, -1)} ${r(x.rd)}, ${r(x.rs1)}, $at`); break;
        }
        e(`${op} ${r(x.rd)}, ${r(x.rs1)}, ${x.imm}`); break;
      }
      case "L": e(`${op} ${r(x.rd)}, ${x.imm}(${r(x.rs1)})`); break;
      case "S": e(`${op} ${r(x.rs2)}, ${x.imm}(${r(x.rs1)})`); break;
      case "B": {
        if (op === "beq" || op === "bne") { e(`${op} ${r(x.rs1)}, ${r(x.rs2)}, ${x.etq}`); break; }
        const sinSigno = op === "bltu" || op === "bgeu";
        e(`${sinSigno ? "sltu" : "slt"} $at, ${r(x.rs1)}, ${r(x.rs2)}`);
        e(`${op.startsWith("blt") ? "bne" : "beq"} $at, $zero, ${x.etq}`); break;
      }
      case "SYS": e("syscall"); break;
      default: throw new ErrorCompilacion("generacion", `no se puede traducir '${op}' a MIPS`, 0);
    }
  }
  return out.join("\n") + "\n";
}

/* ---------------- ensamblador MIPS32 ---------------- */
const DEF_MIPS = {
  comentario: "#",
  expandir(op, a, err, opciones) {
    const reg = s => { const v = REG_MIPS[s]; if (v === undefined) err(`registro MIPS inválido '${s}'`); return v; };
    const inm = s => {
      if (/^-?(?:0x[\da-fA-F]+|\d+)$/.test(s)) return { imm: Number(s) };
      const ref = refInmediato(s); if (!ref) err(`inmediato inválido '${s}'`);
      return { ref };
    };
    const cuantos = n => { if (a.length !== n) err(`'${op}' necesita ${n} operandos`); };
    if (op === "nop") return [{ op: "sll", rd: 0, rt: 0, rs: 0, imm: 0, nop: true }];
    if (op in MIPS_R) { cuantos(3); return [{ op, rd: reg(a[0]), rs: reg(a[1]), rt: reg(a[2]) }]; }
    if (op in MIPS_RV) { cuantos(3); return [{ op, rd: reg(a[0]), rt: reg(a[1]), rs: reg(a[2]) }]; }
    if (op in MIPS_SH) { cuantos(3); return [{ op, rd: reg(a[0]), rt: reg(a[1]), rs: 0, imm: Number(a[2]) }]; }
    if (op in MIPS_I) { cuantos(3); return [Object.assign({ op, rt: reg(a[0]), rs: reg(a[1]) }, inm(a[2]))]; }
    if (op in MIPS_MEM) {
      cuantos(2);
      const m = /^([^\s()]*)\((\$\w+)\)$/.exec(a[1]); if (!m) err(`operando de memoria inválido '${a[1]}'`);
      return [Object.assign({ op, rt: reg(a[0]), rs: reg(m[2]) }, inm(m[1] || "0"))];
    }
    if (op in MIPS_B) { cuantos(3); return [{ op, rs: reg(a[0]), rt: reg(a[1]), ref: { tipo: "b", etq: a[2] } }]; }
    if (op === "syscall") {
      if (!opciones.ecall) err("'syscall' solo existe en las pruebas automáticas (el procesador del curso no tiene llamadas al sistema)");
      return [{ op, rs: 0, rt: 0, rd: 0 }];
    }
    if (op === "j" || op === "jal" || op === "jr" || op === "jalr" || op === "lui")
      err(`'${op}' no se usa: el MIPS de este procesador solo tiene los equivalentes de las 33 instrucciones del curso`);
    err(`instrucción MIPS desconocida '${op}'`);
  },
  codificar(it, err, lejana) {
    const { op } = it, n = i => "$" + NOMBRES_MIPS[i];
    const rango = (v, a, b) => { if (v < a || v > b) err(`inmediato ${v} fuera de rango para '${op}'`); };
    if (it.ref) {
      const d = it.dest;
      if (it.ref.tipo === "b") {
        const off = (d - (it.pc + 4)) >> 2;
        if (off < -32768 || off > 32767) err(`salto a '${it.ref.etq}' fuera de rango`);
        it.imm = off;
      } else if (it.ref.tipo === "a11") { it.imm = d >> 11; }
      else if (it.ref.tipo === "b11") { it.imm = d & 0x7FF; }
      else {
        const ok = MIPS_LOGICAS.has(op) ? d >= 0 && d <= 0xFFFF : d >= -32768 && d <= 32767;
        if (!ok) lejana();
        it.imm = d;
      }
    }
    let w;
    if (op in MIPS_R || op in MIPS_RV || op in MIPS_SH || op === "syscall") {
      it.fmt = "R";
      const funct = op === "syscall" ? 0x0C : MIPS_R[op] ?? MIPS_RV[op] ?? MIPS_SH[op];
      const sh = op in MIPS_SH ? it.imm : 0;
      if (op in MIPS_SH) rango(sh, 0, 31);
      w = (it.rs << 21) | (it.rt << 16) | (it.rd << 11) | (sh << 6) | funct;
      it.texto = op === "syscall" ? "syscall" : it.nop ? "nop" : op in MIPS_SH ? `${op} ${n(it.rd)}, ${n(it.rt)}, ${sh}`
        : op in MIPS_RV ? `${op} ${n(it.rd)}, ${n(it.rt)}, ${n(it.rs)}` : `${op} ${n(it.rd)}, ${n(it.rs)}, ${n(it.rt)}`;
    } else {
      it.fmt = "I";
      if (op in MIPS_B) rango(it.imm, -32768, 32767);
      else if (MIPS_LOGICAS.has(op)) rango(it.imm, 0, 0xFFFF);
      else rango(it.imm, -32768, 32767);
      const opc = MIPS_I[op] ?? MIPS_MEM[op] ?? MIPS_B[op];
      w = (opc << 26) | (it.rs << 21) | (it.rt << 16) | (it.imm & 0xFFFF);
      it.texto = op in MIPS_MEM ? `${op} ${n(it.rt)}, ${it.imm}(${n(it.rs)})` : op in MIPS_B ? `${op} ${n(it.rs)}, ${n(it.rt)}, ${it.imm}`
        : `${op} ${n(it.rt)}, ${n(it.rs)}, ${it.imm}`;
    }
    it.word = w >>> 0;
    it.campos = camposMIPS(it);
  },
};
function camposMIPS(it) {
  const w = it.word >>> 0, n = i => `$${NOMBRES_MIPS[i]} (${i})`;
  const C = (nombre, hi, lo, clase, sig) => campoIsa(w, nombre, hi, lo, clase, sig);
  if (it.fmt === "R") return [C("op", 31, 26, "fn", "0b000000"), C("rs", 25, 21, "rs1", n(it.rs)), C("rt", 20, 16, "rs2", n(it.rt)),
    C("rd", 15, 11, "rd", n(it.rd)), C("shamt", 10, 6, "imm", String(it.op in MIPS_SH ? it.imm : 0)), C("funct", 5, 0, "fn", it.op)];
  const destino = !(it.op in MIPS_B) && !/^s[bhw]$/.test(it.op);
  return [C("op", 31, 26, "fn", it.op), C("rs", 25, 21, "rs1", n(it.rs)), C("rt", 20, 16, destino ? "rd" : "rs2", n(it.rt)),
    C("imm", 15, 0, "imm", it.op in MIPS_B ? `desp = ${it.imm} palabras` : String(it.imm))];
}
function ensamblarMIPS(asm, isa, opciones = {}) {
  const prog = ensamblarComun(asm, isa, opciones, DEF_MIPS);
  prog.mapaRegs = MAPA_MIPS;
  return prog;
}

/* ---------------- simulador MIPS32 (decodifica las palabras) ---------------- */
function simularMIPS(prog, entrada = "", opciones = {}) {
  const m = crearMaquina(prog, entrada, opciones), mapa = prog.mapaRegs || MAPA_MIPS;
  const R = new Int32Array(32);
  R[29] = SP_CURSO;
  const w = (r, v) => { if (r) R[r] = v | 0; };
  let pc = prog.etiquetas.get("_start") ?? 0;
  while (true) {
    if (++m.pasos > m.maxPasos) return m.fin({ error: `se detuvo tras ${m.maxPasos.toLocaleString("es")} instrucciones (¿bucle infinito?)` });
    const idx = pc >>> 2;
    if (pc % 4 || idx >= m.text.length) return m.fin({ error: `pc fuera del código: 0x${hex8(pc)}` });
    const ins = m.text[idx];
    const op = ins >>> 26, rs = (ins >> 21) & 31, rt = (ins >> 16) & 31, rd = (ins >> 11) & 31, sh = (ins >> 6) & 31;
    const fn = ins & 63, imm = (ins << 16) >> 16, immU = ins & 0xFFFF;
    const x = R[rs], y = R[rt];
    let npc = pc + 4, tipo;
    try {
      if (op === 0) {
        tipo = "R";
        switch (fn) {
          case 0x21: w(rd, x + y); break;
          case 0x23: w(rd, x - y); break;
          case 0x24: w(rd, x & y); break;
          case 0x25: w(rd, x | y); break;
          case 0x26: w(rd, x ^ y); break;
          case 0x27: w(rd, ~(x | y)); break;
          case 0x2A: w(rd, x < y ? 1 : 0); break;
          case 0x2B: w(rd, (x >>> 0) < (y >>> 0) ? 1 : 0); break;
          case 0x00: w(rd, y << sh); break;
          case 0x02: w(rd, y >>> sh); break;
          case 0x03: w(rd, y >> sh); break;
          case 0x04: w(rd, y << (x & 31)); break;
          case 0x06: w(rd, y >>> (x & 31)); break;
          case 0x07: w(rd, y >> (x & 31)); break;
          case 0x0C: {
            tipo = "SYS";
            const s = m.sistema(R[mapa[17]], R[mapa[10]], R[mapa[11]], R[mapa[12]]);
            if (s.fin) { m.modelo.pasoTipo("SYS"); return m.fin(s.fin); }
            if (s.r10 !== undefined) w(mapa[10], s.r10);
            if (s.r11 !== undefined) w(mapa[11], s.r11);
            if (m.bytesSalida.length > 200000) return m.fin({ error: "salida demasiado larga" });
            break;
          }
          default: throw new Error(`funct MIPS desconocido 0x${fn.toString(16)}`);
        }
      } else switch (op) {
        case 0x09: tipo = "I"; w(rt, x + imm); break;
        case 0x0A: tipo = "I"; w(rt, x < imm ? 1 : 0); break;
        case 0x0B: tipo = "I"; w(rt, (x >>> 0) < (imm >>> 0) ? 1 : 0); break;
        case 0x0C: tipo = "I"; w(rt, x & immU); break;
        case 0x0D: tipo = "I"; w(rt, x | immU); break;
        case 0x0E: tipo = "I"; w(rt, x ^ immU); break;
        case 0x04:
          tipo = "B";
          if (rs === 0 && rt === 0 && imm === -1) { m.modelo.pasoTipo("B"); return m.fin({ codigo: R[mapa[10]] }); }
          if (x === y) npc = pc + 4 + (imm << 2);
          break;
        case 0x05: tipo = "B"; if (x !== y) npc = pc + 4 + (imm << 2); break;
        case 0x20: tipo = "L"; w(rt, m.lb(x + imm)); break;
        case 0x21: tipo = "L"; w(rt, m.lh(x + imm)); break;
        case 0x23: tipo = "L"; w(rt, m.lw(x + imm)); break;
        case 0x24: tipo = "L"; w(rt, m.lbu(x + imm)); break;
        case 0x25: tipo = "L"; w(rt, m.lhu(x + imm)); break;
        case 0x28: tipo = "S"; m.sb(x + imm, y); break;
        case 0x29: tipo = "S"; m.sh(x + imm, y); break;
        case 0x2B: tipo = "S"; m.sw(x + imm, y); break;
        default: throw new Error(`opcode MIPS desconocido 0x${op.toString(16)}`);
      }
    } catch (e) { return m.errorEn(e, pc); }
    m.modelo.pasoTipo(tipo, ins === 0);
    pc = npc >>> 0;
  }
}

"use strict";
/* =====================================================================
   PROCESADOR DEL CURSO: monociclo, multiciclo y segmentado (5 etapas)
   Arquitectura y Organización de Computadoras (UTM). El procesador tiene
   las 33 instrucciones RV32I de las presentaciones:
     R: add sub and or xor slt sltu sll srl sra
     I: addi andi ori xori slti sltiu slli srli srai
     L: lb lh lw lbu lhu          S: sb sh sw
     B: beq bne blt bge bltu bgeu
   No tiene jal/jalr, lui/auipc ni ecall. Este módulo "baja" el ensamblador
   del generador a esas instrucciones:
     li grande → addi + slli + ori          la → addi rd, zero, etiqueta
     j / call  → beq zero, zero, destino   (call deja en ra un número de sitio)
     ret       → cadena de beq que compara ra con los sitios de llamada
   Para el segmentado planifica (reordena) cada bloque básico para evitar
   paradas y, si el procesador no tiene unidad de riesgos, inserta NOPs.
   También contiene el modelo de ciclos que usa el simulador.
   ===================================================================== */
/* los 6 modos visibles: RISC-V, MIPS32 y ARMv7, cada uno en monociclo y multiciclo.
   El segmentado de RISC-V sigue en el código pero ya no se ofrece. */
const MODOS_CURSO = ["monociclo", "multiciclo", "mips_mono", "mips_multi", "arm_mono", "arm_multi"];
const MODOS_RV_OCULTOS = ["segmentado", "segmentado_nop"];
const esModoCurso = isa => MODOS_CURSO.includes(isa) || MODOS_RV_OCULTOS.includes(isa);
/* familia de la ISA: riscv (curso), mips, arm o rv32 (RISC-V completo, solo referencia) */
function isaBase(isa) {
  if (isa === "mips_mono" || isa === "mips_multi") return "mips";
  if (isa === "arm_mono" || isa === "arm_multi") return "arm";
  if (isa === "monociclo" || isa === "multiciclo" || MODOS_RV_OCULTOS.includes(isa)) return "riscv";
  return "rv32";
}
/* organización del procesador */
function organizacion(isa) {
  if (isa === "monociclo" || isa === "mips_mono" || isa === "arm_mono") return "monociclo";
  if (isa === "multiciclo" || isa === "mips_multi" || isa === "arm_multi") return "multiciclo";
  if (MODOS_RV_OCULTOS.includes(isa)) return "segmentado";
  return null;
}
const esSegmentado = isa => isa === "segmentado" || isa === "segmentado_nop";
const INSTRUCCIONES_CURSO = new Set(["add", "sub", "and", "or", "xor", "slt", "sltu", "sll", "srl", "sra",
  "addi", "andi", "ori", "xori", "slti", "sltiu", "slli", "srli", "srai",
  "lb", "lh", "lw", "lbu", "lhu", "sb", "sh", "sw", "beq", "bne", "blt", "bge", "bltu", "bgeu"]);
const SP_CURSO = 4096;            // la pila crece hacia abajo desde 4 KiB de memoria de datos
const NOMBRE_MODO = {
  monociclo: "RISC-V · Monociclo", multiciclo: "RISC-V · Multiciclo",
  mips_mono: "MIPS32 · Monociclo", mips_multi: "MIPS32 · Multiciclo",
  arm_mono: "ARMv7 · Monociclo", arm_multi: "ARMv7 · Multiciclo",
  segmentado: "Segmentado (con adelantamiento)", segmentado_nop: "Segmentado (sin unidad de riesgos, NOPs)",
};
const R_CURSO = new Set(["add", "sub", "and", "or", "xor", "slt", "sltu", "sll", "srl", "sra"]);
const TAM_MEM = { lb: 1, lbu: 1, sb: 1, lh: 2, lhu: 2, sh: 2, lw: 4, sw: 4 };

/* ---------------- instrucciones canónicas ---------------- */
const ins = (op, campos, com = "") => Object.assign({ t: "ins", op, com }, campos);
const iR = (op, rd, rs1, rs2, com) => ins(op, { f: "R", rd, rs1, rs2 }, com);
const iI = (op, rd, rs1, imm, com) => ins(op, { f: "I", rd, rs1, imm: String(imm) }, com);
const iL = (op, rd, imm, rs1, com) => ins(op, { f: "L", rd, rs1, imm: String(imm) }, com);
const iS = (op, rs2, imm, rs1, com) => ins(op, { f: "S", rs2, rs1, imm: String(imm) }, com);
const iB = (op, rs1, rs2, etq, com) => ins(op, { f: "B", rs1, rs2, etq }, com);
const iNop = com => iI("addi", 0, 0, 0, com);
const esNop = x => x.t === "ins" && x.op === "addi" && x.rd === 0 && x.rs1 === 0 && x.imm === "0";

function textoIns(x) {
  const r = n => ABI[n];
  switch (x.f) {
    case "R": return `${x.op} ${r(x.rd)}, ${r(x.rs1)}, ${r(x.rs2)}`;
    case "I": return esNop(x) ? "addi zero, zero, 0" : `${x.op} ${r(x.rd)}, ${r(x.rs1)}, ${x.imm}`;
    case "L": return `${x.op} ${r(x.rd)}, ${x.imm}(${r(x.rs1)})`;
    case "S": return `${x.op} ${r(x.rs2)}, ${x.imm}(${r(x.rs1)})`;
    case "B": return `${x.op} ${r(x.rs1)}, ${r(x.rs2)}, ${x.etq}`;
    default: return x.op;
  }
}
/* registros escritos y leídos (x0 no cuenta) */
function defsDe(x) {
  if (x.f === "R" || x.f === "I" || x.f === "L") return x.rd ? [x.rd] : [];
  if (x.op === "ecall") return [10, 11];
  return [];
}
function usosDe(x) {
  let u;
  if (x.f === "R" || x.f === "S" || x.f === "B") u = [x.rs1, x.rs2];
  else if (x.f === "I" || x.f === "L") u = [x.rs1];
  else if (x.op === "ecall") u = [10, 11, 12, 17];
  else u = [];
  return u.filter(Boolean);
}

/* ---------------- lectura del ensamblador ---------------- */
function partirComentario(l) {
  let enc = false;
  for (let i = 0; i < l.length; i++) {
    if (l[i] === '"' && l[i - 1] !== "\\") enc = !enc;
    if (l[i] === "#" && !enc) return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
  }
  return [l.trim(), ""];
}
function parsearAsm(asm) {
  const items = [];
  let seg = "text";
  for (const linea of asm.split("\n")) {
    let [cod, com] = partirComentario(linea);
    if (!cod) { items.push({ t: "raw", texto: linea, seg }); continue; }
    let m;
    while ((m = /^([A-Za-z_.$][\w.$]*):\s*(.*)$/.exec(cod))) {
      items.push({ t: "lbl", nombre: m[1], seg, com: m[2] ? "" : com });
      cod = m[2];
    }
    if (!cod) continue;
    if (cod.startsWith(".")) {
      if (/^\.data\b/.test(cod)) seg = "data";
      else if (/^\.text\b/.test(cod)) seg = "text";
      items.push({ t: "raw", texto: "    " + cod + (com ? "  # " + com : ""), seg, dir: cod });
      continue;
    }
    if (seg !== "text") { items.push({ t: "raw", texto: linea, seg }); continue; }
    const sp = cod.search(/\s/);
    const op = sp < 0 ? cod : cod.slice(0, sp);
    const a = sp < 0 ? [] : cod.slice(sp).split(",").map(s => s.trim());
    items.push({ t: "src", op, a, com });
  }
  return items;
}
function serializarAsm(items) {
  return items.map(x => {
    if (x.t === "raw") return x.texto;
    if (x.t === "lbl") return x.com ? `${x.nombre}:`.padEnd(34) + "# " + x.com : `${x.nombre}:`;
    const l = "    " + textoIns(x);
    return x.com ? l.padEnd(34) + "# " + x.com : l;
  }).join("\n");
}

/* ---------------- bajada al ISA del curso ---------------- */
function errCurso(m) { return new ErrorCompilacion("ensamblado", m, 0); }
function regCurso(s) {
  const r = REG[s];
  if (r === undefined) throw errCurso(`registro inválido '${s}'`);
  return r;
}
function memopCurso(s) {
  const m = /^([^\s()]*)\((\w+)\)$/.exec(s);
  if (!m) throw errCurso(`operando de memoria inválido '${s}'`);
  return [m[1] || "0", regCurso(m[2])];
}
const esNum = s => /^-?(?:0x[\da-fA-F]+|\d+)$/.test(s);
/* rd = v solo con addi, slli y ori (no hay lui) */
function cargarConstanteCurso(out, rd, v, com = "") {
  v |= 0;
  if (cabe12(v)) { out.push(iI("addi", rd, 0, v, com)); return; }
  const lo = v & 0x7FF;
  if (cabe12(v >> 11)) {
    out.push(iI("addi", rd, 0, v >> 11, com ? `${com} (constante ${v}, sin lui)` : `constante ${v}, sin lui`));
    out.push(iI("slli", rd, rd, 11));
    if (lo) out.push(iI("ori", rd, rd, lo));
    return;
  }
  const mid = (v >>> 11) & 0x7FF;
  out.push(iI("addi", rd, 0, v >> 22, com ? `${com} (constante ${v}, sin lui)` : `constante ${v}, sin lui`));
  out.push(iI("slli", rd, rd, 11));
  if (mid) out.push(iI("ori", rd, rd, mid));
  out.push(iI("slli", rd, rd, 11));
  if (lo) out.push(iI("ori", rd, rd, lo));
}
const RAMA_PSEUDO = {
  beqz: a => ["beq", a[0], "zero", a[1]], bnez: a => ["bne", a[0], "zero", a[1]],
  bltz: a => ["blt", a[0], "zero", a[1]], bgez: a => ["bge", a[0], "zero", a[1]],
  blez: a => ["bge", "zero", a[0], a[1]], bgtz: a => ["blt", "zero", a[0], a[1]],
  bgt: a => ["blt", a[1], a[0], a[2]], ble: a => ["bge", a[1], a[0], a[2]],
  bgtu: a => ["bltu", a[1], a[0], a[2]], bleu: a => ["bgeu", a[1], a[0], a[2]],
};

/* ctx: { lejanas: Set, ecall: bool (solo pruebas), funcionesGen: Set de etiquetas de funciones del programa } */
function bajarAlCurso(items, ctx) {
  const etqTexto = new Set(items.filter(x => x.t === "lbl" && x.seg === "text").map(x => x.nombre));
  const destinoLlamada = x => {
    if (x.t !== "src") return null;
    if (x.op === "call") return x.a[0];
    if (x.op === "jal" && x.a.length === 1) return x.a[0];
    if (x.op === "jal" && x.a.length === 2 && regCurso(x.a[0]) === 1) return x.a[1];
    return null;
  };
  const esRet = x => x.t === "src" && (x.op === "ret" ||
    (x.op === "jr" && regCurso(x.a[0]) === 1) ||
    (x.op === "jalr" && x.a.length >= 2 && regCurso(x.a[0]) === 0 &&
      (x.a.length === 3 ? regCurso(x.a[1]) === 1 : memopCurso(x.a[1])[1] === 1)));
  // funciones: destinos de call + main + funciones cuya dirección se toma
  const entradas = new Set(["_start", "main"]), tomadas = new Set();
  for (const x of items) {
    const d = destinoLlamada(x);
    if (d) entradas.add(d);
    if (x.t === "src" && (x.op === "la" || x.op === "li") && etqTexto.has(x.a[1])) tomadas.add(x.a[1]);
    if (x.t === "raw" && x.seg === "data" && x.dir && /^\.word\b/.test(x.dir))
      x.dir.slice(5).split(",").map(s => s.trim()).forEach(s => { if (etqTexto.has(s)) tomadas.add(s); });
  }
  tomadas.forEach(f => entradas.add(f));
  // primera pasada: numerar los sitios de llamada
  const sitios = new Map(), numSitio = new Map();
  let n = 0;
  const agregar = (f, id) => { if (!sitios.has(f)) sitios.set(f, []); sitios.get(f).push(id); };
  for (const x of items) {
    const d = destinoLlamada(x);
    if (d) { numSitio.set(x, ++n); agregar(d, n); }
    else if (x.t === "src" && x.op === "jalr" && !esRet(x)) { numSitio.set(x, ++n); tomadas.forEach(f => agregar(f, n)); }
  }
  if (n > 2047) throw errCurso("demasiadas llamadas a funciones (más de 2047 sitios)");
  // segunda pasada: traducir
  const out = [];
  let actual = "_start";
  const regreso = (f, com) => {
    const s = sitios.get(f) || [];
    if (!s.length) { out.push(iB("beq", 0, 0, "__fin", `fin de ${f} (nunca se llama)`)); return; }
    s.forEach((id, k) => {
      if (k === s.length - 1) out.push(iB("beq", 0, 0, `__ret${id}`, k ? "regresar al último sitio posible" : com || `regresar de ${f} (único sitio de llamada)`));
      else {
        out.push(iI("addi", 31, 0, id, k ? "" : com || `regresar de ${f}: ra guarda el número de sitio`));
        out.push(iB("beq", 1, 31, `__ret${id}`));
      }
    });
  };
  for (const x of items) {
    if (x.t !== "src") {
      if (x.t === "lbl" && x.seg === "text" && entradas.has(x.nombre)) actual = x.nombre;
      out.push(x); continue;
    }
    const { op, a, com } = x;
    const r = s => regCurso(s);
    if (R_CURSO.has(op)) { out.push(iR(op, r(a[0]), r(a[1]), r(a[2]), com)); continue; }
    if (op in OP_I || op in OP_SH) {
      if (op in OP_I && !esNum(a[2]) && ctx.lejanas.has(a[2]) && op === "addi" && r(a[1]) === 0) { cargarEtiqueta(r(a[0]), a[2], com); continue; }
      out.push(iI(op, r(a[0]), r(a[1]), a[2], com)); continue;
    }
    if (op in OP_L) { const [o, b] = memopCurso(a[1]); out.push(iL(op, r(a[0]), o, b, com)); continue; }
    if (op in OP_S) { const [o, b] = memopCurso(a[1]); out.push(iS(op, r(a[0]), o, b, com)); continue; }
    if (op in OP_B) { out.push(iB(op, r(a[0]), r(a[1]), a[2], com)); continue; }
    if (op in RAMA_PSEUDO) { const [o, x1, x2, e] = RAMA_PSEUDO[op](a); out.push(iB(o, r(x1), r(x2), e, com)); continue; }
    switch (op) {
      case "mv": out.push(iI("addi", r(a[0]), r(a[1]), 0, com)); continue;
      case "neg": out.push(iR("sub", r(a[0]), 0, r(a[1]), com)); continue;
      case "not": out.push(iI("xori", r(a[0]), r(a[1]), -1, com)); continue;
      case "seqz": out.push(iI("sltiu", r(a[0]), r(a[1]), 1, com)); continue;
      case "snez": out.push(iR("sltu", r(a[0]), 0, r(a[1]), com)); continue;
      case "sltz": out.push(iR("slt", r(a[0]), r(a[1]), 0, com)); continue;
      case "sgtz": out.push(iR("slt", r(a[0]), 0, r(a[1]), com)); continue;
      case "nop": out.push(iNop(com)); continue;
      case "li":
        if (esNum(a[1])) cargarConstanteCurso(out, r(a[0]), Number(a[1]), com);
        else cargarEtiqueta(r(a[0]), a[1], com);
        continue;
      case "la": cargarEtiqueta(r(a[0]), a[1], com); continue;
      case "lui": cargarConstanteCurso(out, r(a[0]), (Number(a[1]) & 0xFFFFF) << 12, com); continue;
      case "j": out.push(iB("beq", 0, 0, a[0], com || "salto incondicional (no hay jal)")); continue;
      case "ecall":
        if (!ctx.ecall) throw errCurso(`'${actual}' necesita 'ecall' (entrada/salida o memoria dinámica), que el procesador del curso no tiene`);
        out.push(ins("ecall", { f: "SYS" }, com)); continue;
    }
    if (op === "jal" && a.length === 2 && r(a[0]) === 0) { out.push(iB("beq", 0, 0, a[1], com)); continue; }
    const dest = destinoLlamada(x);
    if (dest) {
      const id = numSitio.get(x);
      out.push(iI("addi", 1, 0, id, `ra = sitio de regreso ${id} (no hay jal)`));
      out.push(iB("beq", 0, 0, dest, com || `llamar a ${dest}`));
      out.push({ t: "lbl", nombre: `__ret${id}`, seg: "text", com: "" });
      continue;
    }
    if (esRet(x)) { regreso(actual, com); continue; }
    if (op === "jalr") {
      const rs = a.length === 1 ? r(a[0]) : a.length === 3 ? r(a[1]) : memopCurso(a[1])[1];
      const id = numSitio.get(x), aux = rs === 31 ? 30 : 31;
      out.push(iI("addi", 1, 0, id, `ra = sitio de regreso ${id}; llamada por puntero (no hay jalr)`));
      [...tomadas].forEach((f, k) => {
        out.push(iI("addi", aux, 0, f, k ? "" : "comparar el puntero con cada función posible"));
        out.push(iB("beq", rs, aux, f));
      });
      out.push(iB("beq", 0, 0, "__fin", "puntero a función inválido: detener"));
      out.push({ t: "lbl", nombre: `__ret${id}`, seg: "text", com: "" });
      continue;
    }
    if (op === "jr") throw errCurso("los saltos a una dirección en registro ('jr') necesitan 'jalr', que el procesador del curso no tiene");
    if (op === "auipc") throw errCurso("'auipc' no existe en el procesador del curso");
    throw errCurso(`la instrucción '${op}' no existe en el procesador del curso`);
  }
  return out;

  function cargarEtiqueta(rd, etq, com) {
    if (ctx.lejanas.has(etq)) {
      out.push(iI("addi", rd, 0, `%a11(${etq})`, com ? `${com} (dirección de 12+ bits)` : `&${etq} (dirección de 12+ bits)`));
      out.push(iI("slli", rd, rd, 11));
      out.push(iI("ori", rd, rd, `%b11(${etq})`));
    } else {
      const x = iI("addi", rd, 0, etq, com || `&${etq}`);
      x.etiquetaDir = etq;
      out.push(x);
    }
  }
}

/* regiones: a qué función pertenece cada instrucción */
function regionesDe(items, entradas) {
  let actual = "_start";
  return items.map(x => {
    if (x.t === "lbl" && x.seg === "text" && entradas.has(x.nombre)) actual = x.nombre;
    return actual;
  });
}

/* ---------------- plegado: addi t6, zero, g ; lw t0, 0(t6)  →  lw t0, g(zero) ---------------- */
function plegarDirecciones(items, regiones, propias) {
  const muerto = (r, k) => {
    for (; k < items.length; k++) {
      const x = items[k];
      if (x.t === "lbl") return r === 31;
      if (x.t !== "ins") continue;
      if (usosDe(x).includes(r)) return false;
      if (defsDe(x).includes(r)) return true;
      if (x.f === "B" || x.op === "ecall") return r === 31;
    }
    return r === 31;
  };
  for (let i = 0; i < items.length - 1; i++) {
    const x = items[i];
    if (x.t !== "ins" || !x.etiquetaDir || !propias.has(regiones[i])) continue;
    let j = i + 1;
    while (j < items.length && items[j].t === "raw") j++;
    const y = items[j];
    if (!y || y.t !== "ins" || (y.f !== "L" && y.f !== "S") || y.rs1 !== x.rd || y.imm !== "0") continue;
    if (y.f === "S" && y.rs2 === x.rd) continue;
    if (!(y.f === "L" && y.rd === x.rd) && !muerto(x.rd, j + 1)) continue;
    y.imm = x.etiquetaDir; y.rs1 = 0;
    if (!y.com && x.com) y.com = x.com;
    items.splice(i, 1); regiones.splice(i, 1);
  }
}

/* ---------------- planificación de bloques básicos (segmentado) ---------------- */
const esCarga = x => x.f === "L";
/* ciclos que deben separar al productor p del consumidor c */
function latencia(p, c, sinUnidad) {
  if (sinUnidad) return 3;                         // lee en ID, escribe en WB (escritura en la primera mitad)
  if (c.f === "B") return esCarga(p) ? 3 : 2;      // el salto compara en ID
  return esCarga(p) ? 2 : 1;                       // con adelantamiento solo carga-uso detiene
}
/* clase de dirección para saber si dos accesos pueden tocar la misma memoria */
function infoMemoria(lista) {
  const ver = new Array(32).fill(0);
  let delta = 0, spConocido = true;
  return lista.map(x => {
    let info = null;
    if (x.f === "L" || x.f === "S") {
      const off = esNum(x.imm) ? Number(x.imm) : null, tam = TAM_MEM[x.op];
      if (x.rs1 === 0) info = { clase: "abs", etq: x.imm, tam };
      else if (x.rs1 === 2 && spConocido && off !== null) info = { clase: "pila", off: off + delta, tam };
      else if (x.rs1 === 8 && off !== null) info = { clase: "marco", ver: ver[8], off, tam };
      else info = { clase: "r" + x.rs1, ver: ver[x.rs1], off, tam };
      info.carga = x.f === "L";
    }
    for (const d of defsDe(x)) {
      ver[d]++;
      if (d === 2) { if (x.op === "addi" && x.rs1 === 2 && esNum(x.imm)) delta += Number(x.imm); else spConocido = false; }
    }
    return info;
  });
}
function puedenSolaparse(a, b) {
  if (a.carga && b.carga) return false;
  const pila = c => c === "pila" || c === "marco";
  if (a.clase === "abs" && b.clase === "abs") return a.etq === b.etq;
  if (a.clase === "abs" || b.clase === "abs") return !(pila(a.clase) || pila(b.clase));
  if (a.clase !== b.clase) return !(pila(a.clase) && pila(b.clase));   // pila (temporales) y marco (variables) no se cruzan
  if (a.ver !== b.ver || a.off === null || b.off === null) return true;
  return a.off < b.off + b.tam && b.off < a.off + a.tam;
}
/* renombra valores que mueren dentro del bloque a registros libres de la función */
function renombrar(lista, libres) {
  if (!libres.length) return;
  const ocupado = new Map();
  const fijos = new Set([0, 1, 2, 3, 4, 8]);
  for (let k = 0; k < lista.length; k++) {
    const [d] = defsDe(lista[k]);
    if (d === undefined || fijos.has(d) || lista[k].op === "ecall") continue;
    let m = -1;
    for (let j = k + 1; j < lista.length; j++) if (defsDe(lista[j]).includes(d)) { m = j; break; }
    if (m < 0) continue;
    const usos = [];
    for (let j = k + 1; j <= m; j++) if (usosDe(lista[j]).includes(d)) usos.push(j);
    if (usos.some(j => lista[j].op === "ecall")) continue;
    const ultimo = usos.length ? usos[usos.length - 1] : k;
    const p = libres.find(q => (ocupado.get(q) ?? -1) < k);
    if (p === undefined) continue;
    lista[k].rd = p;
    for (const j of usos) { const y = lista[j]; if (y.rs1 === d) y.rs1 = p; if (y.rs2 === d) y.rs2 = p; }
    ocupado.set(p, ultimo);
  }
}
/* lista: instrucciones del bloque (la última puede ser un salto, que se queda al final) */
function planificarBloque(lista, sinUnidad) {
  const n = lista.length;
  if (n < 3) return lista;
  const fin = lista[n - 1].f === "B" ? n - 1 : -1;
  const pred = Array.from({ length: n }, () => []), suc = Array.from({ length: n }, () => []);
  const arista = (i, j, lat) => { pred[j].push([i, lat]); suc[i].push([j, lat]); };
  const mem = infoMemoria(lista);
  const ultimaDef = new Map(), lectores = new Map();
  for (let j = 0; j < n; j++) {
    const x = lista[j];
    for (const r of usosDe(x)) if (ultimaDef.has(r)) arista(ultimaDef.get(r), j, latencia(lista[ultimaDef.get(r)], x, sinUnidad));
    for (const r of defsDe(x)) {
      if (ultimaDef.has(r)) arista(ultimaDef.get(r), j, 1);
      for (const l of lectores.get(r) || []) if (l !== j) arista(l, j, 1);
    }
    if (mem[j]) for (let i = 0; i < j; i++) if (mem[i] && puedenSolaparse(mem[i], mem[j])) arista(i, j, 1);
    if (x.op === "ecall") for (let i = 0; i < j; i++) arista(i, j, 1);
    if (j === fin) for (let i = 0; i < j; i++) arista(i, j, 1);
    for (const r of usosDe(x)) { if (!lectores.has(r)) lectores.set(r, []); lectores.get(r).push(j); }
    for (const r of defsDe(x)) { ultimaDef.set(r, j); lectores.set(r, []); }
  }
  // altura: camino crítico hasta el final del bloque
  const altura = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) for (const [s, l] of suc[i]) altura[i] = Math.max(altura[i], altura[s] + l);
  const costo = orden => {
    const pos = new Array(n); let t = 0, paradas = 0;
    for (const i of orden) {
      let e = t;
      for (const [p, l] of pred[i]) e = Math.max(e, pos[p] + l);
      paradas += e - t; pos[i] = e; t = e + 1;
    }
    return paradas;
  };
  // lista de planificación: en cada ciclo, la instrucción lista más crítica que no se detenga
  const hecho = new Array(n).fill(false), pos = new Array(n), orden = [];
  let t = 0;
  while (orden.length < n) {
    const listos = [];
    for (let i = 0; i < n; i++) {
      if (hecho[i] || (i === fin && orden.length < n - 1)) continue;
      if (!pred[i].every(([p]) => hecho[p])) continue;
      let e = 0; for (const [p, l] of pred[i]) e = Math.max(e, pos[p] + l);
      listos.push([i, e]);
    }
    const sinParar = listos.filter(([, e]) => e <= t);
    const cand = sinParar.length ? sinParar : listos.filter(([, e]) => e === Math.min(...listos.map(z => z[1])));
    cand.sort((a, b) => altura[b[0]] - altura[a[0]] || a[0] - b[0]);
    const [i, e] = cand[0];
    hecho[i] = true; pos[i] = Math.max(t, e); t = pos[i] + 1; orden.push(i);
  }
  const original = [...Array(n).keys()];
  return costo(orden) < costo(original) ? orden.map(i => lista[i]) : lista;
}
/* planifica cada bloque de las funciones del programa (no toca _start ni la biblioteca) */
function planificarPrograma(items, regiones, propias, sinUnidad) {
  // registros temporales que cada función no usa: sirven para renombrar
  const usados = new Map();
  items.forEach((x, i) => {
    if (x.t !== "ins") return;
    if (!usados.has(regiones[i])) usados.set(regiones[i], new Set());
    for (const r of [...defsDe(x), ...usosDe(x)]) usados.get(regiones[i]).add(r);
  });
  const CANDIDATOS = [5, 6, 7, 28, 29, 30, 31, 10, 11, 12, 13, 14, 15, 16, 17];
  const out = [];
  let bloque = [], pend = [], region = null;
  const vaciar = () => {
    if (bloque.length) {
      const lista = bloque.map(b => b.x);
      if (propias.has(region)) {
        renombrar(lista, CANDIDATOS.filter(r => !usados.get(region).has(r)));
        const nuevo = planificarBloque(lista, sinUnidad);
        const previos = new Map(bloque.map(b => [b.x, b.pre]));
        // los comentarios de línea viajan con su instrucción
        for (const x of nuevo) out.push(...previos.get(x), x);
      } else for (const b of bloque) out.push(...b.pre, b.x);
    }
    out.push(...pend);
    bloque = []; pend = [];
  };
  items.forEach((x, i) => {
    if (regiones[i] !== region) { vaciar(); region = regiones[i]; }
    if (x.t === "lbl") { vaciar(); out.push(x); return; }
    if (x.t === "raw") { pend.push(x); return; }
    if (x.op === "ecall") { vaciar(); out.push(x); return; }
    bloque.push({ x, pre: pend }); pend = [];
    if (x.f === "B") vaciar();
  });
  vaciar();
  return out;
}

/* ---------------- NOPs para un procesador segmentado sin unidad de riesgos ---------------- */
/* lectura en ID, escritura en WB: entre productor y consumidor debe haber 2 instrucciones;
   después de cada salto (que se resuelve en ID) va una ranura que siempre se ejecuta: NOP. */
function insertarNops(items) {
  const out = [];
  let w1 = [], w2 = [], datos = 0, ranuras = 0;
  const empujar = x => { out.push(x); w2 = w1; w1 = x.t === "ins" ? defsDe(x) : []; };
  for (const x of items) {
    if (x.t !== "ins") { out.push(x); continue; }
    const u = usosDe(x);
    const k = u.some(r => w1.includes(r)) ? 2 : u.some(r => w2.includes(r)) ? 1 : 0;
    for (let i = 0; i < k; i++) { empujar(iNop("burbuja: riesgo de datos (RAW)")); datos++; }
    empujar(x);
    if (x.f === "B") { empujar(iNop("ranura del salto (se ejecuta siempre)")); ranuras++; }
  }
  return { items: out, datos, ranuras };
}
/* paradas estimadas en el código lineal (con adelantamiento) */
function paradasEstaticas(items) {
  let p1 = null, p2 = null, total = 0;
  for (const x of items) {
    if (x.t !== "ins") continue;
    const u = usosDe(x);
    const usa = p => p && defsDe(p).some(r => u.includes(r));
    let s = 0;
    if (usa(p1)) s = latencia(p1, x, false) - 1;
    if (usa(p2)) s = Math.max(s, latencia(p2, x, false) - 2);
    total += s;
    p2 = p1; p1 = x;
  }
  return total;
}

/* ---------------- punto de entrada ---------------- */
function procesarCurso(asm, isa, ctx) {
  let items = bajarAlCurso(parsearAsm(asm), ctx);
  // las etiquetas de función (del programa y de la biblioteca) delimitan regiones
  const funciones = new Set(["_start", ...ctx.funcionesGen, ...items.filter(x => x.t === "lbl" && x.seg === "text" && ctx.rutinas.has(x.nombre)).map(x => x.nombre)]);
  let regiones = regionesDe(items, funciones);
  const propias = new Set(["_start", ...ctx.funcionesGen]);
  plegarDirecciones(items, regiones, propias);
  const stats = { llamadas: items.filter(x => x.t === "lbl" && /^__ret\d+$/.test(x.nombre)).length };
  if (esSegmentado(isa)) {
    const sinUnidad = isa === "segmentado_nop";
    const antes = sinUnidad ? insertarNops(items).datos : paradasEstaticas(items);
    if (ctx.planificar !== false) items = planificarPrograma(items, regiones, propias, sinUnidad);
    if (sinUnidad) {
      const r = insertarNops(items);
      items = r.items;
      Object.assign(stats, { nopsAntes: antes, nopsDatos: r.datos, nopsRanura: r.ranuras });
    } else Object.assign(stats, { paradasAntes: antes, paradasDespues: paradasEstaticas(items) });
  }
  return { asm: serializarAsm(items) + "\n", stats, items };
}

/* ---------------- modelo de ciclos (lo usa el simulador) ---------------- */
function crearModeloCiclos(isa) {
  const s = { modelo: isa, instrucciones: 0, ciclos: 0, paradasCarga: 0, paradasSalto: 0, vaciados: 0, nops: 0, violacion: null,
    porTipo: { L: 0, S: 0, R: 0, I: 0, B: 0 } };
  const prod = new Array(32).fill(null);
  let dPrev = 1, tomadoPrev = false;
  const CPI_MULTI = { L: 5, S: 4, R: 4, I: 4, B: 3, SYS: 4 };
  return {
    /* MIPS y ARM: el simulador ya sabe el tipo (L, S, R, I, B, SYS) */
    pasoTipo(tipo, esNopIns = false) {
      s.instrucciones++;
      if (s.porTipo[tipo] !== undefined) s.porTipo[tipo]++;
      if (esNopIns) s.nops++;
      s.ciclos += organizacion(isa) === "monociclo" ? 1 : CPI_MULTI[tipo];
    },
    paso(w, pc, tomado) {
      const opc = w & 0x7F, rd = (w >> 7) & 31, rs1 = (w >> 15) & 31, rs2 = (w >> 20) & 31;
      const tipo = { 0x03: "L", 0x23: "S", 0x63: "B", 0x33: "R", 0x13: "I", 0x73: "SYS" }[opc] || "I";
      s.instrucciones++;
      if (s.porTipo[tipo] !== undefined) s.porTipo[tipo]++;
      if ((w >>> 0) === 0x00000013) s.nops++;
      if (isa === "monociclo") { s.ciclos++; return; }
      if (isa === "multiciclo") { s.ciclos += CPI_MULTI[tipo]; return; }
      const lee = tipo === "R" || tipo === "S" || tipo === "B" ? [rs1, rs2] : tipo === "SYS" ? [10, 11, 12, 17] : [rs1];
      const base = dPrev + 1 + (tomadoPrev ? 1 : 0);
      if (tomadoPrev) s.vaciados++;
      let d = base;
      for (const r of lee) {
        const p = r && prod[r];
        if (!p) continue;
        if (isa === "segmentado_nop") {
          if (base < p.d + 3 && !s.violacion) s.violacion = { pc, reg: r };
          continue;
        }
        d = Math.max(d, tipo === "B" ? p.d + (p.carga ? 3 : 2) : p.d + (p.carga ? 2 : 1));
      }
      if (tipo === "B") s.paradasSalto += d - base; else s.paradasCarga += d - base;
      const escribe = tipo === "R" || tipo === "I" || tipo === "L" ? rd : tipo === "SYS" ? 10 : 0;
      if (escribe) prod[escribe] = { d, carga: tipo === "L" };
      dPrev = d; tomadoPrev = tipo === "B" && tomado;
      s.ciclos = d + 3;
    },
    resumen() { return Object.assign({}, s, { cpi: s.instrucciones ? s.ciclos / s.instrucciones : 0 }); },
  };
}

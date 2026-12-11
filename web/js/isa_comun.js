"use strict";
/* =====================================================================
   ENSAMBLADOR COMÚN DE MIPS32 Y ARMv7
   Etiquetas, directivas de datos (.word .half .byte .space .asciz .align)
   y resolución de referencias. Cada ISA aporta:
     def.comentario   carácter que inicia un comentario ("#" o "@")
     def.expandir(op, args, err, opciones) → [instrucción] (4 bytes cada una)
     def.codificar(it, err, lejana)        → pone it.word, it.fmt, it.texto, it.campos
   La memoria es la del procesador del curso: código desde 0; datos desde 0
   (monociclo, memorias separadas) o después del código (multiciclo).
   ===================================================================== */
function quitarComentarioIsa(l, marca) {
  let enc = false;
  for (let i = 0; i < l.length; i++) {
    if (l[i] === '"' && l[i - 1] !== "\\") enc = !enc;
    if (!enc && l.startsWith(marca, i)) return l.slice(0, i).trim();
  }
  return l.trim();
}
/* separa operandos por comas, sin partir lo que está entre corchetes ([r0, #4]) */
function separarOperandos(s) {
  const r = []; let prof = 0, act = "";
  for (const c of s) {
    if (c === "[") prof++;
    if (c === "]") prof--;
    if (c === "," && !prof) { r.push(act.trim()); act = ""; } else act += c;
  }
  if (act.trim()) r.push(act.trim());
  return r;
}
/* referencia simbólica en un inmediato: etiqueta, %a11(etq) o %b11(etq) */
function refInmediato(s) {
  const m = /^%(a11|b11)\(([^)]+)\)$/.exec(s);
  if (m) return { tipo: m[1], etq: m[2] };
  if (/^[A-Za-z_.$][\w.$]*$/.test(s)) return { tipo: "abs", etq: s };
  return null;
}
/* campo de una palabra para la vista Binario (misma forma que camposDe de RISC-V) */
function campoIsa(w, nombre, hi, lo, clase, sig) {
  return { nombre, hi, lo, clase, valor: bin(w >>> lo, hi - lo + 1), sig };
}

function ensamblarComun(asm, isa, opciones, def) {
  const lineas = asm.split("\n");
  const etiquetas = new Map(), etiquetasDatos = new Set(), datos = [], items = [];
  const etiquetasPorPc = new Map(), pendientes = [];
  let seg = "text", pc = 0;
  const err = (m, i) => { throw new ErrorCompilacion("ensamblado", m, i + 1); };
  const num = (s, i) => { const v = Number(s); if (!Number.isInteger(v)) err(`número inválido '${s}'`, i); return v; };
  const alinear = a => { while (datos.length % a) datos.push(0); };

  lineas.forEach((raw, i) => {
    let l = quitarComentarioIsa(raw, def.comentario), m;
    while ((m = /^([A-Za-z_.$][\w.$]*):\s*(.*)$/.exec(l))) {
      if (etiquetas.has(m[1])) err(`etiqueta repetida '${m[1]}'`, i);
      const dir = seg === "data" ? datos.length : pc;
      etiquetas.set(m[1], dir);
      if (seg === "data") etiquetasDatos.add(m[1]);
      else { if (!etiquetasPorPc.has(dir)) etiquetasPorPc.set(dir, []); etiquetasPorPc.get(dir).push(m[1]); }
      l = m[2];
    }
    if (!l) return;
    if (l.startsWith(".")) {
      const sp = l.search(/\s/), d = sp < 0 ? l : l.slice(0, sp), arg = sp < 0 ? "" : l.slice(sp).trim();
      const lista = () => arg.split(",").map(v => v.trim());
      if (d === ".data") seg = "data";
      else if (d === ".text") seg = "text";
      else if (d === ".globl" || d === ".global") {}
      else if (d === ".align") alinear(1 << num(arg, i));
      else if (d === ".word") lista().forEach(v => {
        if (/^[A-Za-z_.$]/.test(v)) { datos.push(0, 0, 0, 0); pendientes.push({ pos: datos.length - 4, etq: v, linea: i }); return; }
        const w = num(v, i) >>> 0; datos.push(w & 255, (w >>> 8) & 255, (w >>> 16) & 255, w >>> 24);
      });
      else if (d === ".half") lista().forEach(v => { const w = num(v, i) & 0xFFFF; datos.push(w & 255, w >>> 8); });
      else if (d === ".byte") lista().forEach(v => datos.push(num(v, i) & 255));
      else if (d === ".space") for (let k = 0; k < num(arg, i); k++) datos.push(0);
      else if (d === ".asciz" || d === ".string") datos.push(...bytesAsciz(arg), 0);
      else err(`directiva desconocida '${d}'`, i);
      return;
    }
    if (seg !== "text") err("instrucción fuera de .text", i);
    const sp = l.search(/\s/), op = (sp < 0 ? l : l.slice(0, sp)).toLowerCase();
    const a = sp < 0 ? [] : separarOperandos(l.slice(sp));
    const exp = def.expandir(op, a, msg => err(msg, i), opciones);
    exp.forEach((it, k) => {
      it.pc = pc; it.linea = i; it.fuente = l; it.primera = k === 0; it.nExp = exp.length;
      items.push(it); pc += 4;
    });
  });

  const dataBase = organizacion(isa) === "multiciclo" ? items.length * 4 : 0;
  for (const k of etiquetasDatos) etiquetas.set(k, etiquetas.get(k) + dataBase);
  for (const it of items) {
    if (it.ref) {
      if (!etiquetas.has(it.ref.etq)) err(`etiqueta indefinida '${it.ref.etq}'`, it.linea);
      it.dest = etiquetas.get(it.ref.etq);
      it.destino = it.ref.etq;
    }
    const lejana = () => {
      const e = new ErrorCompilacion("ensamblado", `la dirección de '${it.ref.etq}' (${it.dest}) no cabe en el inmediato`, it.linea + 1);
      e.etiquetaLejana = it.ref.etq;        // compilacion.js reintenta con addi + slli + ori
      throw e;
    };
    def.codificar(it, msg => err(msg, it.linea), lejana);
    it.word >>>= 0;
  }
  for (const p of pendientes) {
    if (!etiquetas.has(p.etq)) err(`etiqueta indefinida '${p.etq}'`, p.linea);
    const w = etiquetas.get(p.etq) >>> 0;
    datos[p.pos] = w & 255; datos[p.pos + 1] = (w >>> 8) & 255; datos[p.pos + 2] = (w >>> 16) & 255; datos[p.pos + 3] = w >>> 24;
  }
  return { items, datos, etiquetas, etiquetasPorPc, textBase: 0, dataBase, isa };
}

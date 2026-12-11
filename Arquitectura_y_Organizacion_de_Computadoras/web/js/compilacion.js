"use strict";
/* =====================================================================
   COMPILACIÓN COMPLETA: léxico → sintáctico → semántico → generación →
   (bajada al procesador del curso) → ensamblado
   Devuelve {fases, mensajes, asm, prog}; prog es el código máquina listo
   para el simulador.
   opciones.ecall: solo las pruebas automáticas; deja printf en el procesador
   del curso para comparar su salida con la de las demás ISAs.
   opciones.planificar: false para ver el segmentado sin reordenar.
   ===================================================================== */
function compilarTodo(fuente, isa = "rv32imfd", comentarios = true, opciones = {}) {
  try { return compilarFases(fuente, isa, comentarios, opciones); }
  catch (e) {
    console.error(e);
    return { fases: {}, mensajes: [{ tipo: "err", linea: 0, texto: `[Error interno del compilador] ${e.message}` }], asm: null, prog: null };
  }
}
function compilarFases(fuente, isa, comentarios, opciones) {
  const r = { fases: {}, mensajes: [], asm: null, prog: null };
  const fallo = (fase, e) => {
    if (!(e instanceof ErrorCompilacion)) throw e;
    r.fases[fase] = "err";
    r.mensajes.push({ tipo: "err", linea: e.linea, texto: e.message });
    return r;
  };
  let tokens, ast;
  try { tokens = tokenizar(fuente); r.fases.lexico = "ok"; r.ntokens = tokens.length - 1; } catch (e) { return fallo("lexico", e); }
  try { ast = parsear(tokens); r.fases.sintactico = "ok"; } catch (e) { return fallo("sintactico", e); }
  const sem = new AnalizadorSemantico();
  const ok = sem.analizar(ast);
  sem.advertencias.forEach(a => r.mensajes.push({ tipo: "warn", linea: a.linea, texto: a.texto }));
  if (!ok) {
    r.fases.semantico = "err";
    sem.errores.sort((a, b) => a.linea - b.linea).forEach(e => r.mensajes.push({ tipo: "err", linea: e.linea, texto: e.texto }));
    return r;
  }
  r.fases.semantico = "ok";
  r.ast = ast;
  r.globales = ast.globales;
  let gen;
  try {
    gen = new GeneradorRISCV(isa, comentarios, opciones);
    r.asm = gen.generar(ast); r.fases.generacion = "ok";
  } catch (e) { return fallo("generacion", e); }
  if (!esModoCurso(isa)) {
    try { r.prog = ensamblar(r.asm, isa); r.fases.ensamblado = "ok"; } catch (e) { return fallo("ensamblado", e); }
    return r;
  }
  // procesador del curso: bajar a sus 33 instrucciones; si una dirección no cabe en 12 bits,
  // se repite usando addi + slli + ori para esa etiqueta
  const ctx = {
    lejanas: new Set(), ecall: !!opciones.ecall, planificar: opciones.planificar !== false,
    funcionesGen: new Set(ast.funciones.map(f => gen.etqFunc(f.nombre))),
    rutinas: new Set(gen.rutinasUsadas || []),
    isa,
  };
  r.asmGenerado = r.asm;
  for (let intento = 0; ; intento++) {
    let res;
    try { res = procesarCurso(r.asmGenerado, isa, ctx); } catch (e) { return fallo("generacion", e); }
    r.asm = res.asm; r.asmRV = res.asm; r.curso = res.stats;
    const base = isaBase(isa);
    if (base === "mips" || base === "arm") {
      // MIPS32 / ARMv7: se traduce el RISC-V ya bajado, instrucción por instrucción
      try {
        if (base === "mips" ? typeof traducirMIPS !== "function" : typeof traducirARM !== "function")
          throw new ErrorCompilacion("generacion", "ISA aún no implementada", 0);
        r.asm = base === "mips" ? traducirMIPS(res.items, ctx) : traducirARM(res.items, ctx);
      } catch (e) { return fallo("generacion", e); }
    }
    const ensamblador = base === "mips" ? ensamblarMIPS : base === "arm" ? ensamblarARM : ensamblar;
    try { r.prog = ensamblador(r.asm, isa, { ecall: ctx.ecall, mapaRegs: ctx.mapaRegs }); r.fases.ensamblado = "ok"; return r; }
    catch (e) {
      if (e.etiquetaLejana && !ctx.lejanas.has(e.etiquetaLejana) && intento < 64) { ctx.lejanas.add(e.etiquetaLejana); continue; }
      return fallo("ensamblado", e);
    }
  }
}

/* ---------------- variables globales al terminar (el procesador del curso no imprime) ---------------- */
function valorEnMemoria(mem, dir, t, prof = 0) {
  if (dir < 0 || dir + Math.max(t.tam || 1, 1) > mem.byteLength) return "?";
  if (esEntero(t)) {
    if (t.tam === 1) return String(t.signo === false ? mem.getUint8(dir) : mem.getInt8(dir));
    if (t.tam === 2) return String(t.signo === false ? mem.getUint16(dir, true) : mem.getInt16(dir, true));
    return String(t.signo === false ? mem.getUint32(dir, true) : mem.getInt32(dir, true));
  }
  if (esFlotante(t)) return String(t.tam === 8 ? mem.getFloat64(dir, true) : Math.fround(mem.getFloat32(dir, true)));
  if (esPuntero(t)) return "0x" + hex8(mem.getUint32(dir, true));
  if (esArreglo(t) && t.de && t.de.tam) {
    const n = Math.floor(t.tam / t.de.tam);
    if (esEntero(t.de) && t.de.tam === 1) {             // char[]: como cadena si es texto
      const b = []; for (let i = 0; i < n; i++) b.push(mem.getUint8(dir + i));
      const finTxt = b.indexOf(0);
      const util = finTxt < 0 ? b : b.slice(0, finTxt);
      if (util.length && util.every(c => c >= 32 && c < 127)) return JSON.stringify(String.fromCharCode(...util));
    }
    const m = Math.min(n, prof ? 16 : 32);
    const vals = []; for (let i = 0; i < m; i++) vals.push(valorEnMemoria(mem, dir + i * t.de.tam, t.de, prof + 1));
    return "[" + vals.join(", ") + (n > m ? ", …" : "") + "]";
  }
  if (esStruct(t) && t.campos) {
    if (prof > 2) return "{…}";
    return "{" + t.campos.filter(c => c.nombre && !c.bits).map(c => `${c.nombre}: ${valorEnMemoria(mem, dir + c.desp, c.tipo, prof + 1)}`).join(", ") + "}";
  }
  return "?";
}
function volcarGlobales(r, res) {
  if (!r || !r.prog || !r.globales || !res || !res.memoria) return "";
  return r.globales.filter(s => s.etiqueta && r.prog.etiquetas.has(s.etiqueta) && s.tipo && !esError(s.tipo))
    .map(s => `${s.nombre} = ${valorEnMemoria(res.memoria, r.prog.etiquetas.get(s.etiqueta) - res.baseMemoria, s.tipo)}`)
    .join("\n");
}

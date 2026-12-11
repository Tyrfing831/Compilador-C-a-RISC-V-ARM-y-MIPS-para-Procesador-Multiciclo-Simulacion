"use strict";
/* =====================================================================
   EJECUTOR DE PRUEBAS: compila y ejecuta cada caso de CASOS_PRUEBA en los
   6 modos (RISC-V, MIPS32 y ARMv7; monociclo y multiciclo) y compara la
   salida con la esperada. Solo aquí se deja 'ecall' (syscall / svc) para
   poder comparar lo que imprimen; los casos de error se revisan una vez.
   ===================================================================== */
const ISAS_PRUEBA = MODOS_CURSO;

function ejecutarCaso(caso, isa, archivos) {
  const t0 = performance.now();
  const r = compilarTodo(caso.codigo, isa, false, { ecall: true });
  const res = { estado: "ok", detalle: "", ms: 0, pasos: 0 };
  const errores = r.mensajes.filter(m => m.tipo === "err").map(m => m.texto);
  if (caso.error) {
    if (errores.some(t => t.includes(caso.error))) res.detalle = errores.find(t => t.includes(caso.error));
    else { res.estado = "falla"; res.detalle = errores.length ? `Se esperaba un error con «${caso.error}», llegó: ${errores[0]}` : `Se esperaba un error con «${caso.error}», pero compiló`; }
  } else if (!r.prog) {
    if (errores.some(t => /extensiones F y D|long long/.test(t))) { res.estado = "na"; res.detalle = "usa float, double o long long: el procesador no los tiene"; }
    else { res.estado = "falla"; res.detalle = errores[0] || "no compiló"; res.errores = errores; }
  } else {
    const ej = ejecutar(r.prog, caso.entrada || "", { archivos: caso.fs ? archivos : new Map(), maxPasos: caso.max_pasos || 60_000_000 });
    res.pasos = ej.pasos; res.salida = ej.salida;
    const codigoEsperado = caso.codigo_salida || 0;
    const ok = caso.patron ? new RegExp("^" + caso.patron + "$").test(ej.salida) : ej.salida === caso.salida;
    if (ej.error) { res.estado = "falla"; res.detalle = "Error de ejecución: " + ej.error; }
    else if (ej.esperaEntrada) { res.estado = "falla"; res.detalle = "El programa pidió más entrada de la prevista"; }
    else if (ej.ciclos && ej.ciclos.violacion) { res.estado = "falla"; res.detalle = "riesgo de datos sin resolver"; }
    else if (!ok) { res.estado = "falla"; res.detalle = "La salida no coincide"; }
    else if (ej.codigo !== codigoEsperado) { res.estado = "falla"; res.detalle = `Código de salida ${ej.codigo}, se esperaba ${codigoEsperado}`; }
    res.advertencias = r.mensajes.filter(m => m.tipo === "warn").length;
  }
  res.ms = performance.now() - t0;
  return res;
}

function ejecutarTodas(alAvanzar) {
  const archivos = Object.fromEntries(ISAS_PRUEBA.map(i => [i, new Map()]));
  const resultados = [];
  for (const caso of CASOS_PRUEBA) {
    const fila = { caso, isa: {} };
    const isas = caso.error ? ["monociclo"] : ISAS_PRUEBA;
    for (const isa of isas) fila.isa[isa] = ejecutarCaso(caso, isa, archivos[isa]);
    resultados.push(fila);
    if (alAvanzar) alAvanzar(fila, resultados.length);
  }
  return resultados;
}

/* ---------------- procesador del curso ---------------- */
/* Los ejemplos del curso: el valor de main debe ser el esperado y la memoria final igual a
   la de RV32IM (RISC-V completo, que ya no se ofrece en el menú pero sirve de referencia). */
function ejecutarCasosCurso() {
  return CASOS_CURSO.map(caso => {
    const fila = { caso, modo: {} };
    const ref = compilarTodo(caso.codigo, "rv32im", false);
    const er = ref.prog ? ejecutar(ref.prog, "", {}) : null;
    const memRef = er ? volcarGlobales(ref, er) : null;
    for (const m of MODOS_CURSO) {
      const t0 = performance.now();
      const r = compilarTodo(caso.codigo, m, false);
      const res = { estado: "ok", detalle: "" };
      if (!r.prog) { res.estado = "falla"; res.detalle = (r.mensajes.find(x => x.tipo === "err") || {}).texto || "no compiló"; }
      else {
        const ej = ejecutar(r.prog, "", {});
        res.ciclos = ej.ciclos; res.memoria = volcarGlobales(r, ej); res.codigo = ej.codigo;
        if (ej.error) { res.estado = "falla"; res.detalle = "Error de ejecución: " + ej.error; }
        else if (ej.codigo !== caso.codigo_salida) { res.estado = "falla"; res.detalle = `main devolvió ${ej.codigo}, se esperaba ${caso.codigo_salida}`; }
        else if (res.memoria !== memRef) { res.estado = "falla"; res.detalle = "La memoria final no coincide con la de RV32IM"; }
        else if (ej.ciclos.violacion) { res.estado = "falla"; res.detalle = `Riesgo de datos sin resolver en 0x${hex8(ej.ciclos.violacion.pc)}`; }
      }
      res.ms = performance.now() - t0;
      fila.modo[m] = res;
    }
    fila.memRef = memRef;
    return fila;
  });
}
/* La colección completa pasada por la bajada al ISA del curso (llamadas sin jal, constantes sin
   lui, planificación y NOPs). Solo aquí se deja 'ecall' para poder comparar lo que imprimen. */
function ejecutarColeccionEnCurso() {
  const archivos = Object.fromEntries(MODOS_CURSO.map(m => [m, new Map()]));
  const cuenta = Object.fromEntries(MODOS_CURSO.map(m => [m, { ok: 0, na: 0, falla: 0 }]));
  const fallas = [];
  for (const caso of CASOS_PRUEBA) {
    if (caso.error || caso.isa) continue;
    for (const m of MODOS_CURSO) {
      const r = compilarTodo(caso.codigo, m, false, { ecall: true });
      if (!r.prog) {
        const t = (r.mensajes.find(x => x.tipo === "err") || {}).texto || "no compiló";
        if (/extensiones F y D|long long/.test(t)) cuenta[m].na++;
        else { cuenta[m].falla++; fallas.push({ nombre: caso.nombre, modo: m, detalle: t }); }
        continue;
      }
      const ej = ejecutar(r.prog, caso.entrada || "", { archivos: caso.fs ? archivos[m] : new Map(), maxPasos: caso.max_pasos || 60_000_000 });
      const ok = caso.patron ? new RegExp("^" + caso.patron + "$").test(ej.salida) : ej.salida === caso.salida;
      const problema = ej.error || (ej.ciclos.violacion && "riesgo de datos sin resolver") || (!ok && "la salida no coincide") ||
        (ej.codigo !== (caso.codigo_salida || 0) && `código de salida ${ej.codigo}`);
      if (problema) { cuenta[m].falla++; fallas.push({ nombre: caso.nombre, modo: m, detalle: problema }); }
      else cuenta[m].ok++;
    }
  }
  return { cuenta, fallas };
}

/* primera línea distinta entre lo esperado y lo obtenido */
function primeraDiferencia(esperado, obtenido) {
  const a = esperado.split("\n"), b = obtenido.split("\n");
  for (let i = 0; i < Math.max(a.length, b.length); i++)
    if (a[i] !== b[i]) return { linea: i + 1, esperado: a[i] ?? "(nada)", obtenido: b[i] ?? "(nada)" };
  return null;
}

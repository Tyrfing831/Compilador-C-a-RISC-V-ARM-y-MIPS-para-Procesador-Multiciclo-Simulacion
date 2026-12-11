"use strict";
/* =====================================================================
   DIAGNÓSTICO GENERAL: 50 pruebas, agrupadas por módulo del compilador
   (léxico, sintáctico, semántico, generador, bajada al curso, ensambladores
   de RISC-V, MIPS32 y ARMv7, simulador) y pruebas de conversión que
   comparan las tres ISAs contra un modelo de referencia en JavaScript.
   Usa igual(), cierto(), hexw() y verificarEjemplo() de pruebas_unitarias.js.
   ===================================================================== */
const valoresTok = c => tokenizar(c).filter(t => t.tipo !== "EOF").map(t => String(t.texto ?? t.valor));
const primerError = r => (r.mensajes.find(m => m.tipo === "err") || {}).texto || "";
/* compila y ejecuta; devuelve {r, ej} o lanza con el primer error */
function correrC(codigo, isa, opciones = {}) {
  const r = compilarTodo(codigo, isa, false, opciones);
  cierto(r.prog, `${isa}: no compiló: ${primerError(r)}`);
  const ej = ejecutar(r.prog, opciones.entrada || "", { maxPasos: opciones.maxPasos || 5_000_000 });
  return { r, ej };
}
/* el mismo programa C en los 6 modos: a0 y memoria final iguales a RV32IM */
function igualEnSeisModos(codigo, esperado) {
  const ref = compilarTodo(codigo, "rv32im", false);
  cierto(ref.prog, "rv32im no compiló: " + primerError(ref));
  const er = ejecutar(ref.prog, "", {});
  if (esperado !== undefined) igual(er.codigo, esperado, "rv32im a0");
  for (const m of MODOS_CURSO) {
    const { r, ej } = correrC(codigo, m);
    cierto(!ej.error, `${m}: ${ej.error}`);
    igual(ej.codigo, er.codigo, `${m} a0`);
    igual(volcarGlobales(r, ej), volcarGlobales(ref, er), `${m} memoria final`);
  }
}
/* fase en la que falla un programa (o "ok") */
function faseError(codigo, isa = "monociclo") {
  const r = compilarTodo(codigo, isa, false);
  const f = Object.entries(r.fases).find(([, v]) => v === "err");
  return { fase: f ? f[0] : "ok", texto: primerError(r), r };
}
/* ensamblado en el formato del procesador del curso, traducido a cada ISA */
function programaIsa(asmRV, isa) {
  const ctx = { lejanas: new Set(), ecall: false, planificar: true, funcionesGen: new Set(), rutinas: new Set(), isa };
  for (let intento = 0; intento < 64; intento++) {
    const res = procesarCurso(asmRV, isa, ctx);
    const b = isaBase(isa);
    const asm = b === "mips" ? traducirMIPS(res.items, ctx) : b === "arm" ? traducirARM(res.items, ctx) : res.asm;
    try { return (b === "mips" ? ensamblarMIPS : b === "arm" ? ensamblarARM : ensamblar)(asm, isa, { mapaRegs: ctx.mapaRegs }); }
    catch (e) { if (e.etiquetaLejana && !ctx.lejanas.has(e.etiquetaLejana)) { ctx.lejanas.add(e.etiquetaLejana); continue; } throw e; }
  }
  throw new Error("demasiados reintentos de etiquetas lejanas");
}
/* cuerpo: instrucciones del curso; cada resultado se guarda con sw en el arreglo "res" */
function correrCuerpo(cuerpo, datos, nres, isa) {
  const asm = `    .data\n    .align 2\nv:\n${datos}\n    .align 2\nres:\n    .space ${4 * nres}\n    .text\n    .globl _start\n_start:\n    la s1, res\n${cuerpo}\n__fin:\n    beq zero, zero, __fin\n`;
  const p = programaIsa(asm, isa);
  const ej = ejecutar(p, "", {});
  cierto(!ej.error, `${isa}: ${ej.error}`);
  const base = p.etiquetas.get("res") - ej.baseMemoria;
  return Array.from({ length: nres }, (_, i) => ej.memoria.getInt32(base + 4 * i, true));
}
/* compara cada resultado de los 6 modos con el modelo de referencia */
function compararConReferencia(casos, datos = "") {
  const cuerpo = casos.map((c, i) => `${c.asm}\n    sw a0, ${4 * i}(s1)`).join("\n");
  for (const m of MODOS_CURSO) {
    const obt = correrCuerpo(cuerpo, datos, casos.length, m);
    casos.forEach((c, i) => igual(obt[i], c.esperado | 0, `${m}: ${c.asm.trim().split("\n").pop().trim()} [${c.nota}]`));
  }
  return casos.length;
}
const BORDES = [0, 1, -1, 2, 7, 31, 32, 33, 2047, -2048, 0x7FFFFFFF, -0x80000000, 0x12345678, -5];
const li = (r, v) => `    li ${r}, ${v | 0}`;
const REF_R = {
  add: (a, b) => a + b, sub: (a, b) => a - b, and: (a, b) => a & b, or: (a, b) => a | b, xor: (a, b) => a ^ b,
  slt: (a, b) => (a < b ? 1 : 0), sltu: (a, b) => ((a >>> 0) < (b >>> 0) ? 1 : 0),
  sll: (a, b) => a << (b & 31), srl: (a, b) => a >>> (b & 31), sra: (a, b) => a >> (b & 31),
};
const REF_I = {
  addi: (a, i) => a + i, andi: (a, i) => a & i, ori: (a, i) => a | i, xori: (a, i) => a ^ i,
  slti: (a, i) => (a < i ? 1 : 0), sltiu: (a, i) => ((a >>> 0) < (i >>> 0) ? 1 : 0),
  slli: (a, s) => a << s, srli: (a, s) => a >>> s, srai: (a, s) => a >> s,
};
const REF_B = {
  beq: (a, b) => a === b, bne: (a, b) => a !== b, blt: (a, b) => a < b, bge: (a, b) => a >= b,
  bltu: (a, b) => (a >>> 0) < (b >>> 0), bgeu: (a, b) => (a >>> 0) >= (b >>> 0),
};
const campoBits = (w, hi, lo) => (w >>> lo) & ((1 << (hi - lo + 1)) - 1);
const rvPalabras = asm => ensamblar(".text\n_start:\n" + asm + "\n", "monociclo").items.map(i => hexw(i.word));
function lanza(fn, patron, que) {
  try { fn(); } catch (e) { cierto(patron.test(e.message), `${que}: mensaje inesperado «${e.message}»`); return; }
  throw new Error(`${que}: se esperaba un error`);
}

const PROGRAMAS_CONVERSION = [
  ["burbuja", "int v[8] = {5, -3, 9, 0, 12, -7, 4, 1};\nint main() { int i, j, t; for (i = 0; i < 8; i++) for (j = 0; j < 7 - i; j++) if (v[j] > v[j+1]) { t = v[j]; v[j] = v[j+1]; v[j+1] = t; } return v[0] + 10 * v[7]; }", 113],
  ["mcd", "int mcd(int a, int b) { while (b != 0) { int t = a % b; a = b; b = t; } return a; }\nint r1; int r2;\nint main() { r1 = mcd(1071, 462); r2 = mcd(270, 192); return r1 + r2; }", 27],
  ["primos", "int criba[60];\nint main() { int i, j, n = 0; for (i = 2; i < 60; i++) if (!criba[i]) { n++; for (j = i * 2; j < 60; j += i) criba[j] = 1; } return n; }", 17],
  ["cadenas", "char s[] = \"Arquitectura\"; char d[16];\nint main() { int n = 0; while (s[n]) { d[n] = s[n] >= 'a' && s[n] <= 'z' ? s[n] - 32 : s[n]; n++; } d[n] = 0; return n * 10 + (d[1] == 'R'); }", 121],
  ["collatz", "int main() { int n = 27, pasos = 0; unsigned max = 0; while (n != 1) { n = (n & 1) ? 3 * n + 1 : n >> 1; if ((unsigned)n > max) max = n; pasos++; } return pasos + (max == 9232u); }", 112],
  ["bits", "unsigned x = 0x80F00001u; unsigned rev;\nint main() { unsigned r = 0; int i; for (i = 0; i < 32; i++) { r = (r << 1) | ((x >> i) & 1u); } rev = r; return (int)(r & 0xFFFF) ^ (int)(r >> 28); }", 3849],
  ["matriz", "int a[3][3] = {{1,2,3},{4,5,6},{7,8,9}}; int b[3][3] = {{9,8,7},{6,5,4},{3,2,1}}; int c[3][3];\nint main() { int i, j, k, s = 0; for (i = 0; i < 3; i++) for (j = 0; j < 3; j++) { c[i][j] = 0; for (k = 0; k < 3; k++) c[i][j] += a[i][k] * b[k][j]; s += c[i][j]; } return s; }", 621],
  ["binaria", "int v[10] = {-20, -4, 0, 3, 8, 15, 23, 42, 77, 100};\nint buscar(int x) { int lo = 0, hi = 9; while (lo <= hi) { int m = (lo + hi) / 2; if (v[m] == x) return m; if (v[m] < x) lo = m + 1; else hi = m - 1; } return -1; }\nint main() { return buscar(42) * 100 + buscar(-4) * 10 + (buscar(5) == -1); }", 711],
  ["potencia_mod", "int potmod(int b, int e, int m) { int r = 1; b %= m; while (e > 0) { if (e & 1) r = r * b % m; b = b * b % m; e >>= 1; } return r; }\nint main() { return potmod(7, 128, 1000) + potmod(2, 30, 97); }", 834],
  ["structs", "struct P { int x; short y; char z; }; struct P ps[3] = {{1, -2, 'a'}, {30, 40, 'b'}, {-500, 6, 'c'}};\nint suma(struct P *p, int n) { int s = 0, i; for (i = 0; i < n; i++) s += p[i].x + p[i].y + p[i].z; return s; }\nint main() { return suma(ps, 3); }", -131],
];

const DIAGNOSTICO = [
  /* ---------------- 1. Analizador léxico ---------------- */
  { modulo: "Léxico", nombre: "palabras reservadas, identificadores y operadores de varios caracteres", fn() {
    igual(valoresTok("while (x >= 10 && y != 0) x <<= 1, y--;"), ["while", "(", "x", ">=", "10", "&&", "y", "!=", "0", ")", "x", "<<=", "1", ",", "y", "--", ";"], "tokens");
  } },
  { modulo: "Léxico", nombre: "constantes: hexadecimal, octal, carácter y escapes", fn() {
    const t = tokenizar("0x1F 010 'A' '\\n' '\\0' 4096u").filter(x => x.tipo !== "EOF");
    igual(t.map(x => x.valor), [31, 8, 65, 10, 0, 4096], "valores");
    igual(t.map(x => x.tipo), ["NUM", "NUM", "CARACTER", "CARACTER", "CARACTER", "NUM"], "tipos");
  } },
  { modulo: "Léxico", nombre: "cadenas en UTF-8 y concatenación", fn() {
    const t = tokenizar('"ñ" "ab"').filter(x => x.tipo === "CADENA");
    cierto(t.length >= 1, "no hay cadena");
    const bytes = t.flatMap(x => x.valor);
    igual(bytes.slice(0, 2), [195, 177], "ñ en UTF-8");
  } },
  { modulo: "Léxico", nombre: "comentarios ignorados y número de línea correcto", fn() {
    const t = tokenizar("int a; /* uno\n dos */ int b; // fin\nint c;").filter(x => x.tipo === "ID");
    igual(t.map(x => [x.valor, x.linea]), [["a", 1], ["b", 2], ["c", 3]], "líneas");
  } },
  { modulo: "Léxico", nombre: "preprocesador: #define con parámetros e #ifdef", fn() {
    igual(valoresTok("#define SQ(x) ((x)*(x))\n#define DEBUG\n#ifdef DEBUG\nint a = SQ(3);\n#else\nint a = 0;\n#endif"),
      ["int", "a", "=", "(", "(", "3", ")", "*", "(", "3", ")", ")", ";"], "expansión");
  } },
  { modulo: "Léxico", nombre: "errores léxicos con línea y columna", fn() {
    const a = faseError("int main(){\n  int a = 3 @ 2; return a; }");
    igual(a.fase, "lexico", "@"); cierto(/línea 2, columna 13/.test(a.texto), a.texto);
    igual(faseError('int main(){ char *s = "abc; return 0; }').fase, "lexico", "cadena sin cerrar");
    igual(faseError(CASOS_EJEMPLO_ERROR.lexico).fase, "lexico", "error_lexico.c");
  } },
  /* ---------------- 2. Analizador sintáctico ---------------- */
  { modulo: "Sintáctico", nombre: "precedencia: 1 + 2 * 3", fn() {
    const e = parsear(tokenizar("int main(){ return 1 + 2 * 3; }")).declaraciones[0].cuerpo.sentencias[0].valor;
    igual([e.k, e.operador, e.der.k, e.der.operador], ["OpBinaria", "+", "OpBinaria", "*"], "árbol");
  } },
  { modulo: "Sintáctico", nombre: "asociatividad por la izquierda: 100 - 30 - 20 / 5 / 2", fn() {
    const e = parsear(tokenizar("int main(){ return 100 - 30 - 20 / 5 / 2; }")).declaraciones[0].cuerpo.sentencias[0].valor;
    igual([e.operador, e.izq.operador, e.der.operador, e.der.izq.operador], ["-", "-", "/", "/"], "árbol");
    igual(correrC("int a = 100, b = 30, c = 20;\nint main(){ return a - b - c / 5 / 2; }", "monociclo").ej.codigo, 68, "valor");
  } },
  { modulo: "Sintáctico", nombre: "if/else, for, while, do-while, switch, break y continue", fn() {
    const c = `int main(){ int s = 0, i = 0;
      for (i = 0; i < 10; i++) { if (i == 3) continue; if (i == 8) break; s += i; }
      while (i > 5) i--; do { s += 100; } while (0);
      switch (s) { case 125: s = 1; break; case 0: s = 2; default: s = 3; }
      if (s == 1) s = 11; else if (s == 3) s = 33; else s = 44; return s; }`;
    igual(correrC(c, "monociclo").ej.codigo, 11, "valor");
  } },
  { modulo: "Sintáctico", nombre: "else colgante: se asocia al if más cercano", fn() {
    igual(correrC("int a = 0, b = 1, x = 5;\nint main(){ if (a) if (b) x = 1; else x = 2; return x; }", "monociclo").ej.codigo, 5, "valor");
  } },
  { modulo: "Sintáctico", nombre: "declaraciones: struct, typedef, enum, arreglos 2D y punteros", fn() {
    const c = `typedef struct { int x, y; } Punto; enum Color { ROJO, VERDE = 5, AZUL };
      int m[2][3] = {{1,2,3},{4,5,6}}; Punto p = {7, 8};
      int main(){ int *q = &m[1][0]; Punto *pp = &p; return q[2] + pp->y + AZUL; }`;
    igual(correrC(c, "monociclo").ej.codigo, 20, "valor");
  } },
  { modulo: "Sintáctico", nombre: "errores sintácticos con línea y columna", fn() {
    const a = faseError("int main(){ int a = 3 return a; }");
    igual(a.fase, "sintactico", "falta ;"); cierto(/columna 23: se esperaba ';'/.test(a.texto), a.texto);
    igual(faseError("int main(){ return (1+2; }").fase, "sintactico", "falta )");
    igual(faseError("int main(){ else return 0; }").fase, "sintactico", "else suelto");
  } },
  /* ---------------- 3. Analizador semántico ---------------- */
  { modulo: "Semántico", nombre: "variables y funciones no declaradas", fn() {
    cierto(/'x' no ha sido declarado/.test(faseError("int main(){ return x; }").texto), "variable");
    cierto(/la función 'g' no ha sido declarada/.test(faseError("int main(){ return g(2); }").texto), "función");
  } },
  { modulo: "Semántico", nombre: "ámbitos: redeclaración es error, ocultar en un bloque interno no", fn() {
    cierto(/ya fue declarado en este ámbito/.test(faseError("int main(){ int a; int a; return 0; }").texto), "redeclaración");
    igual(correrC("int main(){ int a = 1; { int a = 5; a++; } return a; }", "monociclo").ej.codigo, 1, "bloque interno");
  } },
  { modulo: "Semántico", nombre: "funciones: número de argumentos y return en void", fn() {
    cierto(/espera 1 argumento\(s\), pero recibió 2/.test(faseError("int f(int a){return a;} int main(){ return f(1,2); }").texto), "argumentos");
    cierto(/void 'f' no puede devolver un valor/.test(faseError("void f(){ return 3; } int main(){ f(); return 0; }").texto), "void");
  } },
  { modulo: "Semántico", nombre: "tipos: struct a int, * sobre int y valor-l", fn() {
    cierto(/no se puede convertir struct S a int/.test(faseError("struct S{int a;}; int main(){ struct S s; int b; b = s; return 0; }").texto), "struct");
    cierto(/'\*' requiere un puntero/.test(faseError("int main(){ int a = 3; return *a; }").texto), "deref");
    cierto(/no es asignable/.test(faseError("int main(){ 3 = 4; return 0; }").texto), "valor-l");
  } },
  { modulo: "Semántico", nombre: "break fuera de bucle y long long no soportado", fn() {
    cierto(/'break' fuera de un bucle/.test(faseError("int main(){ break; return 0; }").texto), "break");
    cierto(/long long/.test(faseError("long long x = 1; int main(){ return 0; }").texto), "long long");
  } },
  { modulo: "Semántico", nombre: "error_semantico.c: informa todos los errores, ordenados por línea", fn() {
    const r = compilarTodo(CASOS_EJEMPLO_ERROR.semantico, "monociclo", false);
    igual(r.fases.semantico, "err", "fase");
    const errs = r.mensajes.filter(m => m.tipo === "err");
    cierto(errs.length >= 10, `solo ${errs.length} errores`);
    cierto(errs.every((m, i) => i === 0 || errs[i - 1].linea <= m.linea), "no están ordenados por línea");
  } },
  /* ---------------- 4. Generador de código ---------------- */
  { modulo: "Generador", nombre: "arranque y marco de pila (sp = 4096, ra y s0 guardados)", fn() {
    const r = compilarTodo("int f(int a){ return a + 1; }\nint main(){ return f(4); }", "monociclo", false);
    cierto(/_start:\s*\n\s*addi sp, zero, 2\b[^\n]*\n\s*slli sp, sp, 11/.test(r.asm), "sp = 4096");
    cierto(/main:\s*\n\s*addi sp, sp, -\d+\s*\n\s*sw ra, \d+\(sp\)\s*\n\s*sw s0/.test(r.asm), "prólogo de main");
    igual(ejecutar(r.prog, "", {}).codigo, 5, "valor");
  } },
  { modulo: "Generador", nombre: "multiplicación y división por software con signo", fn() {
    const r = compilarTodo("int a = -7, b = 2, c = 1000, d = -37;\nint main(){ return (a / b) * 1000 + (a % b) * 100 + c * d / 1000; }", "monociclo", false);
    cierto(/__mulsi3/.test(r.asm) && /__divsi3|__udivmodsi4/.test(r.asm), "faltan las rutinas de software");
    igual(ejecutar(r.prog, "", {}).codigo, -3000 - 100 - 37, "valor");
  } },
  { modulo: "Generador", nombre: "recursión: factorial(6) y fibonacci(12)", fn() {
    igual(correrC("int fact(int n){ return n <= 1 ? 1 : n * fact(n - 1); }\nint fib(int n){ return n < 2 ? n : fib(n-1) + fib(n-2); }\nint main(){ return fact(6) + fib(12); }", "monociclo").ej.codigo, 720 + 144, "valor");
  } },
  { modulo: "Generador", nombre: "float en el procesador del curso: error de generación", fn() {
    const e = faseError("float x = 1.5; int main(){ return 0; }");
    igual(e.fase, "generacion", "fase");
    cierto(/^\[Error de generación\]/.test(e.texto), "el mensaje no dice «Error de generación»: " + e.texto);
    cierto(/extensiones F y D/.test(e.texto), e.texto);
  } },
  { modulo: "Generador", nombre: "printf: rechazado sin ecall, aceptado en las pruebas", fn() {
    const c = '#include <stdio.h>\nint main(){ printf("%d\\n", 6 * 7); return 0; }';
    cierto(/necesita 'ecall'/.test(faseError(c).texto), "sin ecall");
    igual(correrC(c, "monociclo", { ecall: true }).ej.salida, "42\n", "con ecall");
  } },
  /* ---------------- 5. Bajada al procesador del curso ---------------- */
  { modulo: "Bajada al curso", nombre: "solo las 33 instrucciones del curso (ejemplos × 2 modos)", fn() {
    for (const c of CASOS_CURSO) for (const m of ["monociclo", "multiciclo"]) {
      const r = compilarTodo(c.codigo, m, false);
      const ops = new Set(r.prog.items.map(i => i.op));
      const fuera = [...ops].filter(o => !INSTRUCCIONES_CURSO.has(o));
      igual(fuera, [], `${c.id} ${m}`);
    }
  } },
  { modulo: "Bajada al curso", nombre: "sin jal, jalr, lui, auipc ni ecall en RISC-V", fn() {
    for (const c of CASOS_CURSO) {
      const r = compilarTodo(c.codigo, "monociclo", false);
      cierto(!/^\s*(jal|jalr|j|jr|lui|auipc|ecall|call|ret)\b/m.test(r.asm), `${c.id}: instrucción prohibida`);
    }
  } },
  { modulo: "Bajada al curso", nombre: "constantes de 32 bits sin lui (en los 6 modos)", fn() {
    const vals = [4096, -2049, 0x7FFFFFFF, -0x80000000, 0x12345678, 0x00000801, -1];
    compararConReferencia(vals.map(v => ({ asm: li("a0", v), esperado: v, nota: v })));
  } },
  { modulo: "Bajada al curso", nombre: "etiquetas lejanas (más de 2 KiB de datos)", fn() {
    igualEnSeisModos("char buf[3000]; int z = 7; int w[4] = {1, 2, 3, 4};\nint main(){ buf[2999] = 9; return z + w[3] + buf[2999]; }", 20);
  } },
  { modulo: "Bajada al curso", nombre: "llamadas sin jal: varios sitios de regreso", fn() {
    igualEnSeisModos("int doble(int x){ return 2 * x; }\nint main(){ int a = doble(1); int b = doble(a + 1); int c = doble(doble(b)); return a + b + c; }", 2 + 6 + 24);
  } },
  /* ---------------- 6. Ensamblador RISC-V ---------------- */
  { modulo: "Ensamblador RISC-V", nombre: "codificación R, I, S y B", fn() {
    igual(rvPalabras(" add a0, a1, a2\n addi a0, a0, -1\n sw a0, 4(sp)\n lw a0, 8(sp)\ne: beq zero, zero, e"),
      ["0x00C58533", "0xFFF50513", "0x00A12223", "0x00812503", "0x00000063"], "palabras");
  } },
  { modulo: "Ensamblador RISC-V", nombre: "codificación de desplazamientos, comparaciones, bytes y medias palabras", fn() {
    igual(rvPalabras(" srai a0, a0, 3\n sltu a0, a1, a2\n lbu a0, 0(a1)\n sh a1, 2(a0)\n sub t0, t1, t2"),
      ["0x40355513", "0x00C5B533", "0x0005C503", "0x00B51123", "0x407302B3"], "palabras");
  } },
  { modulo: "Ensamblador RISC-V", nombre: "errores: instrucción desconocida, etiqueta indefinida, inmediato fuera de rango", fn() {
    lanza(() => ensamblar(".text\n_start:\n foo a0, a1\n", "monociclo"), /foo/, "instrucción desconocida");
    lanza(() => ensamblar(".text\n_start:\n beq zero, zero, nada\n", "monociclo"), /nada/, "etiqueta indefinida");
    lanza(() => ensamblar(".text\n_start:\n addi a0, a0, 5000\n", "monociclo"), /5000|rango|12 bits/i, "inmediato");
  } },
  { modulo: "Ensamblador RISC-V", nombre: "directivas .word .half .byte .asciz .space .align", fn() {
    const p = ensamblar(".data\na: .byte 1\n.align 2\nb: .word -2\nc: .half 3\nd: .asciz \"hi\"\ne: .space 3\n.align 2\nf: .word 9\n.text\n_start:\n nop\n", "monociclo");
    const et = k => p.etiquetas.get(k) - p.dataBase;
    igual([et("a"), et("b"), et("c"), et("d"), et("e"), et("f")], [0, 4, 8, 10, 13, 16], "direcciones");
  } },
  /* ---------------- 7. MIPS32 ---------------- */
  { modulo: "MIPS32", nombre: "opcode y funct de las equivalentes de las 33 instrucciones", fn() {
    const asm = " addu $a0,$a1,$a2\n subu $a0,$a1,$a2\n and $a0,$a1,$a2\n or $a0,$a1,$a2\n xor $a0,$a1,$a2\n nor $a0,$a1,$a2\n slt $a0,$a1,$a2\n sltu $a0,$a1,$a2\n sllv $a0,$a1,$a2\n srlv $a0,$a1,$a2\n srav $a0,$a1,$a2\n sll $a0,$a1,3\n srl $a0,$a1,3\n sra $a0,$a1,3\n" +
      " addiu $a0,$a1,1\n slti $a0,$a1,1\n sltiu $a0,$a1,1\n andi $a0,$a1,1\n ori $a0,$a1,1\n xori $a0,$a1,1\n lb $a0,0($a1)\n lh $a0,0($a1)\n lw $a0,0($a1)\n lbu $a0,0($a1)\n lhu $a0,0($a1)\n sb $a0,0($a1)\n sh $a0,0($a1)\n sw $a0,0($a1)\ne: beq $a0,$a1,e\n bne $a0,$a1,e\n";
    const p = ensamblarMIPS(".text\n_start:\n" + asm, "mips_mono");
    const op = p.items.map(i => campoBits(i.word, 31, 26)), fn = p.items.slice(0, 14).map(i => campoBits(i.word, 5, 0));
    igual(fn, [0x21, 0x23, 0x24, 0x25, 0x26, 0x27, 0x2A, 0x2B, 4, 6, 7, 0, 2, 3], "funct tipo R");
    igual(op.slice(14), [9, 0x0A, 0x0B, 0x0C, 0x0D, 0x0E, 0x20, 0x21, 0x23, 0x24, 0x25, 0x28, 0x29, 0x2B, 4, 5], "opcode tipo I");
    cierto(op.slice(0, 14).every(o => o === 0), "tipo R con opcode distinto de 0");
  } },
  { modulo: "MIPS32", nombre: "mapa de registros: inyectivo, sin $at y con la convención ABI", fn() {
    const usados = MAPA_MIPS.filter(x => x != null);
    igual(new Set(usados).size, usados.length, "dos registros RISC-V en el mismo de MIPS");
    cierto(!usados.includes(1), "$at no debe usarse");
    igual([MAPA_MIPS[0], MAPA_MIPS[1], MAPA_MIPS[2], MAPA_MIPS[10], MAPA_MIPS[8]], [0, 31, 29, 4, 30], "zero, ra, sp, a0, s0");
  } },
  { modulo: "MIPS32", nombre: "rechaza j, jal, jr y lui", fn() {
    for (const i of ["j e", "jal e", "jr $ra", "lui $a0, 1"])
      lanza(() => ensamblarMIPS(".text\n_start:\ne: " + i + "\n", "mips_mono"), /./, i);
  } },
  { modulo: "MIPS32", nombre: "desplazamiento de saltos hacia atrás y hacia adelante", fn() {
    const p = ensamblarMIPS(".text\n_start:\na: addu $a0,$a0,$a0\n beq $a0,$zero,b\n bne $a0,$zero,a\n addu $a0,$a0,$a0\nb: beq $zero,$zero,b\n", "mips_mono");
    const off = w => (campoBits(w, 15, 0) << 16) >> 16;
    igual(p.items.slice(1, 3).map(i => off(i.word)), [2, -3], "offsets");
  } },
  /* ---------------- 8. ARMv7 ---------------- */
  { modulo: "ARMv7", nombre: "campo de condición: eq ne hs lo ge lt al", fn() {
    const p = ensamblarARM(".text\n_start:\ne: beq e\n bne e\n bhs e\n blo e\n bge e\n blt e\n b e\n", "arm_mono");
    igual(p.items.map(i => campoBits(i.word, 31, 28)), [0, 1, 2, 3, 10, 11, 14], "cond");
  } },
  { modulo: "ARMv7", nombre: "inmediatos rotados: codificables y no codificables", fn() {
    for (const v of [0, 255, 0x3FC, 0xFF000000, 0xF000000F, 0x104]) cierto(inmediatoARM(v), `0x${(v >>> 0).toString(16)} debería codificarse`);
    for (const v of [257, 0x1FE, 0x12345678, 0xFFFF]) cierto(!inmediatoARM(v), `0x${(v >>> 0).toString(16)} no debería codificarse`);
    igual(hexw(ensamblarARM(".text\n_start:\n mov r0, #0x3FC\n", "arm_mono").items[0].word), "0xE3A00FFF", "mov r0, #0x3FC");
  } },
  { modulo: "ARMv7", nombre: "asignación de registros: r0-r9 únicos, el resto al banco", fn() {
    const items = []; for (let r = 5; r <= 31; r++) items.push(iI("addi", r, r, 1));
    items.push(iI("addi", 3, 3, 1), iI("addi", 4, 4, 1));
    const mapa = asignarRegistrosARM(items);
    const fis = mapa.filter(x => x && x.fisico != null && x.fisico <= 9).map(x => x.fisico);
    igual(new Set(fis).size, fis.length, "dos registros en el mismo físico");
    cierto(fis.length <= 10, "más de 10 físicos");
    cierto(mapa[3] && mapa[3].banco != null && mapa[4] && mapa[4].banco != null, "gp y tp deben ir al banco");
  } },
  { modulo: "ARMv7", nombre: "sin bl ni bx; el simulador rechaza escribir en pc", fn() {
    lanza(() => ensamblarARM(".text\n_start:\ne: bl e\n", "arm_mono"), /./, "bl");
    lanza(() => ensamblarARM(".text\n_start:\n bx lr\n", "arm_mono"), /./, "bx");
    for (const c of CASOS_CURSO) {
      const r = compilarTodo(c.codigo, "arm_mono", false);
      cierto(!/^\s*(bl|bx|blx)\b|^\s*\w+\s+pc\b/m.test(r.asm), `${c.id}: bl/bx o escritura en pc`);
    }
    const mapa = new Array(32).fill(null); mapa[10] = { fisico: 0 };
    const ej = ejecutar(ensamblarARM(".text\n_start:\n mov pc, r0\nfin: b fin\n", "arm_mono", { mapaRegs: mapa }), "", {});
    cierto(/pc/.test(ej.error || ""), "debería fallar: " + ej.error);
  } },
  /* ---------------- 9. Simulador ---------------- */
  { modulo: "Simulador", nombre: "límite de pasos ante un bucle infinito (3 ISAs)", fn() {
    for (const m of ["monociclo", "mips_mono", "arm_mono"]) {
      const r = compilarTodo("int x;\nint main(){ while (1) x++; return 0; }", m, false);
      const ej = ejecutar(r.prog, "", { maxPasos: 20000 });
      cierto(/bucle infinito/.test(ej.error || ""), `${m}: ${ej.error}`);
    }
  } },
  { modulo: "Simulador", nombre: "acceso a memoria desalineado o fuera de rango (3 ISAs)", fn() {
    const casos = { monociclo: ".text\n_start:\n addi a1, zero, 2\n lw a0, 0(a1)\nf: beq zero, zero, f\n",
      mips_mono: ".text\n_start:\n addiu $a1, $zero, 2\n lw $a0, 0($a1)\nf: beq $zero, $zero, f\n",
      arm_mono: ".text\n_start:\n mov r1, #2\n ldr r0, [r1]\nf: b f\n" };
    const mapa = new Array(32).fill(null); mapa[10] = { fisico: 0 };
    for (const [m, asm] of Object.entries(casos)) {
      const p = m === "monociclo" ? ensamblar(asm, m) : m === "mips_mono" ? ensamblarMIPS(asm, m) : ensamblarARM(asm, m, { mapaRegs: mapa });
      cierto(ejecutar(p, "", {}).error, `${m}: lw desalineado no dio error`);
    }
    const r = compilarTodo("int main(){ int *p = (int *)0x7FFFFFF0; return *p; }", "monociclo", false);
    cierto(ejecutar(r.prog, "", {}).error, "acceso fuera de la memoria no dio error");
  } },
  { modulo: "Simulador", nombre: "ciclos: monociclo = instrucciones; multiciclo = 5·L + 4·(S+R+I) + 3·B", fn() {
    for (const m of ["monociclo", "mips_mono", "arm_mono"]) {
      const ej = correrC(casoCurso("ej_05").codigo, m).ej;
      igual(ej.ciclos.ciclos, ej.pasos, `${m}: ciclos = pasos`);
    }
    for (const m of ["multiciclo", "mips_multi", "arm_multi"]) {
      const ej = correrC(casoCurso("ej_05").codigo, m).ej, cpi = ej.ciclos.ciclos / ej.pasos;
      cierto(cpi >= 3 && cpi <= 5, `${m}: CPI ${cpi}`);
    }
    const p = ensamblar(".data\nv: .word 7\n.text\n_start:\n lw a0, v(zero)\n sw a0, v(zero)\n add a0, a0, a0\n addi a0, a0, 1\nf: beq zero, zero, f\n", "multiciclo");
    igual(ejecutar(p, "", {}).ciclos.ciclos, 5 + 4 + 4 + 4 + 3, "RISC-V multiciclo");
  } },
  { modulo: "Simulador", nombre: "salida por ecall / syscall / svc igual en las 3 ISAs", fn() {
    const c = '#include <stdio.h>\nint main(){ int i; for (i = 1; i <= 3; i++) printf("%d:%c%s ", i * -7, \'a\' + i, "ok"); printf("%x\\n", 255); return 0; }';
    for (const m of MODOS_CURSO) igual(correrC(c, m, { ecall: true }).ej.salida, "-7:bok -14:cok -21:dok ff\n", m);
  } },
  /* ---------------- 10. Conversión RISC-V → MIPS32 → ARMv7 ---------------- */
  { modulo: "Conversión", nombre: "10 instrucciones tipo R × 196 pares de valores (6 modos)", fn() {
    let n = 0;
    for (const [op, f] of Object.entries(REF_R)) {
      const casos = [];
      for (const a of BORDES) for (const b of BORDES) casos.push({ asm: `${li("a1", a)}\n${li("a2", b)}\n    ${op} a0, a1, a2`, esperado: f(a | 0, b | 0), nota: `${a}, ${b}` });
      n += compararConReferencia(casos);
    }
    return `${n * MODOS_CURSO.length} resultados comparados`;
  } },
  { modulo: "Conversión", nombre: "9 instrucciones tipo I con inmediatos de borde (6 modos)", fn() {
    const imms = [0, 1, -1, 5, 2047, -2048, -4, 0x7F0], shamts = [0, 1, 5, 16, 31];
    let n = 0;
    for (const [op, f] of Object.entries(REF_I)) {
      const casos = [];
      for (const a of BORDES) for (const i of /^s(ll|rl|ra)i$/.test(op) ? shamts : imms) casos.push({ asm: `${li("a1", a)}\n    ${op} a0, a1, ${i}`, esperado: f(a | 0, i), nota: `${a}, ${i}` });
      n += compararConReferencia(casos);
    }
    return `${n * MODOS_CURSO.length} resultados comparados`;
  } },
  { modulo: "Conversión", nombre: "cargas y almacenamientos: lb lh lw lbu lhu sb sh sw (6 modos)", fn() {
    const datos = "    .word 0x80FF7F01\n    .word 0x12345678\n    .word 0\n    .word 0";
    const casos = [];
    for (let k = 0; k < 4; k++) {
      const b = [0x01, 0x7F, 0xFF, 0x80][k];
      casos.push({ asm: `    la a1, v\n    lb a0, ${k}(a1)`, esperado: b > 127 ? b - 256 : b, nota: `lb ${k}` });
      casos.push({ asm: `    la a1, v\n    lbu a0, ${k}(a1)`, esperado: b, nota: `lbu ${k}` });
    }
    casos.push({ asm: "    la a1, v\n    lh a0, 0(a1)", esperado: 0x7F01, nota: "lh 0" }, { asm: "    la a1, v\n    lh a0, 2(a1)", esperado: 0x80FF - 0x10000, nota: "lh 2" });
    casos.push({ asm: "    la a1, v\n    lhu a0, 2(a1)", esperado: 0x80FF, nota: "lhu 2" }, { asm: "    la a1, v\n    lw a0, 4(a1)", esperado: 0x12345678, nota: "lw 4" });
    casos.push({ asm: `    la a1, v\n${li("a2", -0x12345679)}\n    sw a2, 8(a1)\n    lw a0, 8(a1)`, esperado: -0x12345679, nota: "sw/lw" });
    casos.push({ asm: `    la a1, v\n${li("a2", 0x1ABCD)}\n    sh a2, 12(a1)\n    lw a0, 12(a1)`, esperado: 0xABCD, nota: "sh" });
    casos.push({ asm: `    la a1, v\n${li("a2", 0x2F1)}\n    sb a2, 13(a1)\n    sb a2, 15(a1)\n    lw a0, 12(a1)`, esperado: 0xF100F1CD | 0, nota: "sb" });
    return `${compararConReferencia(casos, datos) * MODOS_CURSO.length} resultados comparados`;
  } },
  { modulo: "Conversión", nombre: "6 saltos condicionales, tomados y no tomados (6 modos)", fn() {
    const pares = [[0, 0], [1, 2], [2, 1], [-1, 1], [1, -1], [-0x80000000, 0x7FFFFFFF], [0x7FFFFFFF, -0x80000000], [-1, -1]];
    const casos = []; let k = 0;
    for (const [op, f] of Object.entries(REF_B)) for (const [a, b] of pares) {
      const e = `__s${k++}`;
      casos.push({ asm: `${li("a1", a)}\n${li("a2", b)}\n    addi a0, zero, 1\n    ${op} a1, a2, ${e}\n    addi a0, zero, 0\n${e}:`, esperado: f(a | 0, b | 0) ? 1 : 0, nota: `${op} ${a}, ${b}` });
    }
    return `${compararConReferencia(casos) * MODOS_CURSO.length} resultados comparados`;
  } },
  { modulo: "Conversión", nombre: "10 programas C nuevos: mismo a0 y memoria en los 6 modos", fn() {
    for (const [nombre, codigo, esperado] of PROGRAMAS_CONVERSION) {
      try { igualEnSeisModos(codigo, esperado); } catch (e) { throw new Error(`${nombre}: ${e.message}`); }
    }
    return `${PROGRAMAS_CONVERSION.length} programas × 6 modos`;
  } },
  { modulo: "Conversión", nombre: "ejemplos del curso en los 6 modos (a0 y memoria)", fn() {
    for (const c of CASOS_CURSO) for (const m of MODOS_CURSO) verificarEjemplo(c.id, m);
    return "120 ejecuciones";
  } },
];

function ejecutarDiagnostico() {
  return DIAGNOSTICO.map((p, i) => {
    const t0 = performance.now();
    try { const extra = p.fn(); return { n: i + 1, modulo: p.modulo, nombre: p.nombre, ok: true, detalle: extra || "", ms: performance.now() - t0 }; }
    catch (e) { return { n: i + 1, modulo: p.modulo, nombre: p.nombre, ok: false, detalle: e.message, ms: performance.now() - t0 }; }
  });
}

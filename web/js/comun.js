"use strict";
/* =====================================================================
   COMÚN: errores, utilidades numéricas y sistema de tipos de C
   Lo usan todas las fases del compilador.
   ===================================================================== */

class ErrorCompilacion extends Error {
  constructor(fase, mensaje, linea, columna) {
    const nombre = { lexico: "Error léxico", sintactico: "Error sintáctico", semantico: "Error semántico",
      generacion: "Error de generación", ensamblado: "Error de ensamblado" }[fase];
    super(`[${nombre}] línea ${linea}${columna ? ", columna " + columna : ""}: ${mensaje}`);
    this.fase = fase; this.linea = linea; this.columna = columna; this.mensaje = mensaje;
  }
}

const a32 = v => Number(BigInt.asIntN(32, BigInt(Math.trunc(v))));
const u32 = v => Number(BigInt.asUintN(32, BigInt(Math.trunc(v))));
const cabe12 = v => v >= -2048 && v <= 2047;
const bytesCadena = s => [...new TextEncoder().encode(s)];     // UTF-8: los acentos ocupan 2 bytes
const byteConSigno = b => b > 127 ? b - 256 : b;
const esPotencia2 = n => n > 0 && (n & (n - 1)) === 0;
const log2 = n => Math.round(Math.log2(n));

/* Igual que repr() de Python: para comentarios legibles en el ensamblador */
const pyRepr = s => {
  const q = s.includes("'") && !s.includes('"') ? '"' : "'";
  return q + [...s].map(c => c === "\\" ? "\\\\" : c === "\n" ? "\\n" : c === "\t" ? "\\t" : c === "\r" ? "\\r" :
    c === q ? "\\" + q : c.charCodeAt(0) < 32 ? "\\x" + c.charCodeAt(0).toString(16).padStart(2, "0") : c).join("") + q;
};

/* ---------------------------------------------------------------------
   Tipos (modelo ILP32 de RISC-V: int, long y punteros de 4 bytes)
     {k:"int",   nombre, tam, alin, signo}     char short int long (+ unsigned)
     {k:"float", nombre, tam, alin}            float (4) y double (8)
     {k:"void"}
     {k:"ptr",   a}                            puntero a 'a'
     {k:"arr",   de, n}                        arreglo de n elementos (n null = sin tamaño)
     {k:"func",  ret, params, variadic}
     {k:"struct",union, tag, campos:[{nombre,tipo,desp}], tam, alin, completo}
   --------------------------------------------------------------------- */
const entero = (nombre, tam, signo) => Object.freeze({ k: "int", nombre, tam, alin: tam, signo });
const T = {
  char: entero("char", 1, true), uchar: entero("unsigned char", 1, false), schar: entero("signed char", 1, true),
  short: entero("short", 2, true), ushort: entero("unsigned short", 2, false),
  int: entero("int", 4, true), uint: entero("unsigned int", 4, false),
  long: entero("long", 4, true), ulong: entero("unsigned long", 4, false),
  float: Object.freeze({ k: "float", nombre: "float", tam: 4, alin: 4 }),
  double: Object.freeze({ k: "float", nombre: "double", tam: 8, alin: 8 }),
  void: Object.freeze({ k: "void", nombre: "void", tam: 1, alin: 1 }),
};
const tPtr = a => ({ k: "ptr", a, tam: 4, alin: 4 });
const tArr = (de, n) => ({ k: "arr", de, n, tam: n == null ? 0 : n * de.tam, alin: de.alin });
const tFunc = (ret, params, variadic = false) => ({ k: "func", ret, params, variadic, tam: 4, alin: 4 });

const esEntero = t => t.k === "int";
const esFlotante = t => t.k === "float";
const esAritmetico = t => t.k === "int" || t.k === "float";
const esPuntero = t => t.k === "ptr";
const esEscalar = t => esAritmetico(t) || esPuntero(t);
const esArreglo = t => t.k === "arr";
const esFuncion = t => t.k === "func";
const esStruct = t => t.k === "struct";
const esVoid = t => t.k === "void";
const esDouble = t => t.k === "float" && t.tam === 8;
const esCompleto = t => !(esVoid(t) || (esArreglo(t) && t.n == null) || (esStruct(t) && !t.completo));
const esChar = t => esEntero(t) && t.tam === 1;

function textoTipo(t) {
  switch (t.k) {
    case "int": case "float": case "void": return t.nombre;
    case "struct": return `${t.union ? "union" : "struct"} ${t.tag || "<anónima>"}`;
    case "ptr":
      if (esFuncion(t.a)) return `${textoTipo(t.a.ret)} (*)(${t.a.params.map(p => textoTipo(p.tipo)).join(", ")})`;
      if (esArreglo(t.a)) return `${textoTipo(t.a.de)} (*)[${t.a.n ?? ""}]`;
      return textoTipo(t.a) + " *";
    case "arr": {
      let dims = "", b = t;
      while (esArreglo(b)) { dims += `[${b.n ?? ""}]`; b = b.de; }
      return textoTipo(b) + dims;
    }
    case "func": return `${textoTipo(t.ret)} (${t.params.map(p => textoTipo(p.tipo)).join(", ")}${t.variadic ? ", ..." : ""})`;
  }
  return "?";
}

function mismoTipo(a, b) {
  if (a === b) return true;
  if (a.k !== b.k) return false;
  switch (a.k) {
    case "int": return a.tam === b.tam && a.signo === b.signo;
    case "float": return a.tam === b.tam;
    case "void": return true;
    case "ptr": return mismoTipo(a.a, b.a);
    case "arr": return mismoTipo(a.de, b.de) && (a.n == null || b.n == null || a.n === b.n);
    case "func": return mismoTipo(a.ret, b.ret) && a.params.length === b.params.length &&
      a.params.every((p, i) => mismoTipo(p.tipo, b.params[i].tipo)) && !!a.variadic === !!b.variadic;
    case "struct": return false;
  }
  return false;
}

/* Promoción entera: char y short se convierten a int en las expresiones */
const promover = t => esEntero(t) && t.tam < 4 ? T.int : t;

/* Conversiones aritméticas usuales (C99 6.3.1.8), con int y long de 32 bits */
function tipoComun(a, b) {
  if (esDouble(a) || esDouble(b)) return T.double;
  if (esFlotante(a) || esFlotante(b)) return T.float;
  const pa = promover(a), pb = promover(b);
  const largo = pa.nombre.includes("long") || pb.nombre.includes("long");
  if (!pa.signo || !pb.signo) return largo ? T.ulong : T.uint;
  return largo ? T.long : T.int;
}

/* Clase de registro donde vive un valor del tipo en el código generado */
function claseDe(t) {
  if (esEntero(t) || esPuntero(t)) return "i";
  if (esFlotante(t)) return t.tam === 8 ? "d" : "s";
  if (esStruct(t)) return "struct";
  return "void";
}

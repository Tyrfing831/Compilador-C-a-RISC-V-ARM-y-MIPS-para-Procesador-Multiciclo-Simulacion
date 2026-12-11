"use strict";
/* =====================================================================
   FASE 1: ANALIZADOR LÉXICO Y PREPROCESADOR
   Convierte el texto C en tokens. El preprocesador trabaja aquí mismo:
     #include <...>        se ignora (las funciones de biblioteca ya existen)
     #define N 10          constantes
     #define MAX(a,b) ...  macros con parámetros
     #undef, #if, #ifdef, #ifndef, #elif, #else, #endif, #error
   ===================================================================== */

const PALABRAS = {};
for (const p of ["int", "char", "void", "short", "long", "float", "double", "signed", "unsigned",
  "struct", "union", "enum", "typedef", "const", "volatile", "static", "extern", "auto", "register",
  "inline", "restrict", "sizeof", "if", "else", "while", "for", "do", "return", "break", "continue",
  "switch", "case", "default", "goto", "_Bool"]) PALABRAS[p] = p.toUpperCase().replace(/^_/, "");

const OPERADORES = {
  "...": "ELIPSIS", "<<=": "SHL_ASIG", ">>=": "SHR_ASIG",
  "->": "FLECHA", "==": "IGUAL", "!=": "DIFERENTE", "<=": "MENOR_IGUAL", ">=": "MAYOR_IGUAL",
  "&&": "AND", "||": "OR", "<<": "SHL", ">>": "SHR", "++": "INCREMENTO", "--": "DECREMENTO",
  "+=": "SUMA_ASIG", "-=": "RESTA_ASIG", "*=": "MULT_ASIG", "/=": "DIV_ASIG", "%=": "MOD_ASIG",
  "&=": "AND_BIT_ASIG", "|=": "OR_BIT_ASIG", "^=": "XOR_ASIG",
  "+": "SUMA", "-": "RESTA", "*": "MULT", "/": "DIV", "%": "MOD", "=": "ASIGNACION",
  "<": "MENOR", ">": "MAYOR", "!": "NOT", "&": "AND_BIT", "|": "OR_BIT", "^": "XOR", "~": "NOT_BIT",
  "(": "PAREN_IZQ", ")": "PAREN_DER", "{": "LLAVE_IZQ", "}": "LLAVE_DER", "[": "CORCH_IZQ",
  "]": "CORCH_DER", ";": "PUNTO_COMA", ",": "COMA", ":": "DOS_PUNTOS", "?": "INTERROGACION", ".": "PUNTO",
};
const ESCAPES = { n: 10, t: 9, r: 13, "0": 0, a: 7, b: 8, f: 12, v: 11, "\\": 92, "'": 39, '"': 34, "?": 63 };
const esDigito = c => c >= "0" && c <= "9";
const esLetra = c => /^[A-Za-z_]$/.test(c);
const esAlnum = c => /^[A-Za-z0-9_]$/.test(c);
const esHex = c => /^[0-9a-fA-F]$/.test(c);

/* Macros que dan los encabezados estándar */
const MACROS_PREDEFINIDAS = {
  NULL: "((void*)0)", EOF: "(-1)", stdin: "((FILE*)0)", stdout: "((FILE*)1)", stderr: "((FILE*)2)", RAND_MAX: "2147483647", CLOCKS_PER_SEC: "1000",
  SEEK_SET: "0", SEEK_CUR: "1", SEEK_END: "2", EXIT_SUCCESS: "0", EXIT_FAILURE: "1",
  INT_MAX: "2147483647", INT_MIN: "(-2147483647-1)", UINT_MAX: "4294967295U",
  CHAR_MAX: "127", CHAR_MIN: "(-128)", SHRT_MAX: "32767", SHRT_MIN: "(-32768)",
  LONG_MAX: "2147483647L", LONG_MIN: "(-2147483647L-1)",
};
const MACROS_STDBOOL = { bool: "_Bool", true: "1", false: "0" };

/* ---------- lector de tokens "crudos" (sin expandir macros) ---------- */
class LectorCrudo {
  constructor(codigo, pre) {          // pre: el preprocesador (null = sin directivas)
    this.c = codigo; this.pos = 0; this.linea = 1; this.col = 1; this.pre = pre;
  }
  act() { return this.pos < this.c.length ? this.c[this.pos] : ""; }
  sig(k = 1) { return this.pos + k < this.c.length ? this.c[this.pos + k] : ""; }
  av() { const ch = this.act(); this.pos++; if (ch === "\n") { this.linea++; this.col = 1; } else this.col++; return ch; }
  err(m, l = this.linea, c = this.col) { throw new ErrorCompilacion("lexico", m, l, c); }
  inicioDeLinea() { let i = this.pos - 1; while (i >= 0 && " \t".includes(this.c[i])) i--; return i < 0 || this.c[i] === "\n"; }

  saltarBlancos() {
    while (this.pos < this.c.length) {
      const ch = this.act();
      if (" \t\r\n\f\v".includes(ch)) this.av();
      else if (ch === "\\" && (this.sig() === "\n" || (this.sig() === "\r" && this.sig(2) === "\n"))) { this.av(); }
      else if (ch === "/" && this.sig() === "/") { while (this.act() !== "\n" && this.act() !== "") this.av(); }
      else if (ch === "/" && this.sig() === "*") {
        const l0 = this.linea, c0 = this.col; this.av(); this.av();
        while (!(this.act() === "*" && this.sig() === "/")) { if (this.act() === "") this.err("comentario de bloque sin cerrar", l0, c0); this.av(); }
        this.av(); this.av();
      } else break;
    }
  }
  /* Línea lógica completa (une las líneas que terminan en \) sin comentarios */
  restoDeLinea() {
    let s = "";
    while (this.pos < this.c.length && this.act() !== "\n") {
      if (this.act() === "\\" && (this.sig() === "\n" || this.sig() === "\r")) { this.av(); if (this.act() === "\r") this.av(); this.av(); s += " "; continue; }
      if (this.act() === "/" && this.sig() === "/") { while (this.act() !== "\n" && this.act() !== "") this.av(); break; }
      if (this.act() === "/" && this.sig() === "*") {
        this.av(); this.av();
        while (!(this.act() === "*" && this.sig() === "/") && this.act() !== "") this.av();
        this.av(); this.av(); s += " "; continue;
      }
      s += this.av();
    }
    return s;
  }

  escape() {
    this.av();                                     // la barra
    const e = this.act();
    if (e === "x") {
      this.av(); let h = "";
      while (esHex(this.act())) h += this.av();
      if (!h) this.err("secuencia \\x sin dígitos hexadecimales");
      return parseInt(h, 16) & 0xFF;
    }
    if (e >= "0" && e <= "7") {
      let o = ""; while (o.length < 3 && this.act() >= "0" && this.act() <= "7") o += this.av();
      return parseInt(o, 8) & 0xFF;
    }
    if (!(e in ESCAPES)) this.err(`secuencia de escape inválida '\\${e}'`);
    this.av(); return ESCAPES[e];
  }

  numero(l0, c0) {
    const ini = this.pos;
    let esFlot = false, valor;
    if (this.act() === "0" && (this.sig() === "x" || this.sig() === "X")) {
      this.av(); this.av();
      if (!esHex(this.act())) this.err("número hexadecimal sin dígitos", l0, c0);
      while (esHex(this.act())) this.av();
      valor = parseInt(this.c.slice(ini + 2, this.pos), 16);
    } else {
      while (esDigito(this.act())) this.av();
      if (this.act() === "." ) { esFlot = true; this.av(); while (esDigito(this.act())) this.av(); }
      if ((this.act() === "e" || this.act() === "E") &&
          (esDigito(this.sig()) || ((this.sig() === "+" || this.sig() === "-") && esDigito(this.sig(2))))) {
        esFlot = true; this.av(); if (this.act() === "+" || this.act() === "-") this.av();
        while (esDigito(this.act())) this.av();
      }
      const lex = this.c.slice(ini, this.pos);
      if (esFlot) valor = parseFloat(lex);
      else if (lex.length > 1 && lex[0] === "0") {
        if (/[89]/.test(lex)) this.err(`'${lex}' no es octal válido (empieza con 0 y tiene 8 o 9)`, l0, c0);
        valor = parseInt(lex, 8);
      } else valor = parseInt(lex, 10);
    }
    const lex = this.c.slice(ini, this.pos);
    let suf = "";
    while (esLetra(this.act()) || esDigito(this.act())) suf += this.av();
    const s = suf.toLowerCase();
    if (esFlot) {
      if (s === "f") return { tipo: "FLOT", valor, tipoNum: T.float, texto: lex + suf };
      if (s === "" || s === "l") return { tipo: "FLOT", valor, tipoNum: T.double, texto: lex + suf };
      this.err(`número mal formado '${lex}${suf}'`, l0, c0);
    }
    if (s.includes("ll")) this.err("long long (enteros de 64 bits) no está soportado; en RV32 'long' ya es de 32 bits", l0, c0);
    if (!["", "u", "l", "ul", "lu"].includes(s)) this.err(`número mal formado '${lex}${suf}'`, l0, c0);
    if (valor > 0xFFFFFFFF) this.err(`la constante ${lex} no cabe en 32 bits`, l0, c0);
    const sinSigno = s.includes("u");
    const largo = s.includes("l");
    let tipoNum;
    if (sinSigno) tipoNum = largo ? T.ulong : T.uint;
    else if (valor <= 0x7FFFFFFF) tipoNum = largo ? T.long : T.int;
    else if (/^0/.test(lex)) tipoNum = largo ? T.ulong : T.uint;        // hexadecimal u octal: unsigned
    else this.err(`la constante ${lex} no cabe en int (32 bits); agregue el sufijo U`, l0, c0);
    return { tipo: "NUM", valor, tipoNum, texto: lex + suf };
  }

  /* Siguiente token, o EOF. Procesa directivas y salta zonas desactivadas por #if */
  leer() {
    while (true) {
      this.saltarBlancos();
      const ch = this.act();
      if (ch === "") {
        if (this.pre && this.pre.condiciones.length) {
          const c = this.pre.condiciones[this.pre.condiciones.length - 1];
          this.err(`#${c.nombre} sin su #endif`, c.linea, 1);
        }
        return { tipo: "EOF", valor: "", linea: this.linea, columna: this.col };
      }
      if (ch === "#" && this.pre && this.inicioDeLinea()) {
        const l0 = this.linea; this.av();
        this.pre.directiva(this.restoDeLinea(), l0);
        continue;
      }
      if (this.pre && !this.pre.activo()) { this.restoDeLinea(); continue; }
      const l0 = this.linea, c0 = this.col;
      const t = this.token(l0, c0);
      t.linea = l0; t.columna = c0;
      return t;
    }
  }

  token(l0, c0) {
    const ch = this.act();
    if (esDigito(ch) || (ch === "." && esDigito(this.sig()))) return this.numero(l0, c0);
    if (esLetra(ch)) {
      const ini = this.pos; while (esAlnum(this.act())) this.av();
      const lex = this.c.slice(ini, this.pos);
      return { tipo: PALABRAS[lex] || "ID", valor: lex };
    }
    if (ch === '"') {
      this.av(); const bytes = [];
      while (this.act() !== '"') {
        const d = this.act();
        if (d === "" || d === "\n") this.err("cadena sin cerrar", l0, c0);
        if (d === "\\") bytes.push(this.escape());
        else { const cp = this.c.codePointAt(this.pos); const s = String.fromCodePoint(cp); for (let k = 0; k < s.length; k++) this.av(); bytes.push(...bytesCadena(s)); }
      }
      this.av();
      return { tipo: "CADENA", valor: bytes };          // la cadena se guarda como bytes UTF-8
    }
    if (ch === "'") {
      this.av(); const d = this.act();
      if (d === "'" || d === "\n" || d === "") this.err("literal de carácter vacío o sin cerrar", l0, c0);
      let v;
      if (d === "\\") v = this.escape();
      else {
        const cp = this.c.codePointAt(this.pos);
        if (cp > 127) this.err(`'${String.fromCodePoint(cp)}' no es un carácter ASCII; un char ocupa 1 byte (use una cadena "${String.fromCodePoint(cp)}" para texto con acentos)`, l0, c0);
        this.av(); v = cp;
      }
      if (this.act() !== "'") this.err("literal de carácter sin cerrar o con más de un carácter", l0, c0);
      this.av();
      return { tipo: "CARACTER", valor: v };
    }
    for (const largo of [3, 2, 1]) {
      const op = this.c.substr(this.pos, largo);
      if (op.length === largo && op in OPERADORES) {
        for (let i = 0; i < largo; i++) this.av();
        return { tipo: OPERADORES[op], valor: op };
      }
    }
    if (ch === "#") this.err("'#' fuera de una directiva (los operadores # y ## de macros no están soportados)", l0, c0);
    this.err(`carácter no reconocido '${ch}'`, l0, c0);
  }
}

/* ---------- preprocesador: directivas y expansión de macros ---------- */
class Preprocesador {
  constructor(codigo) {
    this.macros = new Map();
    this.condiciones = [];
    for (const [n, v] of Object.entries(MACROS_PREDEFINIDAS)) this.definir(n, null, v, 0);
    this.lector = new LectorCrudo(codigo, this);
    this.pendientes = [];
  }
  activo() { return this.condiciones.every(c => c.activo); }
  err(m, l) { throw new ErrorCompilacion("lexico", m, l, 1); }
  tokensDe(texto, linea) {
    const lx = new LectorCrudo(texto, null), out = [];
    try { for (let t = lx.leer(); t.tipo !== "EOF"; t = lx.leer()) { t.linea = linea; out.push(t); } }
    catch (e) { if (e instanceof ErrorCompilacion) this.err(e.mensaje, linea); throw e; }
    return out;
  }
  definir(nombre, params, cuerpoTexto, linea) {
    this.macros.set(nombre, { params, cuerpo: this.tokensDe(cuerpoTexto, linea) });
  }

  directiva(texto, linea) {
    const m = /^\s*([A-Za-z_]*)\s*([\s\S]*)$/.exec(texto);
    const nombre = m[1], resto = m[2].trim();
    const cond = ["if", "ifdef", "ifndef", "elif", "else", "endif"];
    if (cond.includes(nombre)) return this.condicional(nombre, resto, linea);
    if (!this.activo()) return;
    switch (nombre) {
      case "": case "pragma": case "line": return;
      case "include": {
        if (/^"/.test(resto)) this.err(`no se pueden incluir archivos propios (${resto}); escriba todo el programa en un solo archivo`, linea);
        if (/stdbool\.h/.test(resto)) for (const [n, v] of Object.entries(MACROS_STDBOOL)) this.definir(n, null, v, linea);
        return;
      }
      case "define": {
        const md = /^([A-Za-z_]\w*)(\(([^)]*)\))?([\s\S]*)$/.exec(resto);
        if (!md) this.err("#define necesita un nombre", linea);
        let params = null;
        if (md[2] !== undefined) {                       // NOMBRE( pegado: macro con parámetros
          params = md[3].trim() === "" ? [] : md[3].split(",").map(p => p.trim());
          for (const p of params) {
            if (p === "...") this.err("las macros con número variable de argumentos (...) no están soportadas", linea);
            if (!/^[A-Za-z_]\w*$/.test(p)) this.err(`parámetro de macro inválido '${p}'`, linea);
          }
        }
        this.definir(md[1], params, md[4] || "", linea);
        return;
      }
      case "undef": this.macros.delete(resto.split(/\s/)[0]); return;
      case "error": this.err(`#error ${resto}`, linea);
    }
    this.err(`directiva de preprocesador no soportada: #${nombre}`, linea);
  }

  condicional(nombre, resto, linea) {
    const pila = this.condiciones, tope = pila[pila.length - 1];
    if (nombre === "if" || nombre === "ifdef" || nombre === "ifndef") {
      if (!this.activo()) { pila.push({ activo: false, tomado: true, padre: false, nombre, linea }); return; }
      let v;
      if (nombre === "if") v = this.evaluar(resto, linea);
      else {
        const id = resto.split(/\s/)[0];
        if (!id) this.err(`#${nombre} necesita un nombre`, linea);
        v = this.macros.has(id) === (nombre === "ifdef");
      }
      pila.push({ activo: v, tomado: v, padre: true, nombre, linea });
      return;
    }
    if (!tope) this.err(`#${nombre} sin un #if previo`, linea);
    if (nombre === "elif") {
      if (tope.enElse) this.err("#elif después de #else", linea);
      if (!tope.padre || tope.tomado) tope.activo = false;
      else { tope.activo = this.evaluar(resto, linea); tope.tomado = tope.activo; }
    } else if (nombre === "else") {
      if (tope.enElse) this.err("#else repetido", linea);
      tope.activo = tope.padre && !tope.tomado; tope.tomado = true; tope.enElse = true;
    } else pila.pop();
  }

  /* Expresión de #if: defined(X), constantes y macros; los nombres desconocidos valen 0 */
  evaluar(texto, linea) {
    let toks = this.tokensDe(texto, linea), r = [];
    for (let i = 0; i < toks.length; i++) {
      if (toks[i].tipo === "ID" && toks[i].valor === "defined") {
        let j = i + 1, par = false;
        if (toks[j] && toks[j].tipo === "PAREN_IZQ") { par = true; j++; }
        const id = toks[j];
        if (!id || (id.tipo !== "ID" && !PALABRAS[id.valor])) this.err("defined necesita un nombre", linea);
        if (par) { j++; if (!toks[j] || toks[j].tipo !== "PAREN_DER") this.err("falta ')' en defined(...)", linea); }
        r.push({ tipo: "NUM", valor: this.macros.has(id.valor) ? 1 : 0, linea });
        i = j;
      } else r.push(toks[i]);
    }
    toks = this.expandirLista(r).map(t => t.tipo === "ID" || PALABRAS[t.valor] ? { tipo: "NUM", valor: 0 } : t);
    let p = 0;
    const ver = () => toks[p] || { tipo: "EOF" };
    const es = (...ts) => ts.includes(ver().tipo);
    const fallo = () => this.err(`expresión de #if inválida: ${texto}`, linea);
    const prim = () => {
      const t = toks[p++] || fallo();
      if (t.tipo === "NUM" || t.tipo === "CARACTER") return t.valor;
      if (t.tipo === "PAREN_IZQ") { const v = cond(); if (!es("PAREN_DER")) fallo(); p++; return v; }
      if (t.tipo === "NOT") return +!prim();
      if (t.tipo === "RESTA") return -prim();
      if (t.tipo === "SUMA") return prim();
      if (t.tipo === "NOT_BIT") return ~prim();
      return fallo();
    };
    const niveles = [["OR"], ["AND"], ["OR_BIT"], ["XOR"], ["AND_BIT"], ["IGUAL", "DIFERENTE"],
      ["MENOR", "MAYOR", "MENOR_IGUAL", "MAYOR_IGUAL"], ["SHL", "SHR"], ["SUMA", "RESTA"], ["MULT", "DIV", "MOD"]];
    const ops = { OR: (a, b) => +(a || b), AND: (a, b) => +(a && b), OR_BIT: (a, b) => a | b, XOR: (a, b) => a ^ b,
      AND_BIT: (a, b) => a & b, IGUAL: (a, b) => +(a === b), DIFERENTE: (a, b) => +(a !== b), MENOR: (a, b) => +(a < b),
      MAYOR: (a, b) => +(a > b), MENOR_IGUAL: (a, b) => +(a <= b), MAYOR_IGUAL: (a, b) => +(a >= b),
      SHL: (a, b) => a << b, SHR: (a, b) => a >> b, SUMA: (a, b) => a + b, RESTA: (a, b) => a - b,
      MULT: (a, b) => a * b, DIV: (a, b) => b ? Math.trunc(a / b) : fallo(), MOD: (a, b) => b ? a % b : fallo() };
    const bin = n => {
      if (n === niveles.length) return prim();
      let v = bin(n + 1);
      while (es(...niveles[n])) { const op = toks[p++].tipo; v = ops[op](v, bin(n + 1)); }
      return v;
    };
    const cond = () => {
      const c = bin(0);
      if (!es("INTERROGACION")) return c;
      p++; const a = cond(); if (!es("DOS_PUNTOS")) fallo(); p++; const b = cond();
      return c ? a : b;
    };
    const v = cond();
    if (p < toks.length) fallo();
    return v !== 0;
  }

  /* ---- expansión ---- */
  crudo(fuente) {
    if (fuente.pendientes.length) return fuente.pendientes.shift();
    return fuente.lector ? fuente.lector.leer() : { tipo: "EOF", valor: "" };
  }
  expandirLista(tokens) {
    const fuente = { pendientes: tokens.slice(), lector: null }, out = [];
    for (let t = this.siguiente(fuente); t.tipo !== "EOF"; t = this.siguiente(fuente)) out.push(t);
    return out;
  }
  /* Siguiente token ya expandido de la fuente (texto o lista) */
  siguiente(fuente) {
    while (true) {
      const t = this.crudo(fuente);
      if (t.tipo !== "ID" || !this.macros.has(t.valor) || (t.oculto && t.oculto.has(t.valor))) return t;
      const m = this.macros.get(t.valor);
      const oculto = new Set(t.oculto || []); oculto.add(t.valor);
      const copia = x => Object.assign({}, x, { linea: t.linea, columna: t.columna, oculto: new Set([...(x.oculto || []), ...oculto]) });
      if (m.params === null) { fuente.pendientes.unshift(...m.cuerpo.map(copia)); continue; }
      const n = this.crudo(fuente);
      if (n.tipo !== "PAREN_IZQ") { fuente.pendientes.unshift(n); return t; }
      // recoger argumentos hasta el ')' que cierra
      const args = [[]]; let nivel = 0;
      while (true) {
        const a = this.crudo(fuente);
        if (a.tipo === "EOF") throw new ErrorCompilacion("lexico", `faltan ')' en el uso de la macro ${t.valor}`, t.linea, t.columna);
        if (a.tipo === "PAREN_IZQ") nivel++;
        else if (a.tipo === "PAREN_DER") { if (nivel === 0) break; nivel--; }
        else if (a.tipo === "COMA" && nivel === 0) { args.push([]); continue; }
        args[args.length - 1].push(a);
      }
      if (m.params.length === 0 && args.length === 1 && args[0].length === 0) args.pop();
      if (args.length !== m.params.length)
        throw new ErrorCompilacion("lexico", `la macro ${t.valor} espera ${m.params.length} argumento(s), recibió ${args.length}`, t.linea, t.columna);
      const expandidos = args.map(a => this.expandirLista(a));
      const cuerpo = [];
      for (const c of m.cuerpo) {
        const k = c.tipo === "ID" ? m.params.indexOf(c.valor) : -1;
        if (k >= 0) cuerpo.push(...expandidos[k].map(x => Object.assign({}, x, { linea: t.linea, columna: t.columna })));
        else cuerpo.push(copia(c));
      }
      fuente.pendientes.unshift(...cuerpo);
    }
  }
}

function tokenizar(codigo) {
  const pre = new Preprocesador(codigo);
  const fuente = { pendientes: [], lector: pre.lector }, toks = [];
  while (true) {
    const t = pre.siguiente(fuente);
    toks.push(t);
    if (t.tipo === "EOF") break;
  }
  return toks;
}

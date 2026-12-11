"use strict";
/* =====================================================================
   FASE 3: ANALIZADOR SEMÁNTICO
   - Resuelve los tipos (punteros, arreglos, struct/union, enum, typedef).
   - Tabla de símbolos con ámbitos; declarar antes de usar (como en C).
   - Anota cada expresión con su tipo y si es valor-l, e inserta nodos
     explícitos de conversión (Conv) y de decaimiento arreglo→puntero (Decay).
   - Valida printf/scanf y declara al vuelo las funciones de biblioteca.
   - Normaliza los inicializadores (con elisión de llaves) para el generador.
   ===================================================================== */
const T_ERROR = Object.freeze({ k: "error", nombre: "<error>", tam: 4, alin: 4 });
const esError = t => t.k === "error";
const charP = tPtr(T.char), voidP = tPtr(T.void);
const P = (...tipos) => tipos.map(tipo => ({ tipo }));

/* Funciones de biblioteca disponibles sin escribirlas (las implementa el runtime en ensamblador) */
const BIBLIOTECA = {
  printf: { tipo: tFunc(T.int, P(charP), true), especial: "printf" },
  scanf: { tipo: tFunc(T.int, P(charP), true), especial: "scanf" },
  putchar: { tipo: tFunc(T.int, P(T.int)) }, getchar: { tipo: tFunc(T.int, []) }, puts: { tipo: tFunc(T.int, P(charP)) },
  strlen: { tipo: tFunc(T.uint, P(charP)) }, strcpy: { tipo: tFunc(charP, P(charP, charP)) },
  strncpy: { tipo: tFunc(charP, P(charP, charP, T.uint)) }, strcat: { tipo: tFunc(charP, P(charP, charP)) },
  strncat: { tipo: tFunc(charP, P(charP, charP, T.uint)) },
  strcmp: { tipo: tFunc(T.int, P(charP, charP)) }, strncmp: { tipo: tFunc(T.int, P(charP, charP, T.uint)) },
  strchr: { tipo: tFunc(charP, P(charP, T.int)) },
  memset: { tipo: tFunc(voidP, P(voidP, T.int, T.uint)) }, memcpy: { tipo: tFunc(voidP, P(voidP, voidP, T.uint)) },
  toupper: { tipo: tFunc(T.int, P(T.int)) }, tolower: { tipo: tFunc(T.int, P(T.int)) },
  isdigit: { tipo: tFunc(T.int, P(T.int)) }, isalpha: { tipo: tFunc(T.int, P(T.int)) },
  isalnum: { tipo: tFunc(T.int, P(T.int)) }, isspace: { tipo: tFunc(T.int, P(T.int)) },
  isupper: { tipo: tFunc(T.int, P(T.int)) }, islower: { tipo: tFunc(T.int, P(T.int)) },
  ispunct: { tipo: tFunc(T.int, P(T.int)) },
  abs: { tipo: tFunc(T.int, P(T.int)) }, atoi: { tipo: tFunc(T.int, P(charP)) },
  malloc: { tipo: tFunc(voidP, P(T.uint)) }, calloc: { tipo: tFunc(voidP, P(T.uint, T.uint)) },
  realloc: { tipo: tFunc(voidP, P(voidP, T.uint)) }, free: { tipo: tFunc(T.void, P(voidP)) },
  rand: { tipo: tFunc(T.int, []) }, srand: { tipo: tFunc(T.void, P(T.uint)) },
  time: { tipo: tFunc(T.long, P(tPtr(T.long))) }, clock: { tipo: tFunc(T.long, []) },
  exit: { tipo: tFunc(T.void, P(T.int)) },
  // math.h
  sqrt: { tipo: tFunc(T.double, P(T.double)) }, fabs: { tipo: tFunc(T.double, P(T.double)) },
  floor: { tipo: tFunc(T.double, P(T.double)) }, ceil: { tipo: tFunc(T.double, P(T.double)) },
  round: { tipo: tFunc(T.double, P(T.double)) }, trunc: { tipo: tFunc(T.double, P(T.double)) },
  pow: { tipo: tFunc(T.double, P(T.double, T.double)) }, exp: { tipo: tFunc(T.double, P(T.double)) },
  log: { tipo: tFunc(T.double, P(T.double)) }, log10: { tipo: tFunc(T.double, P(T.double)) },
  // stdio.h: archivos
  fopen: { tipo: tFunc(tPtr(null), P(charP, charP)), archivo: true }, fclose: { tipo: tFunc(T.int, P(tPtr(null))), archivo: true },
  fprintf: { tipo: tFunc(T.int, P(tPtr(null), charP), true), especial: "fprintf" },
  fputs: { tipo: tFunc(T.int, P(charP, tPtr(null))) }, fputc: { tipo: tFunc(T.int, P(T.int, tPtr(null))) },
  fgetc: { tipo: tFunc(T.int, P(tPtr(null))) }, fgets: { tipo: tFunc(charP, P(charP, T.int, tPtr(null))) },
  fread: { tipo: tFunc(T.uint, P(voidP, T.uint, T.uint, tPtr(null))) }, fwrite: { tipo: tFunc(T.uint, P(voidP, T.uint, T.uint, tPtr(null))) },
  fseek: { tipo: tFunc(T.int, P(tPtr(null), T.long, T.int)) }, ftell: { tipo: tFunc(T.long, P(tPtr(null))) },
  rewind: { tipo: tFunc(T.void, P(tPtr(null))) }, feof: { tipo: tFunc(T.int, P(tPtr(null))) },
  rename: { tipo: tFunc(T.int, P(charP, charP)) }, remove: { tipo: tFunc(T.int, P(charP)) },
  // time.h
  ctime: { tipo: tFunc(charP, P(tPtr(T.long))) },
};
/* FILE es un struct opaco: los punteros FILE * de la biblioteca apuntan a él */
const T_FILE = { k: "struct", union: false, tag: "_FILE", campos: null, tam: 0, alin: 4, completo: false };
for (const b of Object.values(BIBLIOTECA)) {
  const fix = t => (t.k === "ptr" && t.a === null ? tPtr(T_FILE) : t);
  b.tipo = tFunc(fix(b.tipo.ret), b.tipo.params.map(p => ({ tipo: fix(p.tipo) })), b.tipo.variadic);
}
/* Nombres de tipo que traen los encabezados estándar */
const TYPEDEFS_ESTANDAR = { size_t: T.uint, ptrdiff_t: T.int, time_t: T.long, clock_t: T.long,
  int8_t: T.schar, uint8_t: T.uchar, int16_t: T.short, uint16_t: T.ushort, int32_t: T.int, uint32_t: T.uint };

class Ambito {
  constructor(padre, nombre) { this.padre = padre; this.nombre = nombre; this.nombres = new Map(); this.tags = new Map(); }
  buscar(n) { for (let a = this; a; a = a.padre) if (a.nombres.has(n)) return a.nombres.get(n); return null; }
  buscarTag(n) { for (let a = this; a; a = a.padre) if (a.tags.has(n)) return a.tags.get(n); return null; }
}
const Simbolo = (nombre, cat, tipo, linea, extra = {}) =>
  Object.assign({ nombre, cat, tipo, linea, usado: false, almacen: null, desp: null }, extra);

class AnalizadorSemantico {
  constructor() {
    this.global = new Ambito(null, "global"); this.actual = this.global;
    this.errores = []; this.advertencias = []; this.funcion = null; this.bucles = 0; this.switches = 0;
    this.globales = []; this.funciones = []; this.contStatic = 0; this.ambitos = [this.global];
    for (const [n, t] of Object.entries(TYPEDEFS_ESTANDAR)) this.global.nombres.set(n, Simbolo(n, "typedef", t, 0));
    this.global.nombres.set("FILE", Simbolo("FILE", "typedef", T_FILE, 0));
  }
  error(linea, m) { this.errores.push({ linea, texto: `[Error semántico] línea ${linea}: ${m}` }); }
  adv(linea, m) { this.advertencias.push({ linea, texto: `[Advertencia] línea ${linea}: ${m}` }); }
  entrar(nombre) { this.actual = new Ambito(this.actual, nombre); this.ambitos.push(this.actual); }
  salir() {
    for (const s of this.actual.nombres.values())
      if (s.cat === "var" && !s.usado && s.almacen !== "param") this.adv(s.linea, `la variable '${s.nombre}' se declaró pero no se usa`);
    this.actual = this.actual.padre;
  }

  /* ======================= programa ======================= */
  analizar(prog) {
    for (const d of prog.declaraciones) d.k === "FuncionDef" ? this.funcionDef(d) : this.declaracion(d, true);
    const main = this.global.nombres.get("main");
    if (!main || main.cat !== "func" || !main.definida) this.errores.push({ linea: 0, texto: "[Error semántico] el programa no define la función 'int main()'" });
    else if (!esEntero(main.tipo.ret)) this.error(main.linea, "'main' debe devolver int");
    for (const s of this.global.nombres.values()) {
      if (s.cat === "func" && !s.definida && !s.biblioteca && s.usado) this.error(s.linea, `la función '${s.nombre}' se declaró y se usa, pero nunca se define`);
      if (s.cat === "var" && !s.usado && s.almacen === "global") this.adv(s.linea, `la variable global '${s.nombre}' no se usa`);
    }
    prog.globales = this.globales; prog.funciones = this.funciones;
    prog.biblioteca = [...this.global.nombres.values()].filter(s => s.cat === "func" && s.biblioteca && s.usado).map(s => s.nombre);
    return this.errores.length === 0;
  }

  /* ======================= tipos ======================= */
  tipoBase(esp) {
    if (esp.struct) return this.resolverStruct(esp.struct);
    if (esp.enumer) { this.resolverEnum(esp.enumer); return T.int; }
    if (esp.typedef) { const s = this.actual.buscar(esp.typedef); return s && s.cat === "typedef" ? s.tipo : T_ERROR; }
    const c = {}; for (const w of esp.palabras) c[w] = (c[w] || 0) + 1;
    const mal = () => { this.error(esp.linea, `combinación de tipos inválida: '${esp.palabras.join(" ")}'`); return T_ERROR; };
    const n = esp.palabras.length, u = !!c.unsigned, s = !!c.signed;
    if (u && s) return mal();
    if (c.void) return n === 1 ? T.void : mal();
    if (c._Bool) return n === 1 ? T.int : mal();
    if (c.float) return n === 1 ? T.float : mal();
    if (c.double) {
      if (c.long === 1 && n === 2) { this.adv(esp.linea, "long double se trata como double (64 bits)"); return T.double; }
      return n === 1 ? T.double : mal();
    }
    if (c.char) return n === 1 + u + s ? (u ? T.uchar : s ? T.schar : T.char) : mal();
    if (c.long >= 2) { this.error(esp.linea, "long long (enteros de 64 bits) no está soportado; en RV32 'long' ya es de 32 bits"); return T_ERROR; }
    if (c.short) return n === 1 + u + s + (c.int || 0) ? (u ? T.ushort : T.short) : mal();
    if (c.long) return n === 1 + u + s + (c.int || 0) ? (u ? T.ulong : T.long) : mal();
    if (n === (c.int || 0) + u + s && (c.int || 0) <= 1) return u ? T.uint : T.int;
    return mal();
  }
  tipoDe(esp, deriv, linea) { return this.derivar(this.tipoBase(esp), deriv, linea); }
  derivar(t, deriv, linea) {
    for (const d of deriv) {
      if (esError(t)) return t;
      if (d.k === "ptr") t = tPtr(t);
      else if (d.k === "arr") {
        if (esFuncion(t)) { this.error(linea, "no puede haber arreglos de funciones"); return T_ERROR; }
        if (!esCompleto(t)) { this.error(linea, `arreglo de un tipo incompleto (${textoTipo(t)})`); return T_ERROR; }
        let n = null;
        if (d.tam) {
          const c = this.constEntera(d.tam, "el tamaño de un arreglo");
          if (c !== null && c <= 0) this.error(linea, "el tamaño de un arreglo debe ser mayor que 0");
          n = c === null || c <= 0 ? 1 : c;
        }
        t = tArr(t, n);
      } else {
        if (esArreglo(t) || esFuncion(t)) { this.error(linea, "una función no puede devolver un arreglo ni una función"); return T_ERROR; }
        const params = d.params.map(p => {
          let pt = this.tipoDe(p.esp, p.deriv, p.linea);
          if (esVoid(pt)) { this.error(p.linea, "un parámetro no puede ser de tipo void"); pt = T_ERROR; }
          return { tipo: this.ajustarParam(pt), nombre: p.nombre, linea: p.linea };
        });
        t = tFunc(t, params, d.variadic);
      }
    }
    return t;
  }
  ajustarParam(t) { return esArreglo(t) ? tPtr(t.de) : esFuncion(t) ? tPtr(t) : t; }

  resolverStruct(spec) {
    const tipoTag = spec.union ? "union" : "struct";
    if (spec.miembros) {
      let st = spec.tag ? this.actual.tags.get(spec.tag) : null;
      if (st && st.completo) { this.error(spec.linea, `${tipoTag} ${spec.tag} ya fue definida`); return st; }
      if (!st || st.k !== "struct") st = { k: "struct", union: spec.union, tag: spec.tag, campos: null, tam: 0, alin: 1, completo: false };
      if (spec.tag) this.actual.tags.set(spec.tag, st);
      const campos = [];
      for (const m of spec.miembros) {
        const base = this.tipoBase(m.esp);
        for (const d of m.decls) {
          const t = this.derivar(base, d.deriv, d.linea);
          if (!esError(t) && (!esCompleto(t) || esFuncion(t))) this.error(d.linea, `el campo '${d.nombre}' tiene un tipo incompleto (${textoTipo(t)})`);
          if (d.nombre && campos.some(c => c.nombre === d.nombre)) this.error(d.linea, `campo '${d.nombre}' repetido`);
          const campo = { nombre: d.nombre, tipo: t };
          if (d.bits) {                                       // campo de bits: tipo entero y ancho constante
            const ancho = this.constEntera(d.bits, "el ancho de un campo de bits");
            if (!esError(t) && !esEntero(t)) this.error(d.linea, `el campo de bits '${d.nombre || ""}' debe ser entero, no ${textoTipo(t)}`);
            else if (ancho !== null && (ancho < 0 || ancho > t.tam * 8)) this.error(d.linea, `el ancho ${ancho} no cabe en ${textoTipo(t)} (${t.tam * 8} bits)`);
            else if (ancho === 0 && d.nombre) this.error(d.linea, `el campo de bits '${d.nombre}' no puede tener ancho 0`);
            campo.bits = ancho === null ? 1 : ancho;
          } else if (!d.nombre) continue;
          campos.push(campo);
        }
      }
      /* Distribución: los campos de bits se empacan en unidades del tamaño de su tipo
         (como GCC); un campo que no cabe, o ': 0', empieza una unidad nueva. */
      let desp = 0, tam = 0, alin = 1, unidad = null;
      for (const c of campos) {
        const a = c.tipo.alin || 1;
        if (spec.union) { c.desp = 0; if (c.bits !== undefined) c.bitpos = 0; tam = Math.max(tam, c.tipo.tam); alin = Math.max(alin, a); continue; }
        if (c.bits !== undefined) {
          if (c.bits === 0) { unidad = null; continue; }
          if (!unidad || unidad.tam !== c.tipo.tam || unidad.usados + c.bits > c.tipo.tam * 8) {
            desp = Math.ceil(desp / a) * a;
            unidad = { desp, tam: c.tipo.tam, usados: 0 };
            desp += c.tipo.tam;
          }
          c.desp = unidad.desp; c.bitpos = unidad.usados; unidad.usados += c.bits;
          alin = Math.max(alin, a); tam = desp;
          continue;
        }
        unidad = null; alin = Math.max(alin, a);
        desp = Math.ceil(desp / a) * a; c.desp = desp; desp += c.tipo.tam; tam = desp;
      }
      for (let i = campos.length - 1; i >= 0; i--) if (!campos[i].nombre) campos.splice(i, 1);   // el relleno sin nombre no es accesible
      st.campos = campos; st.alin = alin; st.tam = Math.max(alin, Math.ceil(tam / alin) * alin); st.completo = true;
      return st;
    }
    let st = this.actual.buscarTag(spec.tag);
    if (st && st.k === "struct" && st.union === spec.union) return st;
    if (st) { this.error(spec.linea, `'${spec.tag}' ya se usó con otro tipo de etiqueta`); return T_ERROR; }
    st = { k: "struct", union: spec.union, tag: spec.tag, campos: null, tam: 0, alin: 4, completo: false };
    this.actual.tags.set(spec.tag, st);
    return st;
  }
  resolverEnum(spec) {
    if (spec.tag) this.actual.tags.set(spec.tag, { k: "enum" });
    if (!spec.valores) return;
    let v = 0;
    for (const e of spec.valores) {
      if (e.expr) { const c = this.constEntera(e.expr, `el valor de ${e.nombre}`); if (c !== null) v = c; }
      if (this.actual.nombres.has(e.nombre)) this.error(e.linea, `'${e.nombre}' ya fue declarado en este ámbito`);
      else this.actual.nombres.set(e.nombre, Simbolo(e.nombre, "enumconst", T.int, e.linea, { valor: v, usado: true }));
      v = a32(v + 1);
    }
  }

  /* ======================= declaraciones ======================= */
  declaracion(n, esGlobal) {
    n.vars = [];
    const base = this.tipoBase(n.esp);        // una sola vez: registra struct/enum aunque no haya variables
    const almacen = n.esp.almacen;
    for (const d of n.decls) {
      let t = this.derivar(base, d.deriv, d.linea);
      if (almacen === "typedef") {
        if (this.actual.nombres.has(d.nombre) && this.actual.nombres.get(d.nombre).cat !== "typedef") this.error(d.linea, `'${d.nombre}' ya fue declarado`);
        this.actual.nombres.set(d.nombre, Simbolo(d.nombre, "typedef", t, d.linea));
        if (d.init) this.error(d.linea, "un typedef no lleva inicializador");
        continue;
      }
      if (esFuncion(t)) { this.declararFuncion(d.nombre, t, d.linea, false); if (d.init) this.error(d.linea, `la función '${d.nombre}' no puede inicializarse`); continue; }
      if (esVoid(t)) { this.error(d.linea, `la variable '${d.nombre}' no puede ser void`); t = T_ERROR; }
      let init = null;
      if (d.init) {
        if (almacen === "extern") this.error(d.linea, "una declaración extern no lleva inicializador");
        init = this.normInit(t, d.init, d.linea);
        t = init.tipo;
      }
      if (!esError(t) && !esCompleto(t) && almacen !== "extern")
        this.error(d.linea, esArreglo(t) ? `el arreglo '${d.nombre}' necesita un tamaño o un inicializador` : `'${d.nombre}' tiene un tipo incompleto (${textoTipo(t)})`);
      const estatico = esGlobal || almacen === "static";
      let sim;
      if (almacen === "extern" && !esGlobal) {
        sim = this.global.nombres.get(d.nombre) || Simbolo(d.nombre, "var", t, d.linea, { almacen: "global", etiqueta: "g_" + d.nombre });
        if (!this.global.nombres.has(d.nombre)) { this.global.nombres.set(d.nombre, sim); this.globales.push(sim); }
        this.actual.nombres.set(d.nombre, sim);
        continue;
      }
      const previo = this.actual.nombres.get(d.nombre);
      if (previo && esGlobal && previo.cat === "var" && (previo.extern || almacen === "extern") && (mismoTipo(previo.tipo, t) || esError(t))) {
        if (almacen !== "extern") { previo.extern = false; if (init) previo.init = init; previo.tipo = t; }
        n.vars.push({ sim: previo, init });
        continue;
      }
      if (previo) { this.error(d.linea, `'${d.nombre}' ya fue declarado en este ámbito (línea ${previo.linea})`); continue; }
      if (estatico) {
        const etiqueta = esGlobal ? "g_" + d.nombre : `s_${this.funcion.sim.nombre}_${d.nombre}_${++this.contStatic}`;
        sim = Simbolo(d.nombre, "var", t, d.linea, { almacen: esGlobal ? "global" : "static", etiqueta, init, extern: almacen === "extern" });
        if (init) this.chequearInitConstante(init, d.nombre);
        this.globales.push(sim);
      } else {
        sim = Simbolo(d.nombre, "var", t, d.linea, { almacen: "local" });
        this.funcion.locales.push(sim);
      }
      this.actual.nombres.set(d.nombre, sim);
      n.vars.push({ sim, init: estatico ? null : init });
    }
  }
  declararFuncion(nombre, t, linea, definicion) {
    let s = this.global.nombres.get(nombre);
    if (s && s.cat === "func" && s.biblioteca) { s.biblioteca = false; s.tipo = t; s.linea = linea; }
    else if (s && s.cat !== "func") { this.error(linea, `'${nombre}' ya fue declarado como ${s.cat === "var" ? "variable" : "tipo"} (línea ${s.linea})`); return Simbolo(nombre, "func", t, linea); }
    else if (s) {
      if (!mismoTipo(s.tipo, t) && !esError(s.tipo.ret) && !esError(t.ret)) this.error(linea, `la firma de '${nombre}' no coincide con su declaración previa en la línea ${s.linea}`);
      if (s.definida && definicion) { this.error(linea, `la función '${nombre}' ya fue definida (línea ${s.linea})`); return s; }
      if (definicion) s.tipo = t;
    } else { s = Simbolo(nombre, "func", t, linea, { almacen: "global" }); this.global.nombres.set(nombre, s); }
    if (this.actual !== this.global) this.actual.nombres.set(nombre, s);
    return s;
  }
  simboloBiblioteca(nombre) {
    const b = BIBLIOTECA[nombre];
    const s = Simbolo(nombre, "func", b.tipo, 0, { biblioteca: true, definida: true, especial: b.especial, almacen: "global" });
    this.global.nombres.set(nombre, s);
    return s;
  }

  funcionDef(n) {
    const t = this.tipoDe(n.esp, n.deriv, n.linea);
    if (esError(t) || !esFuncion(t)) { if (!esError(t)) this.error(n.linea, "definición de función inválida"); return; }
    if (t.variadic) this.error(n.linea, "las funciones con número variable de argumentos (...) no están soportadas");
    if (esStruct(t.ret) && !t.ret.completo) this.error(n.linea, `tipo de retorno incompleto (${textoTipo(t.ret)})`);
    const sim = this.declararFuncion(n.nombre, t, n.linea, true);
    sim.definida = true; sim.linea = n.linea;
    n.sim = sim;
    this.funcion = { sim, nodo: n, locales: [] };
    this.funciones.push(n);
    this.entrar(`función ${n.nombre}`);
    n.paramsSim = [];
    t.params.forEach((p, i) => {
      if (!p.nombre) { this.error(p.linea, `el parámetro ${i + 1} de '${n.nombre}' necesita un nombre`); return; }
      if (esStruct(p.tipo) && !p.tipo.completo) this.error(p.linea, `el parámetro '${p.nombre}' tiene un tipo incompleto`);
      const ps = Simbolo(p.nombre, "var", p.tipo, p.linea, { almacen: "param" });
      if (this.actual.nombres.has(p.nombre)) this.error(p.linea, `parámetro '${p.nombre}' repetido`);
      this.actual.nombres.set(p.nombre, ps); n.paramsSim.push(ps);
    });
    if (n.nombre === "main" && t.params.length) {
      const ok = t.params.length === 2 && esEntero(t.params[0].tipo) && esPuntero(t.params[1].tipo) && esPuntero(t.params[1].tipo.a);
      if (!ok) this.error(n.linea, "'main' debe ser 'int main()' o 'int main(int argc, char *argv[])'");
      else sim.conArgs = true;
    }
    for (const s of n.cuerpo.sentencias) this.sentencia(s);
    this.salir();
    n.locales = this.funcion.locales;
    if (!esVoid(t.ret) && n.nombre !== "main" && !this.siempreRetorna(n.cuerpo))
      this.adv(n.linea, `la función '${n.nombre}' puede terminar sin devolver un valor`);
    this.funcion = null;
  }

  /* ======================= inicializadores ======================= */
  /* Devuelve {tipo, items:[{desp, tipo, expr}|{desp, tipo, bytes}], agregado} */
  normInit(tipo, init, linea) {
    const items = [];
    let t = tipo;
    const escalar = (tt, desp, e, campo) => {
      e = this.valor(e);
      if (esStruct(tt)) {
        if (!esError(e.tipo) && e.tipo !== tt) this.error(e.linea, `no se puede inicializar ${textoTipo(tt)} con ${textoTipo(e.tipo)}`);
        items.push({ desp, tipo: tt, expr: e });
        return;
      }
      const it = { desp, tipo: tt, expr: this.asignable(tt, e, "inicialización", e.linea) };
      if (campo && campo.bits !== undefined) it.bits = { pos: campo.bitpos, ancho: campo.bits };
      items.push(it);
    };
    const esCadenaPara = (tt, e) => esArreglo(tt) && esChar(tt.de) && e.k === "Cadena";
    const cadena = (tt, desp, e) => {
      if (tt.n != null && e.bytes.length > tt.n) this.error(e.linea, `la cadena (${e.bytes.length} bytes) no cabe en ${textoTipo(tt)}`);
      const n = tt.n == null ? e.bytes.length + 1 : tt.n;
      items.push({ desp, tipo: tArr(T.char, n), bytes: e.bytes.concat([0]).slice(0, n) });
      return n;
    };
    const tipoExpr = e => (this.expr(e), e.tipo);
    // llena un agregado consumiendo elementos de 'lista' desde pos.i (con elisión de llaves)
    const llenar = (tt, desp, lista, pos) => {
      if (esArreglo(tt)) {
        if (pos.i < lista.length && esCadenaPara(tt, lista[pos.i])) { cadena(tt, desp, lista[pos.i++]); return 1; }
        let k = 0;
        while ((tt.n == null || k < tt.n) && pos.i < lista.length) { elemento(tt.de, desp + k * tt.de.tam, lista, pos); k++; }
        return k;
      }
      if (esStruct(tt)) {
        const campos = tt.union ? tt.campos.slice(0, 1) : tt.campos;
        for (const c of campos) { if (pos.i >= lista.length) break; elemento(c.tipo, desp + c.desp, lista, pos, c); }
        return 1;
      }
      escalar(tt, desp, lista[pos.i++]);
      return 1;
    };
    const elemento = (tt, desp, lista, pos, campo) => {
      const e = lista[pos.i];
      if (e.k === "ListaInit") {
        pos.i++;
        if (campo && campo.bits !== undefined && e.elems.length === 1) { escalar(tt, desp, e.elems[0], campo); return; }
        agregado(tt, desp, e); return;
      }
      if (esCadenaPara(tt, e)) { pos.i++; cadena(tt, desp, e); return; }
      if (esArreglo(tt) || (esStruct(tt) && tipoExpr(e) !== tt)) { llenar(tt, desp, lista, pos); return; }
      pos.i++; escalar(tt, desp, e, campo);
    };
    const agregado = (tt, desp, lista) => {
      if (!esArreglo(tt) && !esStruct(tt)) {             // escalar entre llaves: int x = {5};
        if (lista.elems.length !== 1) this.error(lista.linea, "un escalar se inicializa con un solo valor");
        if (lista.elems.length) escalar(tt, desp, lista.elems[0]);
        return 1;
      }
      if (esStruct(tt) && !tt.completo) { this.error(lista.linea, `${textoTipo(tt)} no está definido`); return 1; }
      const pos = { i: 0 };
      const k = llenar(tt, desp, lista.elems, pos);
      if (pos.i < lista.elems.length) this.error(lista.elems[pos.i].linea, `demasiados inicializadores para ${textoTipo(tt)}`);
      return k;
    };
    if (esError(t)) { if (init.k !== "ListaInit") this.valor(init); return { tipo: t, items, agregado: false }; }
    if (init.k === "ListaInit") {
      const k = agregado(t, 0, init);
      if (esArreglo(t) && t.n == null) t = tArr(t.de, Math.max(k, 1));
      return { tipo: t, items, agregado: true };
    }
    if (esCadenaPara(t, init)) { const n = cadena(t, 0, init); if (t.n == null) t = tArr(t.de, n); return { tipo: t, items, agregado: true }; }
    if (esArreglo(t)) { this.error(linea, `el arreglo debe inicializarse con {...}`); return { tipo: t, items, agregado: true }; }
    escalar(t, 0, init);
    return { tipo: t, items, agregado: false };
  }
  /* Los inicializadores de variables globales y static deben ser constantes */
  chequearInitConstante(init, nombre) {
    for (const it of init.items) {
      if (it.bytes) continue;
      if (esStruct(it.tipo)) { this.error(it.expr.linea, `el inicializador de '${nombre}' debe ser constante`); continue; }
      const c = this.constanteDir(it.expr);
      if (c === null) this.error(it.expr.linea, `el inicializador de '${nombre}' debe ser constante`);
      it.constante = c;
    }
  }
  /* número | {etiqueta, desp} (dirección constante) | null */
  constanteDir(e) {
    const v = this.constante(e);
    if (v !== null) return v;
    let x = e;
    while (x.k === "Conv") x = x.expr;
    if (x.k === "Decay" || (x.k === "OpUnaria" && x.operador === "&")) {
      const b = x.k === "Decay" ? x.expr : x.operando;
      if (b.k === "Cadena") return { cadena: b.bytes, desp: 0 };
      if (b.k === "Ident" && b.sim && (b.sim.etiqueta || b.sim.cat === "func")) return { etiqueta: b.sim.cat === "func" ? b.sim.nombre : b.sim.etiqueta, func: b.sim.cat === "func", desp: 0 };
    }
    return null;
  }

  /* ======================= sentencias ======================= */
  sentencia(n) { this["s_" + n.k](n); }
  s_Declaracion(n) { this.declaracion(n, false); }
  s_Bloque(n) { this.entrar("bloque"); n.sentencias.forEach(s => this.sentencia(s)); this.salir(); }
  s_SentenciaVacia() {}
  condicion(n, campo, nombre) {
    const e = this.valor(n[campo]);
    if (!esError(e.tipo) && !esEscalar(e.tipo)) this.error(e.linea, `la condición de '${nombre}' debe ser un número o un puntero, no ${textoTipo(e.tipo)}`);
    n[campo] = e;
  }
  s_Si(n) { this.condicion(n, "condicion", "if"); this.sentencia(n.entonces); if (n.sino) this.sentencia(n.sino); }
  bucle(c) { this.bucles++; this.sentencia(c); this.bucles--; }
  s_Mientras(n) { this.condicion(n, "condicion", "while"); this.bucle(n.cuerpo); }
  s_HacerMientras(n) { this.bucle(n.cuerpo); this.condicion(n, "condicion", "do-while"); }
  s_Para(n) {
    this.entrar("for");
    if (n.inicio) { if (n.inicio.k === "Declaracion") this.declaracion(n.inicio, false); else n.inicio = this.valor(n.inicio); }
    if (n.condicion) this.condicion(n, "condicion", "for");
    if (n.paso) n.paso = this.valor(n.paso);
    this.bucle(n.cuerpo);
    this.salir();
  }
  s_Switch(n) {
    let e = this.valor(n.expresion);
    if (!esError(e.tipo) && !esEntero(e.tipo)) this.error(e.linea, `la expresión de 'switch' debe ser entera, no ${textoTipo(e.tipo)}`);
    else e = this.conv(e, promover(e.tipo));
    n.expresion = e;
    const vistos = new Map(); let lineaDefault = null;
    this.entrar("switch"); this.switches++;
    for (const c of n.casos) {
      if (c.valor === null) {
        if (lineaDefault !== null) this.error(c.linea, `más de un 'default' en el switch (el primero está en la línea ${lineaDefault})`);
        lineaDefault = c.linea;
      } else {
        const v = this.constEntera(c.valor, "el valor de 'case'");
        if (v !== null && vistos.has(v)) this.error(c.linea, `valor de 'case' repetido: ${v} (ya aparece en la línea ${vistos.get(v)})`);
        else if (v !== null) vistos.set(v, c.linea);
        c.valor_constante = v || 0;
      }
      c.sentencias.forEach(s => this.sentencia(s));
    }
    this.switches--; this.salir();
  }
  s_Romper(n) { if (!this.bucles && !this.switches) this.error(n.linea, "'break' fuera de un bucle o switch"); }
  s_Continuar(n) { if (!this.bucles) this.error(n.linea, "'continue' fuera de un bucle"); }
  s_Retorno(n) {
    const f = this.funcion.sim, ret = f.tipo.ret;
    if (n.valor === null) { if (!esVoid(ret)) this.error(n.linea, `la función '${f.nombre}' debe devolver un valor de tipo ${textoTipo(ret)}`); return; }
    const v = this.valor(n.valor);
    if (esVoid(ret)) { this.error(n.linea, `la función void '${f.nombre}' no puede devolver un valor`); return; }
    n.valor = this.asignable(ret, v, `return de '${f.nombre}'`, n.linea);
  }
  s_SentenciaExpr(n) {
    n.expresion = this.valor(n.expresion);
    const k = n.expresion.k;
    if (!["Llamada", "Asignacion", "IncDec", "Coma"].includes(k) && !(k === "Conv" && esVoid(n.expresion.tipo)))
      this.adv(n.linea, "expresión sin efecto");
  }
  siempreRetorna(n) {
    if (!n) return false;
    if (n.k === "Retorno") return true;
    if (n.k === "Bloque") return n.sentencias.some(s => this.siempreRetorna(s));
    if (n.k === "Si") return !!n.sino && this.siempreRetorna(n.entonces) && this.siempreRetorna(n.sino);
    if (n.k === "HacerMientras") return this.siempreRetorna(n.cuerpo);
    if (n.k === "SentenciaExpr" && n.expresion.k === "Llamada" && n.expresion.directa && n.expresion.directa.nombre === "exit") return true;
    if (n.k === "Switch")
      return n.casos.some(c => c.valor === null) && !n.casos.some(c => c.sentencias.some(s => this.rompe(s)))
        && n.casos.length > 0 && n.casos[n.casos.length - 1].sentencias.some(s => this.siempreRetorna(s));
    return false;
  }
  rompe(n) {
    if (n.k === "Romper") return true;
    if (n.k === "Bloque") return n.sentencias.some(s => this.rompe(s));
    if (n.k === "Si") return this.rompe(n.entonces) || (!!n.sino && this.rompe(n.sino));
    return false;
  }

  /* ======================= expresiones ======================= */
  expr(n) {
    if (n._v) return n._r || n;
    n._v = true;
    const r = this["x_" + n.k](n) || n;
    n._r = r;
    return r;
  }
  /* expr + decaimiento arreglo/función → puntero (lo que se usa como "valor") */
  valor(n) { return this.rv(this.expr(n)); }
  rv(e) {
    if (esArreglo(e.tipo)) return Object.assign(N("Decay", e.linea, { expr: e }), { tipo: tPtr(e.tipo.de), _v: true });
    if (esFuncion(e.tipo)) return Object.assign(N("Decay", e.linea, { expr: e }), { tipo: tPtr(e.tipo), _v: true });
    return e;
  }
  conv(e, t) {
    if (esError(e.tipo) || esError(t) || mismoTipo(e.tipo, t)) return e;
    return Object.assign(N("Conv", e.linea, { expr: e }), { tipo: t, _v: true });
  }
  esNulo(e) {
    let x = e; while (x.k === "Conv" && (esPuntero(x.tipo) || esEntero(x.tipo))) x = x.expr;
    return esEntero(x.tipo) && this.constante(x) === 0;
  }
  asignable(t, e, ctx, linea) {
    const o = e.tipo;
    if (esError(t) || esError(o)) return e;
    if (esVoid(o)) { this.error(linea, `${ctx}: una expresión void no produce valor`); return e; }
    if (esAritmetico(t) && esAritmetico(o)) return this.conv(e, t);
    if (esPuntero(t) && esPuntero(o)) {
      if (!mismoTipo(t, o) && !esVoid(t.a) && !esVoid(o.a) && !(esChar(t.a) && esChar(o.a)))
        this.adv(linea, `${ctx}: se convierte ${textoTipo(o)} a ${textoTipo(t)} (tipos de puntero distintos)`);
      return this.conv(e, t);
    }
    if (esPuntero(t) && esEntero(o)) {
      if (!this.esNulo(e)) this.adv(linea, `${ctx}: se convierte un entero en puntero sin conversión explícita`);
      return this.conv(e, t);
    }
    if (esEntero(t) && esPuntero(o)) { this.adv(linea, `${ctx}: se convierte un puntero en entero sin conversión explícita`); return this.conv(e, t); }
    if (esStruct(t) && o === t) return e;
    this.error(linea, `${ctx}: no se puede convertir ${textoTipo(o)} a ${textoTipo(t)}`);
    return e;
  }
  exigir(e, pred, ctx, que) {
    if (esError(e.tipo) || pred(e.tipo)) return true;
    this.error(e.linea, `${ctx}: se esperaba ${que}, se obtuvo ${textoTipo(e.tipo)}`);
    return false;
  }

  x_Literal(n) { n.lvalor = false; }
  x_Cadena(n) { n.tipo = tArr(T.char, n.bytes.length + 1); n.lvalor = true; }
  x_Ident(n) {
    let s = this.actual.buscar(n.nombre);
    if (!s && BIBLIOTECA[n.nombre]) s = this.simboloBiblioteca(n.nombre);
    if (!s) { this.error(n.linea, `'${n.nombre}' no ha sido declarado`); n.tipo = T_ERROR; return; }
    if (s.cat === "typedef") { this.error(n.linea, `'${n.nombre}' es un nombre de tipo, no un valor`); n.tipo = T_ERROR; return; }
    if (s.cat === "enumconst") return Object.assign(N("Literal", n.linea, { valor: s.valor }), { tipo: T.int, _v: true, lvalor: false });
    s.usado = true; n.sim = s; n.tipo = s.tipo; n.lvalor = s.cat === "var";
  }
  x_Indice(n) {
    let b = this.valor(n.base), i = this.valor(n.indice);
    if (esEntero(b.tipo) && esPuntero(i.tipo)) [b, i] = [i, b];
    n.tipo = T_ERROR; n.lvalor = true;
    if (esError(b.tipo) || esError(i.tipo)) return;
    if (!esPuntero(b.tipo)) { this.error(n.linea, `solo se pueden indexar arreglos o punteros (se intentó indexar un ${textoTipo(b.tipo)})`); return; }
    if (!esEntero(i.tipo)) { this.error(n.linea, `el índice debe ser entero, no ${textoTipo(i.tipo)}`); return; }
    if (!esCompleto(b.tipo.a)) { this.error(n.linea, `no se puede indexar un ${textoTipo(b.tipo)} (tipo incompleto)`); return; }
    n.base = b; n.indice = this.conv(i, promover(i.tipo)); n.tipo = b.tipo.a;
  }
  x_Miembro(n) {
    let b = this.expr(n.base), st;
    n.tipo = T_ERROR; n.lvalor = true;
    if (esError(b.tipo)) return;
    if (n.flecha) {
      b = this.rv(b);
      if (!esPuntero(b.tipo) || !esStruct(b.tipo.a)) { this.error(n.linea, `'->' requiere un puntero a struct, no ${textoTipo(b.tipo)}`); return; }
      st = b.tipo.a;
    } else {
      if (!esStruct(b.tipo)) { this.error(n.linea, `'.' requiere un struct, no ${textoTipo(b.tipo)}${esPuntero(b.tipo) && esStruct(b.tipo.a) ? " (para un puntero use '->')" : ""}`); return; }
      st = b.tipo;
    }
    if (!st.completo) { this.error(n.linea, `${textoTipo(st)} no está definido`); return; }
    const c = st.campos.find(x => x.nombre === n.campo);
    if (!c) { this.error(n.linea, `${textoTipo(st)} no tiene un campo '${n.campo}'`); return; }
    n.base = b; n.desp = c.desp; n.tipo = c.tipo;
    if (c.bits !== undefined) n.bits = { pos: c.bitpos, ancho: c.bits };
  }
  x_Llamada(n) {
    const f0 = n.func;
    n.tipo = T_ERROR; n.lvalor = false;
    if (f0.k === "Ident") {
      let s = this.actual.buscar(f0.nombre);
      if (!s && BIBLIOTECA[f0.nombre]) s = this.simboloBiblioteca(f0.nombre);
      if (s && s.cat === "func" && s.biblioteca && s.especial) {
        s.usado = true; n.directa = s; n.especial = s.especial;
        return this["especial_" + s.especial](n);
      }
      if (!s) { this.error(n.linea, `la función '${f0.nombre}' no ha sido declarada (defínala antes o agregue un prototipo)`); n.argumentos.forEach(a => this.valor(a)); return; }
    }
    const f = this.valor(f0);
    const args = n.argumentos.map(a => this.valor(a));
    if (esError(f.tipo)) return;
    if (!esPuntero(f.tipo) || !esFuncion(f.tipo.a)) { this.error(n.linea, `${f0.k === "Ident" ? `'${f0.nombre}'` : "la expresión"} no es una función`); return; }
    const ft = f.tipo.a, nombre = f0.k === "Ident" ? f0.nombre : "la función";
    if (args.length < ft.params.length || (!ft.variadic && args.length > ft.params.length)) {
      this.error(n.linea, `'${nombre}' espera ${ft.params.length} argumento(s), pero recibió ${args.length}`);
      return;
    }
    n.argumentos = args.map((a, i) => {
      if (esVoid(a.tipo)) { this.error(a.linea, `argumento ${i + 1} de '${nombre}': una expresión void no produce valor`); return a; }
      if (i < ft.params.length) return this.asignable(ft.params[i].tipo, a, `argumento ${i + 1} de '${nombre}'`, a.linea);
      return this.promocionPorDefecto(a);
    });
    n.func = f;
    n.directa = f.k === "Decay" && f.expr.k === "Ident" && f.expr.sim && f.expr.sim.cat === "func" ? f.expr.sim : null;
    n.tipo = ft.ret;
  }
  promocionPorDefecto(e) {
    if (esEntero(e.tipo)) return this.conv(e, promover(e.tipo));
    if (esFlotante(e.tipo)) return this.conv(e, T.double);
    return e;
  }

  /* ---- printf: el formato debe ser una cadena literal ---- */
  analizarFormato(n, args, nombre) {
    const fmt = args[0];
    if (!fmt || fmt.k !== "Cadena") { this.error(n.linea, `el formato de '${nombre}' debe ser una cadena literal`); return null; }
    return fmt.bytes;
  }
  especial_fprintf(n) {
    const f = n.argumentos[0];
    n.tipo = T.int;
    if (!f) { this.error(n.linea, "fprintf necesita el archivo y el formato"); return; }
    n.archivo = this.asignable(tPtr(T_FILE), this.valor(f), "archivo de fprintf", n.linea);
    this.especial_printf(n, 1, "fprintf");
  }
  especial_printf(n, desde = 0, nombre = "printf") {
    const args = n.argumentos.slice(desde);
    const bytes = this.analizarFormato(n, args, nombre);
    const vals = args.slice(1).map(a => this.valor(a));
    n.tipo = T.int;
    if (!bytes) return;
    let partes;
    try { partes = partesPrintf(bytes); } catch (e) { this.error(n.linea, `${nombre}: ${e.message}`); return; }
    const esps = partes.filter(p => p.conv);
    if (esps.length !== vals.length) { this.error(n.linea, `${nombre}: el formato tiene ${esps.length} especificador(es) pero se pasaron ${vals.length} valor(es)`); return; }
    esps.forEach((p, i) => {
      let v = vals[i];
      const ctx = `${nombre}: '%${p.conv}' (valor ${i + 1})`;
      if ("diouxXc".includes(p.conv)) { if (this.exigir(v, esEntero, ctx, "un entero")) v = this.conv(v, promover(v.tipo)); }
      else if ("fFeEgG".includes(p.conv)) { if (this.exigir(v, esAritmetico, ctx, "un número")) v = this.conv(v, T.double); }
      else if (p.conv === "s") this.exigir(v, t => esPuntero(t) && esChar(t.a), ctx, "una cadena (char *)");
      else if (p.conv === "p") this.exigir(v, esPuntero, ctx, "un puntero");
      p.valor = v;
    });
    n.formato = partes;
  }
  especial_scanf(n) {
    const bytes = this.analizarFormato(n, n.argumentos, "scanf");
    n.tipo = T.int;
    const destinos = n.argumentos.slice(1);
    if (!bytes) { destinos.forEach(d => this.valor(d)); return; }
    let partes;
    try { partes = partesScanf(bytes); } catch (e) { this.error(n.linea, `scanf: ${e.message}`); return; }
    const esps = partes.filter(p => p.conv);
    if (esps.length !== destinos.length) { this.error(n.linea, `scanf: el formato tiene ${esps.length} especificador(es) pero se pasaron ${destinos.length} destino(s)`); return; }
    esps.forEach((p, i) => {
      const d0 = destinos[i], d = this.valor(d0);
      const ctx = `scanf: '%${p.conv}' (destino ${i + 1})`;
      p.destino = d;
      if (esError(d.tipo)) return;
      if (!esPuntero(d.tipo)) {
        this.error(d.linea, p.conv === "s"
          ? `${ctx} requiere un arreglo char`
          : `scanf: falta '&' antes del destino ${i + 1}; scanf necesita la dirección de la variable, p. ej. scanf("%${p.conv}", &x)`);
        return;
      }
      const a = d.tipo.a;
      if (p.conv === "s") {
        if (d0.k === "OpUnaria" && d0.operador === "&") this.error(d.linea, `${ctx} recibe el arreglo sin '&', p. ej. scanf("%s", nombre)`);
        else if (!esChar(a)) this.error(d.linea, `${ctx} requiere un arreglo char`);
        else if (d.k === "Decay" && d.expr.k === "Cadena") this.error(d.linea, `${ctx} no puede escribir en una cadena literal`);
        p.limite = p.ancho || (d.k === "Decay" && esArreglo(d.expr.tipo) ? d.expr.tipo.n : 0);
      } else if (p.conv === "c") { if (!esEntero(a)) this.error(d.linea, `${ctx} requiere la dirección de un char`); }
      else if ("fFeEgG".includes(p.conv)) {
        if (!esFlotante(a)) this.error(d.linea, `${ctx} requiere la dirección de un float o double`);
        else if (esDouble(a) !== (p.largo === "l")) this.error(d.linea, `${ctx}: use %${esDouble(a) ? "lf" : "f"} para un ${textoTipo(a)}`);
      } else if (!esEntero(a)) this.error(d.linea, `${ctx} requiere la dirección de una variable entera, no ${textoTipo(d.tipo)}`);
      p.tipoDestino = a;
    });
    n.formato = partes;
  }

  x_OpUnaria(n) {
    const op = n.operador;
    n.lvalor = false; n.tipo = T_ERROR;
    if (op === "&") {
      const o = this.expr(n.operando);
      n.operando = o;
      if (esError(o.tipo)) return;
      if (esFuncion(o.tipo)) { n.tipo = tPtr(o.tipo); return; }
      if (!o.lvalor) { this.error(n.linea, "'&' requiere una variable, un elemento de arreglo o un campo (un valor-l)"); return; }
      if (o.bits) { this.error(n.linea, `no se puede obtener la dirección del campo de bits '${o.campo}'`); return; }
      n.tipo = tPtr(o.tipo);
      return;
    }
    const o = this.valor(n.operando);
    if (esError(o.tipo)) { n.operando = o; return; }
    if (op === "*") {
      n.operando = o;
      if (!esPuntero(o.tipo)) { this.error(n.linea, `'*' requiere un puntero, no ${textoTipo(o.tipo)}`); return; }
      if (esVoid(o.tipo.a)) { this.error(n.linea, "no se puede desreferenciar un void * (conviértalo primero, p. ej. *(int*)p)"); return; }
      n.tipo = o.tipo.a; n.lvalor = !esFuncion(n.tipo);
      return;
    }
    if (op === "!") { if (this.exigir(o, esEscalar, "operador '!'", "un número o puntero")) n.tipo = T.int; n.operando = o; return; }
    const pred = op === "~" ? esEntero : esAritmetico;
    if (!this.exigir(o, pred, `operador '${op}'`, op === "~" ? "un entero" : "un número")) { n.operando = o; return; }
    n.tipo = promover(o.tipo); n.operando = this.conv(o, n.tipo);
  }
  x_Sizeof(n) {
    const t = n.tipoNodo ? this.tipoDe(n.tipoNodo.esp, n.tipoNodo.deriv, n.linea) : this.expr(n.expr).tipo;
    let v = 4;
    if (!esError(t)) {
      if (esFuncion(t)) this.error(n.linea, "sizeof no se aplica a funciones");
      else if (!esCompleto(t)) this.error(n.linea, `sizeof de un tipo incompleto (${textoTipo(t)})`);
      else v = t.tam;
    }
    return Object.assign(N("Literal", n.linea, { valor: v }), { tipo: T.uint, _v: true, lvalor: false });
  }
  x_Cast(n) {
    const t = this.tipoDe(n.tipoNodo.esp, n.tipoNodo.deriv, n.linea);
    const o = this.valor(n.expr);
    if (esError(t) || esError(o.tipo)) return Object.assign(o, {});
    if (esVoid(t)) return Object.assign(N("Conv", n.linea, { expr: o }), { tipo: T.void, _v: true });
    if (!esEscalar(t) || !esEscalar(o.tipo)) { this.error(n.linea, `no se puede convertir ${textoTipo(o.tipo)} a ${textoTipo(t)}`); return o; }
    if ((esPuntero(t) && esFlotante(o.tipo)) || (esFlotante(t) && esPuntero(o.tipo))) { this.error(n.linea, "no se puede convertir entre punteros y números flotantes"); return o; }
    return Object.assign(N("Conv", n.linea, { expr: o }), { tipo: t, _v: true, explicito: true });
  }
  x_LiteralCompuesto(n) {
    const t = this.tipoDe(n.tipoNodo.esp, n.tipoNodo.deriv, n.linea);
    if (!this.funcion) { this.error(n.linea, "los literales compuestos solo se admiten dentro de funciones"); n.tipo = T_ERROR; return; }
    const ini = n.init.k === "ListaInit" ? n.init : N("ListaInit", n.linea, { elems: [n.init] });
    const norm = this.normInit(t, ini, n.linea);
    n.tipo = norm.tipo; n.initNorm = norm; n.lvalor = true;
    this.funcion.locales.push(n.temp = Simbolo("(literal)", "var", norm.tipo, n.linea, { almacen: "local", usado: true }));
  }
  x_OpBinaria(n) {
    const op = n.operador;
    n.lvalor = false; n.tipo = T_ERROR;
    let l = this.valor(n.izq), r = this.valor(n.der);
    n.izq = l; n.der = r;
    if (esError(l.tipo) || esError(r.tipo)) return;
    const lt = l.tipo, rt = r.tipo;
    const arit = pred => {
      if (!pred(lt) || !pred(rt)) return false;
      const c = tipoComun(lt, rt);
      n.izq = this.conv(l, c); n.der = this.conv(r, c); n.tipoOp = c; return c;
    };
    const fallo = () => this.error(n.linea, `el operador '${op}' no se puede aplicar a ${textoTipo(lt)} y ${textoTipo(rt)}`);
    switch (op) {
      case "&&": case "||":
        if (!esEscalar(lt) || !esEscalar(rt)) return fallo();
        n.modo = "logico"; n.tipo = T.int; return;
      case "+":
        if (arit(esAritmetico)) { n.modo = "arit"; n.tipo = n.tipoOp; return; }
        if (esPuntero(rt) && esEntero(lt)) { [l, r] = [r, l]; n.izq = l; n.der = r; }
        if (esPuntero(n.izq.tipo) && esEntero(n.der.tipo)) return this.aritPuntero(n, n.izq, n.der, 1);
        return fallo();
      case "-":
        if (arit(esAritmetico)) { n.modo = "arit"; n.tipo = n.tipoOp; return; }
        if (esPuntero(lt) && esEntero(rt)) return this.aritPuntero(n, l, r, -1);
        if (esPuntero(lt) && esPuntero(rt)) {
          if (!mismoTipo(lt.a, rt.a)) return fallo();
          n.modo = "ptrptr"; n.escala = lt.a.tam || 1; n.tipo = T.int; return;
        }
        return fallo();
      case "*": case "/":
        if (arit(esAritmetico)) { n.modo = "arit"; n.tipo = n.tipoOp; if (op === "/" && esEntero(n.tipoOp) && this.constante(r) === 0) this.adv(n.linea, "división entre cero"); return; }
        return fallo();
      case "%":
        if (arit(esEntero)) { n.modo = "arit"; n.tipo = n.tipoOp; if (this.constante(r) === 0) this.adv(n.linea, "división entre cero"); return; }
        return fallo();
      case "&": case "|": case "^":
        if (arit(esEntero)) { n.modo = "arit"; n.tipo = n.tipoOp; return; }
        return fallo();
      case "<<": case ">>":
        if (!esEntero(lt) || !esEntero(rt)) return fallo();
        n.tipo = n.tipoOp = promover(lt); n.izq = this.conv(l, n.tipo); n.der = this.conv(r, promover(rt)); n.modo = "arit"; return;
      case "<": case ">": case "<=": case ">=": case "==": case "!=":
        n.tipo = T.int; n.modo = "cmp";
        if (arit(esAritmetico)) return;
        if (esPuntero(lt) && esPuntero(rt)) {
          if (!mismoTipo(lt, rt) && !esVoid(lt.a) && !esVoid(rt.a)) this.adv(n.linea, `comparación entre punteros de tipos distintos (${textoTipo(lt)} y ${textoTipo(rt)})`);
          n.tipoOp = T.uint; return;
        }
        if ((op === "==" || op === "!=") && esPuntero(lt) && this.esNulo(r)) { n.der = this.conv(r, lt); n.tipoOp = T.uint; return; }
        if ((op === "==" || op === "!=") && esPuntero(rt) && this.esNulo(l)) { n.izq = this.conv(l, rt); n.tipoOp = T.uint; return; }
        n.tipo = T_ERROR; return fallo();
    }
  }
  aritPuntero(n, p, i, signo) {
    if (!esCompleto(p.tipo.a) && !esVoid(p.tipo.a)) { this.error(n.linea, `aritmética con un puntero a tipo incompleto (${textoTipo(p.tipo)})`); return; }
    n.modo = "ptrint"; n.signo = signo; n.escala = esVoid(p.tipo.a) ? 1 : p.tipo.a.tam;
    n.izq = p; n.der = this.conv(i, T.int); n.tipo = p.tipo;
  }
  esModificable(o, n) {
    if (esError(o.tipo)) return false;
    if (!o.lvalor || esFuncion(o.tipo)) { this.error(n.linea, "el lado izquierdo de la asignación no es asignable (no es un valor-l)"); return false; }
    if (esArreglo(o.tipo)) { this.error(n.linea, `no se puede asignar a un arreglo completo${o.k === "Ident" ? ` ('${o.nombre}')` : ""}`); return false; }
    return true;
  }
  x_Asignacion(n) {
    const o = this.expr(n.objetivo), v = this.valor(n.valor);
    n.objetivo = o; n.valor = v; n.lvalor = false; n.tipo = T_ERROR;
    if (!this.esModificable(o, n) || esError(v.tipo)) return;
    n.tipo = o.tipo;
    if (n.operador === "=") { n.valor = this.asignable(o.tipo, v, "asignación", n.linea); return; }
    const op = n.operador.slice(0, -1);
    if ((op === "+" || op === "-") && esPuntero(o.tipo)) {
      if (!this.exigir(v, esEntero, `operador '${n.operador}'`, "un entero")) return;
      n.modo = "ptrint"; n.escala = esVoid(o.tipo.a) ? 1 : o.tipo.a.tam; n.signo = op === "+" ? 1 : -1; n.valor = this.conv(v, T.int);
      return;
    }
    const pred = ["%", "<<", ">>", "&", "|", "^"].includes(op) ? esEntero : esAritmetico;
    if (!pred(o.tipo) || !pred(v.tipo)) { this.error(n.linea, `el operador '${n.operador}' no se puede aplicar a ${textoTipo(o.tipo)} y ${textoTipo(v.tipo)}`); n.tipo = T_ERROR; return; }
    const shift = op === "<<" || op === ">>";
    n.tipoOp = shift ? promover(o.tipo) : tipoComun(o.tipo, v.tipo);
    n.valor = this.conv(v, shift ? promover(v.tipo) : n.tipoOp);
    n.modo = "arit";
  }
  x_IncDec(n) {
    const o = this.expr(n.objetivo);
    n.objetivo = o; n.lvalor = false; n.tipo = T_ERROR;
    if (!this.esModificable(o, n)) return;
    if (!esEscalar(o.tipo)) { this.error(n.linea, `'${n.operador}' requiere un número o un puntero`); return; }
    n.tipo = o.tipo; n.paso = esPuntero(o.tipo) ? (esVoid(o.tipo.a) ? 1 : o.tipo.a.tam) : 1;
  }
  x_Condicional(n) {
    const c = this.valor(n.condicion);
    n.condicion = c; n.lvalor = false; n.tipo = T_ERROR;
    if (!esError(c.tipo) && !esEscalar(c.tipo)) this.error(c.linea, `la condición de '?:' debe ser un número o puntero`);
    const a = this.valor(n.si), b = this.valor(n.no);
    n.si = a; n.no = b;
    if (esError(a.tipo) || esError(b.tipo)) return;
    if (esAritmetico(a.tipo) && esAritmetico(b.tipo)) { const t = tipoComun(a.tipo, b.tipo); n.si = this.conv(a, t); n.no = this.conv(b, t); n.tipo = t; return; }
    if (esPuntero(a.tipo) && esPuntero(b.tipo)) { n.tipo = esVoid(a.tipo.a) ? b.tipo : a.tipo; n.si = this.conv(a, n.tipo); n.no = this.conv(b, n.tipo); return; }
    if (esPuntero(a.tipo) && this.esNulo(b)) { n.tipo = a.tipo; n.no = this.conv(b, a.tipo); return; }
    if (esPuntero(b.tipo) && this.esNulo(a)) { n.tipo = b.tipo; n.si = this.conv(a, b.tipo); return; }
    if (esStruct(a.tipo) && a.tipo === b.tipo) { n.tipo = a.tipo; return; }
    if (esVoid(a.tipo) && esVoid(b.tipo)) { n.tipo = T.void; return; }
    this.error(n.linea, `los dos lados de '?:' tienen tipos incompatibles (${textoTipo(a.tipo)} y ${textoTipo(b.tipo)})`);
  }
  x_Coma(n) { n.izq = this.valor(n.izq); n.der = this.valor(n.der); n.tipo = n.der.tipo; n.lvalor = false; }
  x_Decay() {}
  x_Conv() {}

  /* ======================= constantes ======================= */
  constEntera(e, ctx) {
    const x = this.valor(e);
    if (esError(x.tipo)) return null;
    if (!esEntero(x.tipo)) { this.error(x.linea, `${ctx} debe ser un entero constante`); return null; }
    const v = this.constante(x);
    if (v === null) this.error(x.linea, `${ctx} debe ser una constante (un número, un #define o un enum)`);
    return v;
  }
  /* Valor numérico de una expresión constante ya analizada, o null */
  constante(e) {
    const ajustar = (v, t) => {
      if (esFlotante(t)) return t.tam === 4 ? Math.fround(v) : v;
      if (!esEntero(t) && !esPuntero(t)) return null;
      v = Math.trunc(v);
      const tam = esPuntero(t) ? 4 : t.tam, signo = esPuntero(t) ? false : t.signo;
      const bits = BigInt(tam * 8), b = BigInt(v);
      return Number(signo ? BigInt.asIntN(Number(bits), b) : BigInt.asUintN(Number(bits), b));
    };
    switch (e.k) {
      case "Literal": return esFlotante(e.tipo) ? e.valor : ajustar(e.valor, e.tipo);
      case "Conv": { const v = this.constante(e.expr); return v === null ? null : ajustar(v, e.tipo); }
      case "OpUnaria": {
        if (e.operador === "&" || e.operador === "*") return null;
        const v = this.constante(e.operando); if (v === null) return null;
        const r = { "-": -v, "+": v, "~": ~v, "!": v ? 0 : 1 }[e.operador];
        return e.operador === "!" ? r : ajustar(r, e.tipo);
      }
      case "Condicional": { const c = this.constante(e.condicion); return c === null ? null : this.constante(c ? e.si : e.no); }
      case "OpBinaria": {
        if (e.modo !== "arit" && e.modo !== "cmp" && e.modo !== "logico") return null;
        const a = this.constante(e.izq), b = this.constante(e.der);
        if (a === null || b === null) return null;
        const t = e.tipoOp || e.tipo, flot = esFlotante(t);
        const op = e.operador;
        if (!flot && (op === "/" || op === "%") && b === 0) return null;
        let r;
        switch (op) {
          case "+": r = a + b; break; case "-": r = a - b; break;
          case "*": r = flot ? a * b : Number(BigInt(a) * BigInt(b) & 0xFFFFFFFFn); break;
          case "/": r = flot ? a / b : Math.trunc(a / b); break;
          case "%": r = a - Math.trunc(a / b) * b; break;
          case "<<": r = a << (b & 31); break;
          case ">>": r = t.signo === false ? (a >>> 0) >>> (b & 31) : a >> (b & 31); break;
          case "&": r = a & b; break; case "|": r = a | b; break; case "^": r = a ^ b; break;
          case "<": return +(a < b); case ">": return +(a > b); case "<=": return +(a <= b); case ">=": return +(a >= b);
          case "==": return +(a === b); case "!=": return +(a !== b);
          case "&&": return +(!!a && !!b); case "||": return +(!!a || !!b);
        }
        return ajustar(r, e.tipo);
      }
    }
    return null;
  }
}

/* ---------------- formatos de printf / scanf ---------------- */
const textoBytes = b => new TextDecoder("utf-8").decode(new Uint8Array(b));
function partesPrintf(bytes) {
  const s = textoBytes(bytes), partes = [];
  let texto = [], i = 0;
  const re = /%([-+ 0#]*)(\d+|\*)?(?:\.(\d*|\*))?(hh|h|ll|l|z|j|t|L)?(.?)/y;
  while (i < bytes.length) {
    if (bytes[i] !== 37) { texto.push(bytes[i++]); continue; }
    const sub = textoBytes(bytes.slice(i));
    re.lastIndex = 0;
    const m = re.exec(sub);
    const [todo, flags, ancho, prec, largo, conv] = m;
    if (conv === "%" && !flags && !ancho && prec === undefined) { texto.push(37); i += 2; continue; }
    if (!conv) throw new Error("'%' al final del formato");
    if (ancho === "*" || prec === "*") throw new Error("el ancho o la precisión con '*' no están soportados");
    if (largo === "ll") throw new Error("long long (%lld) no está soportado");
    if (largo === "L") throw new Error("long double (%Lf) no está soportado");
    if (conv === "n") throw new Error("'%n' no está soportado");
    if (!"diouxXcspfFeEgG".includes(conv)) throw new Error(`especificador '%${conv}' no soportado (use %d %i %u %x %X %o %c %s %p %f %e %g %%)`);
    if (texto.length) { partes.push({ texto }); texto = []; }
    partes.push({ conv, flags: flags || "", ancho: ancho ? +ancho : 0, prec: prec === undefined ? -1 : +(prec || 0), largo: largo || "" });
    i += new TextEncoder().encode(todo).length;
  }
  if (texto.length) partes.push({ texto });
  return partes;
}
function partesScanf(bytes) {
  const s = textoBytes(bytes), partes = [];
  const re = /%(\*)?(\d+)?(hh|h|ll|l|L)?(.?)/y;
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === "%") {
      re.lastIndex = i;
      const m = re.exec(s);
      const [todo, sup, ancho, largo, conv] = m;
      if (conv === "%") { partes.push({ literal: 37 }); i += 2; continue; }
      if (!conv) throw new Error("'%' al final del formato");
      if (sup) throw new Error("la supresión de asignación (%*d) no está soportada");
      if (largo === "ll") throw new Error("long long (%lld) no está soportado");
      if (!"diuxcsfeEgG".includes(conv)) throw new Error(`especificador '%${conv}' no soportado (scanf admite %d %i %u %x %c %s %f %lf)`);
      if (largo === "l" && !"fFeEgGdiux".includes(conv)) throw new Error(`'%l${conv}' no está soportado`);
      partes.push({ conv, ancho: ancho ? +ancho : 0, largo: largo || "" });
      i += todo.length;
    } else if (" \t\n\r".includes(c)) { if (!partes.length || !partes[partes.length - 1].espacio) partes.push({ espacio: true }); i++; }
    else { partes.push({ literal: c.charCodeAt(0) }); if (c.charCodeAt(0) > 127) throw new Error("solo se admite texto ASCII en el formato de scanf"); i++; }
  }
  return partes;
}

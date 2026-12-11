"use strict";
/* =====================================================================
   FASE 2: ANALIZADOR SINTÁCTICO (descendente recursivo)
   Construye el árbol sintáctico (AST). Los tipos se guardan "en bruto"
   (especificadores + derivaciones del declarador); el semántico los resuelve.

   Gramática principal (resumida):
     programa       → ( definicion_funcion | declaracion )*
     declaracion    → especificadores ( declarador ( "=" inicializador )? ( "," ... )* )? ";"
     especificadores→ ( typedef | static | extern | const | volatile | void | char | short | int
                       | long | float | double | signed | unsigned | struct_union | enum | NOMBRE_TYPEDEF )+
     declarador     → "*"* ( ID | "(" declarador ")" ) ( "[" expr? "]" | "(" parametros ")" )*
     struct_union   → ( "struct" | "union" ) ID? ( "{" ( especificadores declarador ( "," declarador )* ";" )* "}" )?
     enum           → "enum" ID? ( "{" ID ( "=" expr )? ( "," ID ( "=" expr )? )* ","? "}" )?
     inicializador  → asignacion | "{" inicializador ( "," inicializador )* ","? "}"
     sentencia      → bloque | declaracion | if | while | do | for | switch | return | break
                       | continue | ";" | expresion ";"
     expresion      → asignacion ( "," asignacion )*
     asignacion     → condicional ( op_asig asignacion )?
     condicional    → o_logico ( "?" expresion ":" condicional )?
     ... (|| && | ^ & == != < > <= >= << >> + - * / %) ...
     unaria         → ("++"|"--"|"-"|"+"|"!"|"~"|"&"|"*") unaria | "sizeof" ( "(" tipo ")" | unaria )
                       | "(" tipo ")" unaria  (conversión) | postfija
     postfija       → primaria ( "[" expresion "]" | "(" argumentos ")" | "." ID | "->" ID | "++" | "--" )*
                       | "(" tipo ")" "{" ... "}"   (literal compuesto)
   ===================================================================== */
const N = (k, linea, props) => Object.assign({ k, linea }, props);
const PAL_TIPO = ["VOID", "CHAR", "SHORT", "INT", "LONG", "FLOAT", "DOUBLE", "SIGNED", "UNSIGNED", "STRUCT", "UNION", "ENUM", "BOOL"];
const PAL_ALMACEN = ["TYPEDEF", "STATIC", "EXTERN", "AUTO", "REGISTER"];
const PAL_CALIF = ["CONST", "VOLATILE", "INLINE", "RESTRICT"];
const OPS_ASIG = ["ASIGNACION", "SUMA_ASIG", "RESTA_ASIG", "MULT_ASIG", "DIV_ASIG", "MOD_ASIG",
  "AND_BIT_ASIG", "OR_BIT_ASIG", "XOR_ASIG", "SHL_ASIG", "SHR_ASIG"];

function parsear(tokens) {
  let p = 0;
  const typedefs = new Set(["size_t", "ptrdiff_t", "time_t", "clock_t", "FILE", "int8_t", "uint8_t",
    "int16_t", "uint16_t", "int32_t", "uint32_t"]);           // nombres de tipo de los encabezados estándar
  const act = () => tokens[p];
  const ver = k => tokens[Math.min(p + k, tokens.length - 1)];
  const es = (...t) => t.includes(act().tipo);
  const av = () => { const t = act(); if (t.tipo !== "EOF") p++; return t; };
  const coincide = (...t) => es(...t) ? av() : null;
  const desc = (t = act()) => t.tipo === "EOF" ? "fin de archivo" : `'${Array.isArray(t.valor) ? '"..."' : t.valor}'`;
  const err = (m, t = act()) => { throw new ErrorCompilacion("sintactico", m, t.linea, t.columna); };
  const esperar = (tipo, d) => es(tipo) ? av() : err(`se esperaba ${d}, se encontró ${desc()}`);
  const esTipoTok = t => PAL_TIPO.includes(t.tipo) || PAL_ALMACEN.includes(t.tipo) || PAL_CALIF.includes(t.tipo) ||
    (t.tipo === "ID" && typedefs.has(t.valor));

  /* ---------------- tipos ---------------- */
  function especificadores() {
    const t0 = act();
    const esp = { linea: t0.linea, almacen: null, palabras: [], struct: null, enumer: null, typedef: null, const: false };
    let hayTipo = false;
    while (true) {
      const t = act();
      if (PAL_ALMACEN.includes(t.tipo)) {
        if (esp.almacen && esp.almacen !== t.valor) err(`no se pueden combinar '${esp.almacen}' y '${t.valor}'`);
        esp.almacen = t.valor; av();
      } else if (PAL_CALIF.includes(t.tipo)) { if (t.tipo === "CONST") esp.const = true; av(); }
      else if (t.tipo === "STRUCT" || t.tipo === "UNION") { esp.struct = structUnion(); hayTipo = true; }
      else if (t.tipo === "ENUM") { esp.enumer = enumeracion(); hayTipo = true; }
      else if (PAL_TIPO.includes(t.tipo)) { esp.palabras.push(av().valor); hayTipo = true; }
      else if (t.tipo === "ID" && typedefs.has(t.valor) && !hayTipo) { esp.typedef = av().valor; hayTipo = true; }
      else break;
    }
    if (!hayTipo) err(`se esperaba un tipo (int, char, float, struct...), se encontró ${desc(t0)}`, t0);
    return esp;
  }
  function structUnion() {
    const t = av(), union = t.tipo === "UNION";
    const tag = es("ID") ? av().valor : null;
    let miembros = null;
    if (coincide("LLAVE_IZQ")) {
      miembros = [];
      while (!es("LLAVE_DER", "EOF")) {
        const esp = especificadores();
        const decls = [];
        if (!es("PUNTO_COMA")) {
          do {
            // "int : 3;" es un campo de bits sin nombre (relleno)
            const d = es("DOS_PUNTOS") ? { nombre: null, deriv: [], linea: act().linea } : declarador("nombre");
            if (coincide("DOS_PUNTOS")) d.bits = condicional();
            decls.push(d);
          } while (coincide("COMA"));
        }
        esperar("PUNTO_COMA", "';' después del miembro");
        miembros.push({ esp, decls });
      }
      esperar("LLAVE_DER", "'}' al final del struct");
    } else if (!tag) err(`se esperaba el nombre o el cuerpo de '${t.valor}'`);
    return N("StructSpec", t.linea, { union, tag, miembros });
  }
  function enumeracion() {
    const t = av();
    const tag = es("ID") ? av().valor : null;
    let valores = null;
    if (coincide("LLAVE_IZQ")) {
      valores = [];
      while (!es("LLAVE_DER")) {
        const id = esperar("ID", "nombre de constante del enum");
        const expr = coincide("ASIGNACION") ? condicional() : null;
        valores.push({ nombre: id.valor, expr, linea: id.linea });
        if (!coincide("COMA")) break;
      }
      esperar("LLAVE_DER", "'}' al final del enum");
    } else if (!tag) err("se esperaba el nombre o el cuerpo del enum");
    return N("EnumSpec", t.linea, { tag, valores });
  }
  /* Declarador: devuelve {nombre, deriv, linea}. deriv = derivaciones en el orden en que
     se aplican al tipo base: {k:"ptr"} | {k:"arr", tam} | {k:"func", params, variadic} */
  function declarador(modo) {                     // modo: "nombre" | "abstracto" | "opcional"
    const ptrs = [];
    while (es("MULT")) { av(); ptrs.push({ k: "ptr" }); while (es(...PAL_CALIF)) av(); }
    let nombre = null, linea = act().linea, columna = act().columna, interior = null;
    if (es("ID") && modo !== "abstracto" && !typedefs.has(act().valor)) { const t = av(); nombre = t.valor; linea = t.linea; columna = t.columna; }
    else if (es("ID") && modo === "nombre") { const t = av(); nombre = t.valor; linea = t.linea; columna = t.columna; }
    else if (es("PAREN_IZQ") && (["MULT", "PAREN_IZQ", "CORCH_IZQ"].includes(ver(1).tipo) ||
             (modo !== "abstracto" && ver(1).tipo === "ID" && !typedefs.has(ver(1).valor)))) {
      av(); interior = declarador(modo); esperar("PAREN_DER", "')'");
      nombre = interior.nombre; linea = interior.linea; columna = interior.columna;
    } else if (modo === "nombre") err(`se esperaba un nombre, se encontró ${desc()}`);
    const suf = [];
    while (true) {
      if (coincide("CORCH_IZQ")) {
        const tam = es("CORCH_DER") ? null : asignacion();
        esperar("CORCH_DER", "']'");
        suf.push({ k: "arr", tam });
      } else if (es("PAREN_IZQ")) { av(); suf.push(Object.assign({ k: "func" }, parametros())); }
      else break;
    }
    return { nombre, deriv: [...ptrs, ...suf.reverse(), ...(interior ? interior.deriv : [])], linea, columna };
  }
  function parametros() {
    const params = []; let variadic = false;
    if (es("VOID") && ver(1).tipo === "PAREN_DER") av();
    else if (!es("PAREN_DER")) {
      do {
        if (coincide("ELIPSIS")) { variadic = true; break; }
        const t = act();
        if (!esTipoTok(t)) err(`se esperaba el tipo del parámetro, se encontró ${desc()}`);
        const esp = especificadores();
        const d = declarador("opcional");
        params.push({ esp, nombre: d.nombre, deriv: d.deriv, linea: d.linea || t.linea });
      } while (coincide("COMA"));
    }
    esperar("PAREN_DER", "')'");
    return { params, variadic };
  }
  function nombreDeTipo() {
    const esp = especificadores();
    if (esp.almacen) err(`'${esp.almacen}' no se permite aquí`);
    const d = declarador("abstracto");
    return { esp, deriv: d.deriv, linea: esp.linea };
  }
  function inicializador() {
    const t = act();
    if (coincide("LLAVE_IZQ")) {
      const elems = [];
      while (!es("LLAVE_DER")) {
        if (es("PUNTO") || es("CORCH_IZQ")) err("los inicializadores designados (.campo = ... o [i] = ...) no están soportados");
        elems.push(inicializador());
        if (!coincide("COMA")) break;
      }
      esperar("LLAVE_DER", "'}'");
      return N("ListaInit", t.linea, { elems });
    }
    return asignacion();
  }

  /* ---------------- declaraciones ---------------- */
  function restoDeclaracion(esp, primero, linea) {
    const decls = [];
    let d = primero;
    while (true) {
      const init = coincide("ASIGNACION") ? inicializador() : null;
      decls.push({ nombre: d.nombre, deriv: d.deriv, init, linea: d.linea, columna: d.columna });
      if (!coincide("COMA")) break;
      d = declarador("nombre");
    }
    esperar("PUNTO_COMA", "';'");
    if (esp.almacen === "typedef") decls.forEach(x => typedefs.add(x.nombre));
    return N("Declaracion", linea, { esp, decls });
  }
  function declaracionLocal() {
    const t = act();
    const esp = especificadores();
    if (coincide("PUNTO_COMA")) return N("Declaracion", t.linea, { esp, decls: [] });
    return restoDeclaracion(esp, declarador("nombre"), t.linea);
  }
  function externa() {
    const t = act();
    if (!esTipoTok(t)) err(`se esperaba una función o una declaración global, se encontró ${desc()}`);
    const esp = especificadores();
    if (coincide("PUNTO_COMA")) return N("Declaracion", t.linea, { esp, decls: [] });
    const d = declarador("nombre");
    const ult = d.deriv[d.deriv.length - 1];
    if (ult && ult.k === "func" && es("LLAVE_IZQ")) {
      return N("FuncionDef", d.linea, { esp, nombre: d.nombre, deriv: d.deriv, cuerpo: bloque() });
    }
    return restoDeclaracion(esp, d, t.linea);
  }

  /* ---------------- sentencias ---------------- */
  function bloque() {
    const t = esperar("LLAVE_IZQ", "'{'"), s = [];
    while (!es("LLAVE_DER", "EOF")) s.push(sentencia());
    esperar("LLAVE_DER", "'}'");
    return N("Bloque", t.linea, { sentencias: s });
  }
  function sentenciaUnica() {
    const t = act(), s = sentencia();
    return s.k === "Declaracion" ? N("Bloque", t.linea, { sentencias: [s] }) : s;
  }
  function condParen(pal) { esperar("PAREN_IZQ", `'(' después de ${pal}`); const c = expresion(); esperar("PAREN_DER", "')'"); return c; }
  function sentencia() {
    const t = act();
    if (esTipoTok(t) && !(t.tipo === "ID" && ver(1).tipo === "DOS_PUNTOS")) return declaracionLocal();
    if (es("LLAVE_IZQ")) return bloque();
    if (coincide("PUNTO_COMA")) return N("SentenciaVacia", t.linea, {});
    if (coincide("IF")) {
      const c = condParen("if"), e = sentenciaUnica();
      return N("Si", t.linea, { condicion: c, entonces: e, sino: coincide("ELSE") ? sentenciaUnica() : null });
    }
    if (coincide("WHILE")) { const c = condParen("while"); return N("Mientras", t.linea, { condicion: c, cuerpo: sentenciaUnica() }); }
    if (coincide("DO")) {
      const cuerpo = sentenciaUnica();
      esperar("WHILE", "'while' después del cuerpo de 'do'");
      const c = condParen("while"); esperar("PUNTO_COMA", "';'");
      return N("HacerMientras", t.linea, { cuerpo, condicion: c });
    }
    if (coincide("FOR")) {
      esperar("PAREN_IZQ", "'(' después de for");
      let inicio = null;
      if (esTipoTok(act())) inicio = declaracionLocal();
      else { if (!es("PUNTO_COMA")) inicio = expresion(); esperar("PUNTO_COMA", "';'"); }
      const cond = es("PUNTO_COMA") ? null : expresion(); esperar("PUNTO_COMA", "';'");
      const paso = es("PAREN_DER") ? null : expresion(); esperar("PAREN_DER", "')'");
      return N("Para", t.linea, { inicio, condicion: cond, paso, cuerpo: sentenciaUnica() });
    }
    if (coincide("SWITCH")) {
      const expr = condParen("switch");
      esperar("LLAVE_IZQ", "'{' después de switch (...)");
      const casos = [];
      while (!es("LLAVE_DER", "EOF")) {
        const c = act();
        if (coincide("CASE")) {
          const valor = condicional();
          esperar("DOS_PUNTOS", "':' después del valor de case");
          casos.push(N("Caso", c.linea, { valor, sentencias: [] }));
        } else if (coincide("DEFAULT")) {
          esperar("DOS_PUNTOS", "':' después de default");
          casos.push(N("Caso", c.linea, { valor: null, sentencias: [] }));
        } else {
          if (!casos.length) err(`se esperaba 'case' o 'default' al inicio del switch, se encontró ${desc()}`, c);
          casos[casos.length - 1].sentencias.push(sentencia());
        }
      }
      esperar("LLAVE_DER", "'}' al final del switch");
      return N("Switch", t.linea, { expresion: expr, casos });
    }
    if (es("CASE", "DEFAULT")) err(`'${t.valor}' fuera de un switch`);
    if (coincide("RETURN")) { const v = es("PUNTO_COMA") ? null : expresion(); esperar("PUNTO_COMA", "';'"); return N("Retorno", t.linea, { valor: v }); }
    if (coincide("BREAK")) { esperar("PUNTO_COMA", "';'"); return N("Romper", t.linea, {}); }
    if (coincide("CONTINUE")) { esperar("PUNTO_COMA", "';'"); return N("Continuar", t.linea, {}); }
    if (es("GOTO") || (es("ID") && ver(1).tipo === "DOS_PUNTOS")) err("goto y las etiquetas no están soportados");
    const e = expresion(); esperar("PUNTO_COMA", "';'");
    return N("SentenciaExpr", t.linea, { expresion: e });
  }

  /* ---------------- expresiones ---------------- */
  function expresion() {
    let e = asignacion();
    while (es("COMA")) { const t = av(); e = N("Coma", t.linea, { izq: e, der: asignacion() }); }
    return e;
  }
  function asignacion() {
    const izq = condicional();
    if (es(...OPS_ASIG)) { const op = av(); return N("Asignacion", op.linea, { operador: op.valor, objetivo: izq, valor: asignacion() }); }
    return izq;
  }
  function condicional() {
    const cond = oLogico();
    if (es("INTERROGACION")) {
      const t = av(); const si = expresion();
      esperar("DOS_PUNTOS", "':' del operador condicional (c ? a : b)");
      return N("Condicional", t.linea, { condicion: cond, si, no: condicional() });
    }
    return cond;
  }
  const binaria = (sigf, ...ops) => () => {
    let izq = sigf();
    while (es(...ops)) { const op = av(); izq = N("OpBinaria", op.linea, { operador: op.valor, izq, der: sigf() }); }
    return izq;
  };
  function unaria() {
    const t = act();
    if (es("INCREMENTO", "DECREMENTO")) { av(); return N("IncDec", t.linea, { operador: t.valor, prefijo: true, objetivo: unaria() }); }
    if (es("RESTA", "SUMA", "NOT", "NOT_BIT", "AND_BIT", "MULT")) { av(); return N("OpUnaria", t.linea, { operador: t.valor, operando: unaria() }); }
    if (coincide("SIZEOF")) {
      if (es("PAREN_IZQ") && esTipoTok(ver(1))) { av(); const tn = nombreDeTipo(); esperar("PAREN_DER", "')'"); return N("Sizeof", t.linea, { tipoNodo: tn }); }
      return N("Sizeof", t.linea, { expr: unaria() });
    }
    if (es("PAREN_IZQ") && esTipoTok(ver(1))) {
      av(); const tn = nombreDeTipo(); esperar("PAREN_DER", "')'");
      if (es("LLAVE_IZQ")) return postfijaDesde(N("LiteralCompuesto", t.linea, { tipoNodo: tn, init: inicializador() }));
      return N("Cast", t.linea, { tipoNodo: tn, expr: unaria() });
    }
    return postfijaDesde(primaria());
  }
  function postfijaDesde(e) {
    while (true) {
      const t = act();
      if (coincide("CORCH_IZQ")) { const i = expresion(); esperar("CORCH_DER", "']'"); e = N("Indice", t.linea, { base: e, indice: i }); }
      else if (coincide("PAREN_IZQ")) {
        const args = [];
        if (!es("PAREN_DER")) { args.push(asignacion()); while (coincide("COMA")) args.push(asignacion()); }
        esperar("PAREN_DER", "')'");
        e = N("Llamada", t.linea, { func: e, argumentos: args });
      }
      else if (coincide("PUNTO")) e = N("Miembro", t.linea, { base: e, campo: esperar("ID", "nombre del campo").valor, flecha: false });
      else if (coincide("FLECHA")) e = N("Miembro", t.linea, { base: e, campo: esperar("ID", "nombre del campo").valor, flecha: true });
      else if (es("INCREMENTO", "DECREMENTO")) { av(); e = N("IncDec", t.linea, { operador: t.valor, prefijo: false, objetivo: e }); }
      else return e;
    }
  }
  function primaria() {
    const t = act();
    if (coincide("NUM")) return N("Literal", t.linea, { tipo: t.tipoNum, valor: t.valor });
    if (coincide("FLOT")) return N("Literal", t.linea, { tipo: t.tipoNum, valor: t.valor });
    if (coincide("CARACTER")) return N("Literal", t.linea, { tipo: T.int, valor: t.valor, esCaracter: true });
    if (coincide("CADENA")) { let b = t.valor.slice(); while (es("CADENA")) b = b.concat(av().valor); return N("Cadena", t.linea, { bytes: b }); }
    if (coincide("ID")) return N("Ident", t.linea, { nombre: t.valor, columna: t.columna });
    if (coincide("PAREN_IZQ")) { const e = expresion(); esperar("PAREN_DER", "')'"); return e; }
    err(`se esperaba una expresión, se encontró ${desc(t)}`, t);
  }
  const multiplicativa = binaria(unaria, "MULT", "DIV", "MOD");
  const aditiva = binaria(multiplicativa, "SUMA", "RESTA");
  const desplazamiento = binaria(aditiva, "SHL", "SHR");
  const relacional = binaria(desplazamiento, "MENOR", "MENOR_IGUAL", "MAYOR", "MAYOR_IGUAL");
  const igualdad = binaria(relacional, "IGUAL", "DIFERENTE");
  const yBits = binaria(igualdad, "AND_BIT");
  const xorBits = binaria(yBits, "XOR");
  const oBits = binaria(xorBits, "OR_BIT");
  const yLogico = binaria(oBits, "AND");
  const oLogico = binaria(yLogico, "OR");

  const decls = [];
  while (!es("EOF")) decls.push(externa());
  return N("Programa", 1, { declaraciones: decls });
}

"use strict";
/* =====================================================================
   FASE 4: GENERADOR DE CÓDIGO RISC-V
   Traduce el AST anotado a ensamblador RV32 (sintaxis de RARS).
   Convenciones (ABI estándar ilp32d):
     a0-a7 argumentos enteros/punteros, fa0-fa7 argumentos float/double,
     a0 / fa0 valor de retorno, ra dirección de retorno, sp pila, s0 marco.
     t0 acumulador entero (también direcciones), ft0 acumulador flotante,
     t1, t2, ft1 operandos; t6 auxiliar para desplazamientos grandes.
   Los struct se manejan por dirección: se pasan como puntero a una copia y
   las funciones que devuelven un struct reciben en a0 dónde escribirlo.
   ===================================================================== */
const ISAS = ["monociclo", "multiciclo", "mips_mono", "mips_multi", "arm_mono", "arm_multi", "segmentado", "segmentado_nop", "rv32imfd", "rv32im", "rv32i"];
const RESERVADOS_ASM = new Set(["add","addi","sub","and","andi","or","ori","xor","xori","sll","slli","srl","srli","sra","srai",
  "slt","slti","sltu","sltiu","lw","lh","lb","lbu","lhu","sw","sh","sb","beq","bne","blt","bge","bltu","bgeu","beqz","bnez",
  "j","jal","jalr","jr","call","ret","li","la","mv","neg","not","nop","seqz","snez","mul","div","rem","divu","remu","lui",
  "auipc","ecall","ebreak","b","tail","ble","bgt","fence","zero","ra","sp","gp","tp","fp","pc","main"]);
for (const [p, n] of [["t", 7], ["s", 12], ["a", 8], ["x", 32], ["f", 32], ["ft", 12], ["fs", 12], ["fa", 8]]) for (let i = 0; i < n; i++) RESERVADOS_ASM.add(p + i);
const ECALL = { int: 1, cadena: 4, char: 11, hex: 34, sin_signo: 36, salir: 93 };
const SALTO_INV = { "<": "bge", ">=": "blt", ">": "ble", "<=": "bgt", "==": "bne", "!=": "beq" };
const SALTO_DIR = { "<": "blt", ">=": "bge", ">": "bgt", "<=": "ble", "==": "beq", "!=": "bne" };
const SIN_SIGNO = { bge: "bgeu", blt: "bltu", ble: "bleu", bgt: "bgtu", beq: "beq", bne: "bne" };

class GeneradorRISCV {
  /* opciones.ecall: solo para las pruebas automáticas del procesador del curso (deja usar printf) */
  constructor(isa = "rv32imfd", comentarios = true, opciones = {}) {
    this.isa = isa; this.comentarios = comentarios;
    // procesador del curso: RV32I sin jal/jalr/lui/ecall; curso.js baja el resultado a sus 33 instrucciones
    this.esCurso = esModoCurso(isa);
    this.ecallPruebas = !!opciones.ecall;
    this.mulSoftware = isa === "rv32i" || this.esCurso;      // sin extensión M
    this.texto = []; this.datos = []; this.cadenas = new Map(); this.flotantes = new Map();
    this.cont = 0; this.rutinas = new Set(); this.bucles = []; this.pila = [];
  }
  err(linea, m) { throw new ErrorCompilacion("generacion", m, linea); }

  /* ---------------- emisión ---------------- */
  e(instr, com = "") {
    // el ABI pide sp alineado a 16 al llamar: si hay temporales en la pila, se rellena
    const llamada = /^call\s/.test(instr) || instr === "jalr t0";
    const prof = llamada ? this.pila.reduce((s, x) => s + x, 0) : 0;
    const relleno = prof % 16 ? 16 - prof % 16 : 0;
    if (relleno) this.texto.push(`    addi sp, sp, -${relleno}`.padEnd(34) + (this.comentarios ? "# alinear la pila a 16 para la llamada" : ""));
    let l = "    " + instr; if (com && this.comentarios) l = l.padEnd(34) + "# " + com; this.texto.push(l);
    if (relleno) this.texto.push(`    addi sp, sp, ${relleno}`);
  }
  etiqueta(n) { this.texto.push(n + ":"); }
  comentario(t) { if (this.comentarios) this.texto.push("    # " + t); }
  nueva(d) { this.cont++; return `L${this.cont}_${d}`; }
  usar(r) { this.rutinas.add(r); }
  cargarInm(reg, v, com = "") {
    this.e(`li ${reg}, ${a32(v)}`, com);
  }
  copiarReg(d, f, com = "") { this.e(`mv ${d}, ${f}`, com); }
  saltoIncond(etq, com = "") {
    if (this.esCurso) this.e(`beq zero, zero, ${etq}`, com);     // como en las presentaciones: no hay jal
    else this.e(`j ${etq}`, com);
  }
  mem(ins, reg, desp, base = "s0", com = "") {
    if (cabe12(desp)) this.e(`${ins} ${reg}, ${desp}(${base})`, com);
    else { this.cargarInm("t6", desp); this.e(`add t6, t6, ${base}`); this.e(`${ins} ${reg}, 0(t6)`, com); }
  }
  sumarInm(d, f, v, com = "") {
    if (v === 0 && d === f) return;
    if (cabe12(v)) this.e(`addi ${d}, ${f}, ${v}`, com);
    else { this.cargarInm("t6", v); this.e(`add ${d}, ${f}, t6`, com); }
  }
  etqFunc(n) { return RESERVADOS_ASM.has(n) && n !== "main" ? "f_" + n : n; }
  cadena(bytes) {
    const k = bytes.join(",");
    if (!this.cadenas.has(k)) this.cadenas.set(k, { etq: `str_${this.cadenas.size}`, bytes });
    return this.cadenas.get(k).etq;
  }
  flotante(v, doble) {
    const k = (doble ? "d" : "s") + Object.is(v, -0) + v;
    if (!this.flotantes.has(k)) this.flotantes.set(k, { etq: `flt_${this.flotantes.size}`, v, doble });
    return this.flotantes.get(k).etq;
  }
  exigirFlotante(linea) {
    if (this.isa !== "rv32imfd") this.err(linea, esModoCurso(this.isa)
      ? `float y double necesitan las extensiones F y D (punto flotante), que el procesador ${NOMBRE_MODO[this.isa] || this.isa} no tiene; usa enteros`
      : `float y double necesitan las extensiones F y D; elige la ISA RV32IMFD (ahora es ${this.isa.toUpperCase()})`);
  }

  /* pila de temporales: se lleva la cuenta para alinear los double a 8 bytes */
  push(clase, reg) {
    if (clase === "d") {
      const prof = this.pila.reduce((s, x) => s + x, 0);
      const relleno = prof % 8 ? 4 : 0;
      this.e(`addi sp, sp, -${8 + relleno}`);
      this.e(`fsd ${reg || "ft0"}, 0(sp)`, "push");
      this.pila.push(8 + relleno);
    } else {
      this.e("addi sp, sp, -4");
      this.e(`${clase === "s" ? "fsw" : "sw"} ${reg || (clase === "s" ? "ft0" : "t0")}, 0(sp)`, "push");
      this.pila.push(4);
    }
  }
  pop(clase, reg) {
    const tam = this.pila.pop();
    this.e(`${clase === "d" ? "fld" : clase === "s" ? "flw" : "lw"} ${reg}, 0(sp)`, "pop");
    this.e(`addi sp, sp, ${tam}`);
  }

  /* ---------------- programa ---------------- */
  generar(prog) {
    this.prog = prog;
    for (const s of prog.globales) this.global(s);
    for (const f of prog.funciones) this.funcion(f);
    const main = prog.funciones.find(f => f.nombre === "main");
    const conArgs = main && main.sim.conArgs;
    const nombresRt = new Set([...prog.biblioteca, ...this.rutinas]);
    if (!this.mulSoftware) nombresRt.delete("__mulsi3"), nombresRt.delete("__divmodsi4"), nombresRt.delete("__udivmodsi4");
    const rt = rutinasNecesarias([...nombresRt]);
    this.rutinasUsadas = rt;
    const datosRt = rt.flatMap(r => RUNTIME[r].datos);
    const entorno = this.esCurso ? `procesador del curso: ${NOMBRE_MODO[this.isa]}` : "RARS (ecall)";
    const sal = ["# " + "=".repeat(66), "#  Código generado por el compilador C -> RISC-V",
      `#  ISA destino: ${this.esCurso ? "RV32I del curso (33 instrucciones)" : this.isa.toUpperCase()}   |   Entorno: ${entorno}`, "# " + "=".repeat(66), "", "    .data", ...this.datos];
    for (const { etq, bytes } of this.cadenas.values()) { sal.push(etq + ":"); sal.push("    " + this.directivaCadena(bytes)); }
    if (this.flotantes.size) {
      sal.push("    .align 3");                  // primero los double (8 bytes), luego los float
      const lista = [...this.flotantes.values()].sort((a, b) => b.doble - a.doble);
      for (const { etq, v, doble } of lista) { sal.push(etq + ":"); sal.push(`    ${doble ? ".double" : ".float"} ${this.textoFlotante(v)}`); }
    }
    if (conArgs) sal.push("    .align 2", "__argv:                           # argv para main(argc, argv)", "    .word __arg0, 0", "__arg0:", '    .asciz "programa"');
    sal.push(...datosRt);
    if (this.esCurso) {
      // no hay ecall: el programa termina en un salto a sí mismo y el resultado queda en a0 y en memoria
      sal.push("", "    .text", "    .globl _start", "    .globl main",
        "# Punto de entrada (dirección 0): pila al final de la memoria de datos, llama a main y se detiene", "_start:",
        `    li sp, ${SP_CURSO}                    # sp = ${SP_CURSO} (4 KiB de datos)`);
      if (conArgs) sal.push("    li a0, 1                      # argc", "    la a1, __argv                 # argv");
      sal.push("    call main", "__fin:", "    beq zero, zero, __fin         # fin: salto a sí mismo (a0 = valor de main)", "");
    } else {
      sal.push("", "    .text", "    .globl _start", "    .globl main",
        "# Punto de entrada: llama a main y termina con su valor de retorno", "_start:",
        "    andi sp, sp, -16              # pila alineada a 16 bytes (ABI; RARS empieza en 0x7fffeffc)");
      if (conArgs) sal.push("    li a0, 1                      # argc", "    la a1, __argv                 # argv");
      sal.push("    call main", `    li a7, ${ECALL.salir}                      # Exit2: código de salida en a0`, "    ecall", "");
    }
    sal.push(...this.texto);
    for (const r of rt) sal.push("", ...RUNTIME[r].texto);
    return sal.join("\n") + "\n";
  }
  textoFlotante(v) {
    if (!isFinite(v)) return v > 0 ? "inf" : v < 0 ? "-inf" : "nan";
    let s = String(v);
    if (!/[.eE]/.test(s)) s += ".0";
    return s;
  }
  directivaCadena(bytes) {
    const esc = { 10: "\\n", 9: "\\t", 34: '\\"', 92: "\\\\" };
    if (bytes.every(b => esc[b] || (b >= 32 && b < 127)))
      return '.asciz "' + bytes.map(b => esc[b] || String.fromCharCode(b)).join("") + '"';
    return ".byte " + bytes.map(byteConSigno).join(", ") + ", 0";
  }

  /* ---------------- variables globales y static ---------------- */
  global(sim) {
    const t = sim.tipo;
    if (esError(t) || !esCompleto(t)) return;
    const alin = Math.max(t.alin, 1);
    this.datos.push(`    .align ${alin >= 8 ? 3 : alin >= 4 ? 2 : alin >= 2 ? 1 : 0}`);
    this.datos.push(`${sim.etiqueta}:`.padEnd(34) + `# ${textoTipo(t)} ${sim.nombre}`);
    // los campos de bits que comparten unidad se combinan en una sola constante
    const items = [];
    for (const it of sim.init ? sim.init.items.slice().sort((a, b) => a.desp - b.desp) : []) {
      if (!it.bits) { items.push(it); continue; }
      const mascara = 2 ** it.bits.ancho - 1;
      const v = typeof it.constante === "number" ? ((it.constante & mascara) * 2 ** it.bits.pos) : 0;
      const previo = items.find(x => x.unidad && x.desp === it.desp);
      if (previo) previo.constante = (previo.constante | v) >>> 0;
      else items.push({ desp: it.desp, tipo: this.unidadBits(it.tipo), constante: v >>> 0, unidad: true });
    }
    let pos = 0;
    const espacio = hasta => { if (hasta > pos) this.datos.push(`    .space ${hasta - pos}`); pos = Math.max(pos, hasta); };
    for (const it of items) {
      espacio(it.desp);
      if (it.bytes) {
        const b = it.bytes;
        const fin = b.indexOf(0);
        if (fin === b.length - 1 && b.length > 1) this.datos.push("    " + this.directivaCadena(b.slice(0, -1)));
        else this.datos.push("    .byte " + b.map(byteConSigno).join(", "));
        pos = it.desp + b.length;
        continue;
      }
      const c = it.constante, tt = it.tipo;
      let dir, val;
      if (typeof c === "number") {
        if (esFlotante(tt)) { this.exigirFlotante(sim.linea); dir = tt.tam === 8 ? ".double" : ".float"; val = this.textoFlotante(c); }
        else { dir = tt.tam === 1 ? ".byte" : tt.tam === 2 ? ".half" : ".word"; val = tt.tam === 1 ? byteConSigno(c & 255) : tt.tam === 2 ? ((c << 16) >> 16) : a32(c); }
      } else if (c && c.cadena) { dir = ".word"; val = this.cadena(c.cadena); }
      else if (c && c.etiqueta) { dir = ".word"; val = c.func ? this.etqFunc(c.etiqueta) : c.etiqueta; }
      else continue;
      this.datos.push(`    ${dir} ${val}`);
      pos = it.desp + tt.tam;
    }
    espacio(t.tam);
  }

  /* ---------------- funciones ---------------- */
  reservar(tam, alin) {
    this.usado = Math.ceil((this.usado + tam) / Math.max(alin, 1)) * Math.max(alin, 1);
    return -this.usado;
  }
  funcion(f) {
    const sim = f.sim, ft = sim.tipo, etq = this.etqFunc(f.nombre);
    this.funcionActual = f; this.etqFin = etq + "_fin"; this.usado = 8; this.pila = [];
    // parámetros: registros enteros y flotantes por separado
    let ri = 0, rf = 0;
    const entrada = [];
    if (esStruct(ft.ret)) { this.dirRetorno = this.reservar(4, 4); entrada.push({ reg: `a${ri++}`, ins: "sw", desp: this.dirRetorno, com: "dirección donde va el struct de retorno" }); }
    f.paramsSim.forEach(p => {
      const c = claseDe(p.tipo);
      if (c === "s" || c === "d") {
        this.exigirFlotante(p.linea);
        if (rf > 7) this.err(p.linea, `'${f.nombre}' tiene más de 8 parámetros flotantes (registros fa0-fa7)`);
        p.desp = this.reservar(p.tipo.tam, p.tipo.alin);
        entrada.push({ reg: `fa${rf++}`, ins: c === "d" ? "fsd" : "fsw", desp: p.desp, com: `parámetro ${p.nombre}` });
      } else {
        if (ri > 7) this.err(p.linea, `'${f.nombre}' tiene más de 8 parámetros enteros/punteros (registros a0-a7)`);
        p.desp = this.reservar(p.tipo.tam, p.tipo.alin);
        if (c === "struct") entrada.push({ reg: `a${ri++}`, struct: p.tipo, desp: p.desp, com: `parámetro ${p.nombre} (copia del struct)` });
        else entrada.push({ reg: `a${ri++}`, ins: ["sb", "sh", "", "sw"][p.tipo.tam - 1], desp: p.desp, com: `parámetro ${p.nombre}` });
      }
    });
    for (const l of f.locales) {
      l.desp = this.reservar(l.tipo.tam || 4, l.tipo.alin || 4);
    }
    const firma = f.paramsSim.map(p => `${textoTipo(p.tipo)} ${p.nombre}`).join(", ");
    this.texto.push("", "# " + "-".repeat(66));
    const iCab = this.texto.length;
    this.texto.push("", "# " + "-".repeat(66));
    this.etiqueta(etq);
    const iPro = this.texto.length;
    for (const s of f.cuerpo.sentencias) this.sentencia(s);
    if (f.nombre === "main") this.cargarInm("a0", 0, "main devuelve 0 por defecto");
    const F = Math.ceil(this.usado / 16) * 16;
    this.texto[iCab] = `# ${textoTipo(ft.ret)} ${f.nombre}(${firma})      [marco: ${F} bytes]`;
    // prólogo (se inserta ahora que se conoce el tamaño del marco)
    const cuerpo = this.texto.splice(iPro);
    this.sumarInm("sp", "sp", -F, "reservar marco");
    if (cabe12(F)) { this.e(`sw ra, ${F - 4}(sp)`, "guardar dirección de retorno"); this.e(`sw s0, ${F - 8}(sp)`, "guardar s0 del llamador"); }
    else { this.sumarInm("t6", "sp", F); this.e("sw ra, -4(t6)", "guardar dirección de retorno"); this.e("sw s0, -8(t6)", "guardar s0 del llamador"); }
    this.sumarInm("s0", "sp", F, "s0 = inicio del marco");
    for (const x of entrada) {
      if (x.struct) { this.e(`mv t1, ${x.reg}`, x.com); this.sumarInm("t2", "s0", x.desp); this.copiar("t2", "t1", x.struct.tam); }
      else this.mem(x.ins, x.reg, x.desp, "s0", x.com);
    }
    this.texto.push(...cuerpo);
    this.etiqueta(this.etqFin);
    if (cabe12(F)) {
      this.e(`lw ra, ${F - 4}(sp)`, "restaurar dirección de retorno"); this.e(`lw s0, ${F - 8}(sp)`, "restaurar s0");
      this.e(`addi sp, sp, ${F}`, "liberar marco");
    } else {
      this.e("lw ra, -4(s0)", "restaurar dirección de retorno"); this.e("mv t6, s0");
      this.e("lw s0, -8(s0)", "restaurar s0"); this.e("mv sp, t6", "liberar marco");
    }
    this.e("ret");
  }
  /* copia 'tam' bytes de [orig] a [dest] (registros); usa t3-t5 */
  copiar(dest, orig, tam) {
    const palabras = Math.floor(tam / 4), resto = tam % 4;
    if (palabras <= 8) {
      for (let i = 0; i < palabras; i++) { this.e(`lw t3, ${i * 4}(${orig})`); this.e(`sw t3, ${i * 4}(${dest})`); }
    } else {
      const l = this.nueva("copia");
      this.e(`mv t4, ${orig}`); this.e(`mv t5, ${dest}`); this.e(`li t3, ${palabras}`, `copiar ${tam} bytes`);
      this.etiqueta(l);
      this.e("lw t6, 0(t4)"); this.e("sw t6, 0(t5)"); this.e("addi t4, t4, 4"); this.e("addi t5, t5, 4");
      this.e("addi t3, t3, -1"); this.e(`bnez t3, ${l}`);
    }
    for (let i = 0; i < resto; i++) { const d = palabras * 4 + i; this.e(`lbu t3, ${d}(${orig})`); this.e(`sb t3, ${d}(${dest})`); }
  }

  /* ---------------- sentencias ---------------- */
  sentencia(s) { this["s_" + s.k](s); }
  s_Bloque(n) { n.sentencias.forEach(s => this.sentencia(s)); }
  s_SentenciaVacia() {}
  s_Declaracion(n) {
    for (const { sim, init } of n.vars || []) {
      if (!init || sim.almacen !== "local") continue;
      this.comentario(`l.${sim.linea}: inicializar ${sim.nombre}`);
      this.inicializar(sim.desp, sim.tipo, init);
    }
  }
  /* escribe un inicializador normalizado en el marco a partir de s0+desp */
  inicializar(desp, tipo, init) {
    if (init.agregado) this.ceros(desp, tipo.tam);
    for (const it of init.items) {
      const d = desp + it.desp;
      if (it.bytes) { it.bytes.forEach((b, i) => { if (b) { this.e(`li t0, ${byteConSigno(b)}`, b < 128 ? pyRepr(String.fromCharCode(b)) : `byte UTF-8 0x${b.toString(16)}`); this.mem("sb", "t0", d + i); } }); continue; }
      if (esStruct(it.tipo)) { this.gen(it.expr); this.sumarInm("t1", "s0", d); this.copiar("t1", "t0", it.tipo.tam); continue; }
      if (it.bits) { this.gen(it.expr); this.sumarInm("t1", "s0", d); this.insertarBits("t1", "t0", it.bits, it.tipo); continue; }
      this.gen(it.expr);
      this.guardar(it.tipo, "s0", d);
    }
  }
  ceros(desp, tam) {
    if (tam <= 64 && desp % 4 === 0 && tam % 4 === 0) { for (let i = 0; i < tam; i += 4) this.mem("sw", "zero", desp + i); return; }
    if (tam <= 16) { for (let i = 0; i < tam; i++) this.mem("sb", "zero", desp + i); return; }
    this.usar("memset");
    this.sumarInm("a0", "s0", desp); this.e("li a1, 0"); this.e(`li a2, ${tam}`); this.e("call memset", "poner en cero");
  }
  s_SentenciaExpr(n) { this.comentario(`l.${n.linea}`); this.gen(n.expresion); }
  s_Si(n) {
    this.comentario(`l.${n.linea}: if`);
    const sino = this.nueva("sino"), fin = n.sino ? this.nueva("finsi") : sino;
    this.saltarSiFalso(n.condicion, sino);
    this.sentencia(n.entonces);
    if (n.sino) { this.saltoIncond(fin); this.etiqueta(sino); this.sentencia(n.sino); }
    this.etiqueta(fin);
  }
  s_Mientras(n) {
    this.comentario(`l.${n.linea}: while`);
    const ini = this.nueva("while"), fin = this.nueva("finwhile");
    this.etiqueta(ini); this.saltarSiFalso(n.condicion, fin);
    this.bucles.push([ini, fin]); this.sentencia(n.cuerpo); this.bucles.pop();
    this.saltoIncond(ini); this.etiqueta(fin);
  }
  s_HacerMientras(n) {
    this.comentario(`l.${n.linea}: do-while`);
    const ini = this.nueva("do"), cond = this.nueva("docond"), fin = this.nueva("findo");
    this.etiqueta(ini);
    this.bucles.push([cond, fin]); this.sentencia(n.cuerpo); this.bucles.pop();
    this.etiqueta(cond); this.saltarSiVerdadero(n.condicion, ini); this.etiqueta(fin);
  }
  s_Para(n) {
    this.comentario(`l.${n.linea}: for`);
    if (n.inicio) n.inicio.k === "Declaracion" ? this.sentencia(n.inicio) : this.gen(n.inicio);
    const cond = this.nueva("for"), paso = this.nueva("forpaso"), fin = this.nueva("finfor");
    this.etiqueta(cond);
    if (n.condicion) this.saltarSiFalso(n.condicion, fin);
    this.bucles.push([paso, fin]); this.sentencia(n.cuerpo); this.bucles.pop();
    this.etiqueta(paso);
    if (n.paso) this.gen(n.paso);
    this.saltoIncond(cond); this.etiqueta(fin);
  }
  s_Switch(n) {
    this.comentario(`l.${n.linea}: switch`);
    const fin = this.nueva("finswitch");
    const etqs = n.casos.map(c => this.nueva(c.valor === null ? "default" : "case"));
    this.gen(n.expresion);
    let destDefault = fin;
    n.casos.forEach((c, i) => {
      if (c.valor === null) destDefault = etqs[i];
      else if (c.valor_constante === 0) this.e(`beqz t0, ${etqs[i]}`, "case 0");
      else { this.cargarInm("t1", c.valor_constante); this.e(`beq t0, t1, ${etqs[i]}`, `case ${c.valor_constante}`); }
    });
    this.saltoIncond(destDefault, destDefault !== fin ? "default" : "ningún case coincide");
    const continuar = this.bucles.length ? this.bucles[this.bucles.length - 1][0] : null;
    this.bucles.push([continuar, fin]);
    n.casos.forEach((c, i) => { this.etiqueta(etqs[i]); c.sentencias.forEach(s => this.sentencia(s)); });
    this.bucles.pop();
    this.etiqueta(fin);
  }
  s_Romper() { this.saltoIncond(this.bucles[this.bucles.length - 1][1], "break"); }
  s_Continuar() {
    for (let i = this.bucles.length - 1; i >= 0; i--) if (this.bucles[i][0]) { this.saltoIncond(this.bucles[i][0], "continue"); return; }
  }
  s_Retorno(n) {
    this.comentario(`l.${n.linea}: return`);
    if (n.valor) {
      const c = claseDe(n.valor.tipo);
      this.gen(n.valor);
      if (c === "i") this.copiarReg("a0", "t0", "valor de retorno");
      else if (c === "s") this.e("fmv.s fa0, ft0", "valor de retorno");
      else if (c === "d") this.e("fmv.d fa0, ft0", "valor de retorno");
      else if (c === "struct") {
        this.mem("lw", "t1", this.dirRetorno, "s0", "destino del struct");
        this.copiar("t1", "t0", n.valor.tipo.tam);
        this.e("mv a0, t1");
      }
    }
    this.saltoIncond(this.etqFin);
  }

  /* ---------------- acceso a memoria por tipo ---------------- */
  cargar(tipo, base, desp, reg) {
    if (esFlotante(tipo)) { this.mem(tipo.tam === 8 ? "fld" : "flw", reg || "ft0", desp, base); return; }
    const ins = esPuntero(tipo) || tipo.tam === 4 ? "lw" : tipo.tam === 2 ? (tipo.signo ? "lh" : "lhu") : (tipo.signo ? "lb" : "lbu");
    this.mem(ins, reg || "t0", desp, base);
  }
  guardar(tipo, base, desp, reg, com = "") {
    if (esFlotante(tipo)) { this.mem(tipo.tam === 8 ? "fsd" : "fsw", reg || "ft0", desp, base, com); return; }
    const ins = esPuntero(tipo) || tipo.tam === 4 ? "sw" : tipo.tam === 2 ? "sh" : "sb";
    this.mem(ins, reg || "t0", desp, base, com);
  }
  esLocal(e) { return e.k === "Ident" && e.sim && e.sim.cat === "var" && (e.sim.almacen === "local" || e.sim.almacen === "param"); }
  esGlobal(e) { return e.k === "Ident" && e.sim && e.sim.cat === "var" && !!e.sim.etiqueta; }
  /* expresiones enteras que se cargan en cualquier registro sin usar temporales */
  esSimple(e) {
    if (claseDe(e.tipo) !== "i") return false;
    if (e.k === "Literal") return true;
    if (e.k === "Ident") return this.esLocal(e) || this.esGlobal(e);
    if (e.k === "Decay") return e.expr.k === "Cadena" || (e.expr.k === "Ident" && e.expr.sim && (e.expr.sim.cat === "func" || this.esLocal(e.expr) || this.esGlobal(e.expr)));
    if (e.k === "Conv" && esPuntero(e.tipo) && esPuntero(e.expr.tipo)) return this.esSimple(e.expr);
    return false;
  }
  cargarSimple(e, reg) {
    if (e.k === "Literal") { this.cargarInm(reg, e.valor); return; }
    if (e.k === "Conv") return this.cargarSimple(e.expr, reg);
    if (e.k === "Decay") {
      const x = e.expr;
      if (x.k === "Cadena") this.e(`la ${reg}, ${this.cadena(x.bytes)}`);
      else if (x.sim.cat === "func") this.e(`la ${reg}, ${this.etqFunc(x.sim.nombre)}`);
      else if (this.esLocal(x)) this.sumarInm(reg, "s0", x.sim.desp, `&${x.sim.nombre}[0]`);
      else this.e(`la ${reg}, ${x.sim.etiqueta}`, `&${x.sim.nombre}[0]`);
      return;
    }
    const s = e.sim;
    if (this.esLocal(e)) this.cargar(s.tipo, "s0", s.desp, reg);
    else { this.e(`la ${reg}, ${s.etiqueta}`); this.cargar(s.tipo, reg, 0, reg); }
  }

  /* ---------------- direcciones (valores-l) ---------------- */
  direccion(e) {
    switch (e.k) {
      case "Ident":
        if (e.sim.cat === "func") { this.e(`la t0, ${this.etqFunc(e.sim.nombre)}`); return; }
        if (this.esLocal(e)) this.sumarInm("t0", "s0", e.sim.desp, `&${e.sim.nombre}`);
        else this.e(`la t0, ${e.sim.etiqueta}`, `&${e.sim.nombre}`);
        return;
      case "Cadena": this.e(`la t0, ${this.cadena(e.bytes)}`); return;
      case "Indice": {
        const tam = e.tipo.tam || 1;
        const ci = this.constanteEntera(e.indice);
        if (ci !== null) { this.gen(e.base); this.sumarInm("t0", "t0", ci * tam); return; }
        if (this.esSimple(e.base)) {
          this.gen(e.indice); this.escalar("t0", tam);
          this.cargarSimple(e.base, "t1"); this.e("add t0, t1, t0", "dirección del elemento");
          return;
        }
        this.gen(e.base); this.push("i");
        this.gen(e.indice); this.escalar("t0", tam);
        this.pop("i", "t1"); this.e("add t0, t1, t0", "dirección del elemento");
        return;
      }
      case "Miembro":
        if (e.flecha) this.gen(e.base); else this.direccionDe(e.base);
        this.sumarInm("t0", "t0", e.desp, `.${e.campo}`);
        return;
      case "OpUnaria": if (e.operador === "*") { this.gen(e.operando); return; } break;
      case "LiteralCompuesto":
        this.inicializar(e.temp.desp, e.tipo, e.initNorm);
        this.sumarInm("t0", "s0", e.temp.desp, "literal compuesto");
        return;
    }
    if (esStruct(e.tipo) || esArreglo(e.tipo)) { this.gen(e); return; }
    throw new Error(`no se puede obtener la dirección de ${e.k}`);
  }
  /* dirección de un objeto (valor-l o struct temporal) */
  direccionDe(e) { if (e.lvalor || e.k === "Cadena") this.direccion(e); else this.gen(e); }
  constanteEntera(e) {
    let x = e; while (x.k === "Conv" && esEntero(x.tipo) && esEntero(x.expr.tipo) && x.tipo.tam === 4) x = x.expr;
    return x.k === "Literal" && esEntero(x.tipo) ? a32(x.valor) : null;
  }
  escalar(reg, tam) {
    if (tam === 1) return;
    if (esPotencia2(tam)) { this.e(`slli ${reg}, ${reg}, ${log2(tam)}`, `* ${tam} (tamaño del elemento)`); return; }
    this.e(`li t6, ${tam}`, "tamaño del elemento");
    this.multiplicar(reg, reg, "t6");
  }
  multiplicar(d, a, b) {
    if (this.mulSoftware) { this.usar("__mulsi3"); this.e(`mv a0, ${a}`); this.e(`mv a1, ${b}`); this.e("call __mulsi3", "* por software"); this.e(`mv ${d}, a0`); }
    else this.e(`mul ${d}, ${a}, ${b}`);
  }

  /* ---------------- expresiones: resultado en t0 / ft0 ---------------- */
  gen(e) { this["x_" + e.k](e); }
  x_Literal(e) {
    if (esFlotante(e.tipo)) {
      this.exigirFlotante(e.linea);
      const d = e.tipo.tam === 8;
      if (e.valor === 0 && !Object.is(e.valor, -0)) { this.e(`fcvt.${d ? "d" : "s"}.w ft0, zero`, "0.0"); return; }
      this.e(`la t6, ${this.flotante(e.valor, d)}`); this.e(`${d ? "fld" : "flw"} ft0, 0(t6)`, String(e.valor));
      return;
    }
    this.cargarInm("t0", e.valor);
  }
  x_Cadena(e) { this.e(`la t0, ${this.cadena(e.bytes)}`); }
  x_Ident(e) {
    const s = e.sim;
    if (s.cat === "func") { this.e(`la t0, ${this.etqFunc(s.nombre)}`); return; }
    if (esStruct(s.tipo) || esArreglo(s.tipo)) { this.direccion(e); return; }
    if (esFlotante(s.tipo)) this.exigirFlotante(e.linea);
    if (this.esLocal(e)) this.cargar(s.tipo, "s0", s.desp, null);
    else { this.e(`la t0, ${s.etiqueta}`); this.cargar(s.tipo, "t0", 0, null); }
    if (this.comentarios) this.texto[this.texto.length - 1] = this.texto[this.texto.length - 1].padEnd(34) + "# " + s.nombre;
  }
  x_Decay(e) {
    if (this.esSimple(e)) { this.cargarSimple(e, "t0"); return; }
    this.direccionDe(e.expr);
  }
  /* ---- campos de bits: la dirección apunta a la unidad (byte, half o word) que los contiene ---- */
  unidadBits(tipo) { return tipo.tam === 1 ? T.uchar : tipo.tam === 2 ? T.ushort : T.uint; }
  /* t0 = dirección de la unidad  →  t0 = valor del campo (con o sin signo según su tipo) */
  cargarBits(b, tipo) {
    this.cargar(this.unidadBits(tipo), "t0", 0, "t0");
    const izq = 32 - b.pos - b.ancho;
    if (izq) this.e(`slli t0, t0, ${izq}`, `campo de bits [${b.pos + b.ancho - 1}:${b.pos}]`);
    this.e(`${tipo.signo ? "srai" : "srli"} t0, t0, ${32 - b.ancho}`, `extraer ${b.ancho} bit(s)${tipo.signo ? " con signo" : ""}`);
  }
  /* escribe el valor de 'val' en el campo de la unidad en [dir]; deja en 'val' el valor ya recortado.
     Usa t3 y t4. */
  insertarBits(dir, val, b, tipo) {
    const u = this.unidadBits(tipo);
    const mascara = ((2 ** b.ancho - 1) * 2 ** b.pos) >>> 0;
    this.cargar(u, dir, 0, "t3");
    this.e(`li t4, ${a32(~mascara)}`, `máscara para borrar los bits [${b.pos + b.ancho - 1}:${b.pos}]`);
    this.e("and t3, t3, t4");
    this.e(`slli t4, ${val}, ${32 - b.ancho}`, "dejar solo los bits del campo...");
    if (32 - b.ancho - b.pos) this.e(`srli t4, t4, ${32 - b.ancho - b.pos}`, "...en su posición");
    this.e("or t3, t3, t4");
    this.guardar(u, dir, 0, "t3", "guardar la unidad con el campo nuevo");
    this.e(`slli ${val}, ${val}, ${32 - b.ancho}`);
    this.e(`${tipo.signo ? "srai" : "srli"} ${val}, ${val}, ${32 - b.ancho}`, "valor recortado al ancho del campo");
  }
  cargarObjeto(e) {     // tras calcular la dirección en t0, cargar el valor
    if (e.bits) { this.cargarBits(e.bits, e.tipo); return; }
    if (esStruct(e.tipo) || esArreglo(e.tipo) || esFuncion(e.tipo)) return;
    if (esFlotante(e.tipo)) this.exigirFlotante(e.linea);
    this.cargar(e.tipo, "t0", 0, null);
  }
  x_Indice(e) { this.direccion(e); this.cargarObjeto(e); }
  x_Miembro(e) { this.direccion(e); this.cargarObjeto(e); }
  x_LiteralCompuesto(e) { this.direccion(e); this.cargarObjeto(e); }
  x_Conv(e) { this.gen(e.expr); this.convertir(e.expr.tipo, e.tipo, "t0", "ft0", e.linea); }
  convertir(de, a, ri, rf, linea) {
    if (esVoid(a) || esError(a) || esError(de)) return;
    const ca = claseDe(a), cd = claseDe(de);
    if (ca === "i" && cd === "i") {
      if (esEntero(a) && a.tam < 4 && !(esEntero(de) && de.tam <= a.tam && de.signo === a.signo)) {
        const b = 32 - a.tam * 8;
        if (!a.signo && a.tam === 1) this.e(`andi ${ri}, ${ri}, 255`, `a ${a.nombre}`);
        else { this.e(`slli ${ri}, ${ri}, ${b}`, `a ${a.nombre}`); this.e(`${a.signo ? "srai" : "srli"} ${ri}, ${ri}, ${b}`); }
      }
      return;
    }
    this.exigirFlotante(linea);
    const sf = c => c === "d" ? "d" : "s";
    if (cd === "i") { this.e(`fcvt.${sf(ca)}.${de.signo === false || esPuntero(de) ? "wu" : "w"} ${rf}, ${ri}`, `${textoTipo(de)} a ${a.nombre}`); return; }
    if (ca === "i") {
      this.e(`fcvt.${a.signo === false ? "wu" : "w"}.${sf(cd)} ${ri}, ${rf}, rtz`, `${de.nombre} a ${textoTipo(a)} (trunca)`);
      if (esEntero(a) && a.tam < 4) this.convertir(T.int, a, ri, rf, linea);
      return;
    }
    if (ca !== cd) this.e(`fcvt.${sf(ca)}.${sf(cd)} ${rf}, ${rf}`, `${de.nombre} a ${a.nombre}`);
  }
  x_OpUnaria(e) {
    const op = e.operador;
    if (op === "&") { this.direccion(e.operando); return; }
    if (op === "*") { this.gen(e.operando); this.cargarObjeto(e); return; }
    this.gen(e.operando);
    const c = claseDe(e.operando.tipo);
    if (op === "-") {
      if (c !== "i") this.e(`fneg.${c} ft0, ft0`);
      else this.e("neg t0, t0");
    } else if (op === "~") {
      this.e("not t0, t0");
    } else if (op === "!") {
      if (c !== "i") { this.e(`fcvt.${c}.w ft1, zero`); this.e(`feq.${c} t0, ft0, ft1`, "!x para flotantes"); }
      else this.e("seqz t0, t0");
    }
  }
  x_Coma(e) { this.gen(e.izq); this.gen(e.der); }
  x_Condicional(e) {
    const no = this.nueva("sino"), fin = this.nueva("fincond");
    this.saltarSiFalso(e.condicion, no);
    this.gen(e.si); this.saltoIncond(fin);
    this.etiqueta(no); this.gen(e.no); this.etiqueta(fin);
  }

  /* operandos: izq → t0/ft0 y der → t1/ft1 */
  operandos(izq, der) {
    const c = claseDe(izq.tipo);
    this.gen(izq);
    if (c === "i" && this.esSimple(der)) { this.cargarSimple(der, "t1"); return; }
    this.push(c);
    this.gen(der);
    if (c === "i") { this.copiarReg("t1", "t0"); this.pop("i", "t0"); }
    else { this.e(`fmv.${c} ft1, ft0`); this.pop(c, "ft0"); }
  }
  x_OpBinaria(e) {
    const op = e.operador;
    if (e.modo === "logico") {
      const f = this.nueva("falso"), fin = this.nueva("fin");
      this.saltarSiFalso(e, f); this.cargarInm("t0", 1); this.saltoIncond(fin);
      this.etiqueta(f); this.cargarInm("t0", 0); this.etiqueta(fin);
      return;
    }
    if (e.modo === "ptrint") {
      const k = this.constanteEntera(e.der);
      if (k !== null && cabe12(k * e.escala * e.signo)) { this.gen(e.izq); this.sumarInm("t0", "t0", k * e.escala * e.signo, `puntero ${e.signo > 0 ? "+" : "-"} ${k}`); return; }
      this.gen(e.izq); this.push("i");
      this.gen(e.der); this.escalar("t0", e.escala);
      this.pop("i", "t1");
      this.e(`${e.signo > 0 ? "add" : "sub"} t0, t1, t0`, "aritmética de punteros");
      return;
    }
    if (e.modo === "ptrptr") {
      this.operandos(e.izq, e.der); this.e("sub t0, t0, t1", "diferencia en bytes");
      if (e.escala > 1) {
        if (esPotencia2(e.escala)) this.e(`srai t0, t0, ${log2(e.escala)}`, `/ ${e.escala} (tamaño del elemento)`);
        else { this.e(`li t1, ${e.escala}`); this.dividir("/", "t0", "t0", "t1", true); }
      }
      return;
    }
    const t = e.tipoOp, c = claseDe(t);
    if (e.modo === "cmp") { this.comparar(e); return; }
    if (c !== "i") {
      this.exigirFlotante(e.linea);
      this.operandos(e.izq, e.der);
      this.e(`${{ "+": "fadd", "-": "fsub", "*": "fmul", "/": "fdiv" }[op]}.${c} ft0, ft0, ft1`);
      return;
    }
    const sinSigno = t.signo === false;
    const k = this.constanteEntera(e.der);
    if (k !== null) {
      if (op === "-" && cabe12(-k)) { this.gen(e.izq); this.e(`addi t0, t0, ${-k}`); return; }
      const inm = { "+": "addi", "&": "andi", "|": "ori", "^": "xori" }[op];
      if (inm && cabe12(k)) { this.gen(e.izq); this.e(`${inm} t0, t0, ${k}`); return; }
      if ((op === "<<" || op === ">>") && k >= 0 && k < 32) { this.gen(e.izq); this.e(`${op === "<<" ? "slli" : sinSigno ? "srli" : "srai"} t0, t0, ${k}`); return; }
    }
    this.operandos(e.izq, e.der);
    this.operacion(op, "t0", "t0", "t1", sinSigno, e.linea);
  }
  operacion(op, d, a, b, sinSigno) {
    const simples = { "+": "add", "-": "sub", "&": "and", "|": "or", "^": "xor", "<<": "sll" };
    if (op in simples) this.e(`${simples[op]} ${d}, ${a}, ${b}`);
    else if (op === ">>") this.e(`${sinSigno ? "srl" : "sra"} ${d}, ${a}, ${b}`);
    else if (op === "*") this.multiplicar(d, a, b);
    else if (op === "/" || op === "%") this.dividir(op, d, a, b, !sinSigno);
  }
  dividir(op, d, a, b, conSigno) {
    if (!this.mulSoftware) {
      this.e(`${op === "/" ? "div" : "rem"}${conSigno ? "" : "u"} ${d}, ${a}, ${b}`);
      return;
    }
    const r = conSigno ? "__divmodsi4" : "__udivmodsi4";
    this.usar(r);
    this.e(`mv a0, ${a}`); this.e(`mv a1, ${b}`);
    this.e(`call ${r}`, `${op} por software (RV32I sin extensión M)`);
    this.e(`mv ${d}, ${op === "%" ? "a1" : "a0"}`);
  }
  comparar(e) {
    const op = e.operador, c = claseDe(e.tipoOp);
    this.operandos(e.izq, e.der);
    if (c !== "i") {
      this.exigirFlotante(e.linea);
      if (op === "==") this.e(`feq.${c} t0, ft0, ft1`);
      else if (op === "!=") { this.e(`feq.${c} t0, ft0, ft1`); this.e("xori t0, t0, 1"); }
      else if (op === "<") this.e(`flt.${c} t0, ft0, ft1`);
      else if (op === "<=") this.e(`fle.${c} t0, ft0, ft1`);
      else if (op === ">") this.e(`flt.${c} t0, ft1, ft0`);
      else this.e(`fle.${c} t0, ft1, ft0`);
      return;
    }
    const slt = e.tipoOp.signo === false ? "sltu" : "slt";
    if (op === "<") this.e(`${slt} t0, t0, t1`);
    else if (op === ">") this.e(`${slt} t0, t1, t0`);
    else if (op === "<=") { this.e(`${slt} t0, t1, t0`); this.e("xori t0, t0, 1"); }
    else if (op === ">=") { this.e(`${slt} t0, t0, t1`); this.e("xori t0, t0, 1"); }
    else if (op === "==") { this.e("sub t0, t0, t1"); this.e("seqz t0, t0"); }
    else { this.e("sub t0, t0, t1"); this.e("snez t0, t0"); }
  }

  /* ---------------- saltos condicionales ---------------- */
  probarCero(c) {     // deja en t0 un valor que es 0 solo si la condición es falsa
    this.gen(c);
    const k = claseDe(c.tipo);
    if (k === "s" || k === "d") { this.e(`fcvt.${k}.w ft1, zero`); this.e(`feq.${k} t0, ft0, ft1`); this.e("xori t0, t0, 1"); }
  }
  saltarSiFalso(c, etq) {
    if (c.k === "OpBinaria" && c.modo === "cmp" && claseDe(c.tipoOp) === "i") {
      this.operandos(c.izq, c.der);
      const b = SALTO_INV[c.operador];
      this.e(`${c.tipoOp.signo === false ? SIN_SIGNO[b] : b} t0, t1, ${etq}`);
    } else if (c.k === "OpBinaria" && c.operador === "&&") { this.saltarSiFalso(c.izq, etq); this.saltarSiFalso(c.der, etq); }
    else if (c.k === "OpBinaria" && c.operador === "||") { const v = this.nueva("ok"); this.saltarSiVerdadero(c.izq, v); this.saltarSiFalso(c.der, etq); this.etiqueta(v); }
    else if (c.k === "OpUnaria" && c.operador === "!") this.saltarSiVerdadero(c.operando, etq);
    else { this.probarCero(c); this.e(`beqz t0, ${etq}`); }
  }
  saltarSiVerdadero(c, etq) {
    if (c.k === "OpBinaria" && c.modo === "cmp" && claseDe(c.tipoOp) === "i") {
      this.operandos(c.izq, c.der);
      const b = SALTO_DIR[c.operador];
      this.e(`${c.tipoOp.signo === false ? SIN_SIGNO[b] : b} t0, t1, ${etq}`);
    } else if (c.k === "OpBinaria" && c.operador === "||") { this.saltarSiVerdadero(c.izq, etq); this.saltarSiVerdadero(c.der, etq); }
    else if (c.k === "OpBinaria" && c.operador === "&&") { const f = this.nueva("no"); this.saltarSiFalso(c.izq, f); this.saltarSiVerdadero(c.der, etq); this.etiqueta(f); }
    else if (c.k === "OpUnaria" && c.operador === "!") this.saltarSiFalso(c.operando, etq);
    else {
      this.probarCero(c);
      this.e(`bnez t0, ${etq}`);
    }
  }

  /* ---------------- asignaciones ---------------- */
  x_Asignacion(e) {
    const o = e.objetivo, t = o.tipo, c = claseDe(t);
    if (c === "struct") {
      this.direccion(o); this.push("i");
      this.gen(e.valor); this.pop("i", "t1");
      this.copiar("t1", "t0", t.tam); this.e("mv t0, t1");
      return;
    }
    if (c === "s" || c === "d") this.exigirFlotante(e.linea);
    const nombre = o.k === "Ident" ? o.nombre : "*";
    if (o.bits) {                                           // asignación a un campo de bits
      this.direccion(o); this.push("i");
      this.gen(e.valor);
      if (e.operador !== "=") {
        if (claseDe(e.tipoOp) !== "i") this.err(e.linea, `'${e.operador}' con un valor flotante sobre un campo de bits no está soportado`);
        this.push("i");
        this.mem("lw", "t0", 4, "sp", "dirección de la unidad");
        this.cargarBits(o.bits, t);
        this.convertir(t, e.tipoOp, "t0", "ft0", e.linea);
        this.pop("i", "t1");
        this.operacion(e.operador.slice(0, -1), "t0", "t0", "t1", e.tipoOp.signo === false);
        this.convertir(e.tipoOp, t, "t0", "ft0", e.linea);
      }
      this.pop("i", "t1");
      this.insertarBits("t1", "t0", o.bits, t);
      return;
    }
    if (e.operador === "=") {
      if (this.esLocal(o) || this.esGlobal(o)) {
        this.gen(e.valor);
        if (this.esLocal(o)) this.guardar(t, "s0", o.sim.desp, null, `${nombre} = valor`);
        else { this.e(`la t6, ${o.sim.etiqueta}`); this.guardar(t, "t6", 0, null, `${nombre} = valor`); }
        return;
      }
      this.direccion(o); this.push("i");
      this.gen(e.valor); this.pop("i", "t1");
      this.guardar(t, "t1", 0, null, "guardar en la dirección");
      return;
    }
    // asignación compuesta: x op= v  →  x = (tipoOp) x op v
    const op = e.operador.slice(0, -1);
    if ((this.esLocal(o) || this.esGlobal(o)) && c === "i" && (e.modo === "ptrint" || claseDe(e.tipoOp) === "i")) {
      // variable simple: se lee, se opera y se guarda sin pasar por la pila
      this.gen(e.valor);
      if (e.modo === "ptrint") this.escalar("t0", e.escala);
      this.copiarReg("t1", "t0");
      const base = this.esLocal(o) ? "s0" : "t6";
      const desp = this.esLocal(o) ? o.sim.desp : 0;
      if (!this.esLocal(o)) this.e(`la t6, ${o.sim.etiqueta}`);
      this.cargar(t, base, desp, "t0");
      if (e.modo === "ptrint") this.e(`${e.signo > 0 ? "add" : "sub"} t0, t0, t1`, "aritmética de punteros");
      else { this.operacion(op, "t0", "t0", "t1", e.tipoOp.signo === false, e.linea); this.convertir(e.tipoOp, t, "t0", "ft0", e.linea); }
      if (!this.esLocal(o)) this.e(`la t6, ${o.sim.etiqueta}`);
      this.guardar(t, base, desp, null, `${nombre} ${e.operador} valor`);
      return;
    }
    this.direccion(o); this.push("i");
    if (e.modo === "ptrint") {
      this.gen(e.valor); this.escalar("t0", e.escala);
      this.pop("i", "t1"); this.cargar(t, "t1", 0, "t2");
      this.e(`${e.signo > 0 ? "add" : "sub"} t0, t2, t0`, "aritmética de punteros");
      this.guardar(t, "t1", 0);
      return;
    }
    const top = e.tipoOp, ct = claseDe(top);
    this.gen(e.valor);                                       // valor ya convertido a tipoOp
    if (ct === "i") {
      this.push("i");
      this.mem("lw", "t1", 4, "sp", "dirección del destino");
      this.cargar(t, "t1", 0, "t0");
      this.convertir(t, top, "t0", "ft0", e.linea);
      this.pop("i", "t1");                                    // t1 = valor
      this.operacion(op, "t0", "t0", "t1", top.signo === false, e.linea);
    } else {
      this.push(ct);
      const desp = this.pila[this.pila.length - 1];
      this.mem("lw", "t1", desp, "sp", "dirección del destino");
      this.cargar(t, "t1", 0, claseDe(t) === "i" ? "t0" : "ft0");   // valor actual del destino
      this.convertir(t, top, "t0", "ft0", e.linea);
      this.pop(ct, "ft1");
      this.e(`${{ "+": "fadd", "-": "fsub", "*": "fmul", "/": "fdiv" }[op]}.${ct} ft0, ft0, ft1`);
    }
    this.convertir(top, t, "t0", "ft0", e.linea);
    this.pop("i", "t1");
    this.guardar(t, "t1", 0, null, `${nombre} ${e.operador} valor`);
  }
  x_IncDec(e) {
    const o = e.objetivo, t = o.tipo, c = claseDe(t);
    if (c === "i" && this.esLocal(o)) {                      // x++ sobre una variable local: sin calcular su dirección
      this.cargar(t, "s0", o.sim.desp, "t0");
      this.e(`addi t1, t0, ${e.operador === "++" ? e.paso : -e.paso}`);
      if (esEntero(t) && t.tam < 4) this.convertir(T.int, t, "t1", "ft1", e.linea);
      this.guardar(t, "s0", o.sim.desp, "t1", `${o.nombre}${e.operador}`);
      if (e.prefijo) this.copiarReg("t0", "t1");
      return;
    }
    if (o.bits) {                                           // ++ / -- sobre un campo de bits
      this.direccion(o);
      this.copiarReg("t1", "t0");
      this.cargarBits(o.bits, t);
      this.e(`addi t2, t0, ${e.operador === "++" ? 1 : -1}`);
      this.insertarBits("t1", "t2", o.bits, t);
      if (e.prefijo) this.copiarReg("t0", "t2");
      return;
    }
    this.direccion(o);
    this.copiarReg("t1", "t0");
    if (c === "i") {
      this.cargar(t, "t1", 0, "t0");
      this.e(`addi t2, t0, ${e.operador === "++" ? e.paso : -e.paso}`);
      if (esEntero(t) && t.tam < 4) this.convertir(T.int, t, "t2", "ft1", e.linea);
      this.guardar(t, "t1", 0, "t2", `${e.operador}`);
      if (e.prefijo) this.copiarReg("t0", "t2");
      return;
    }
    this.exigirFlotante(e.linea);
    this.cargar(t, "t1", 0, "ft0");
    this.e("li t2, 1"); this.e(`fcvt.${c}.w ft1, t2`, "1.0");
    this.e(`${e.operador === "++" ? "fadd" : "fsub"}.${c} ft1, ft0, ft1`);
    this.guardar(t, "t1", 0, "ft1", e.operador);
    if (e.prefijo) this.e(`fmv.${c} ft0, ft1`);
  }

  /* ---------------- llamadas ---------------- */
  x_Llamada(e) {
    const es = e.especial || (e.directa && e.directa.biblioteca && e.directa.nombre);
    if (this.esCurso && !this.ecallPruebas && ["printf", "fprintf", "scanf", "putchar", "puts", "getchar"].includes(es))
      this.err(e.linea, `${es}() necesita 'ecall' (entrada/salida), que el procesador del curso no tiene; guarda los resultados en variables globales: se muestran al terminar la ejecución`);
    if (e.especial === "printf" || e.especial === "fprintf") return this.printf(e);
    if (e.especial === "scanf") return this.scanf(e);
    const d = e.directa;
    if (d && d.biblioteca) {
      if (d.nombre === "putchar") { this.gen(e.argumentos[0]); this.e("mv a0, t0"); this.e(`li a7, ${ECALL.char}`, "ecall: imprimir carácter"); this.e("ecall"); return; }
      if (d.nombre === "puts") {
        this.gen(e.argumentos[0]); this.e("mv a0, t0"); this.e(`li a7, ${ECALL.cadena}`, "ecall: imprimir cadena"); this.e("ecall");
        this.e("li a0, 10"); this.e(`li a7, ${ECALL.char}`, "puts agrega '\\n'"); this.e("ecall"); this.e("li t0, 0"); return;
      }
      if (d.nombre === "getchar") { this.usar("__getc"); this.e("call __getc", "getchar(): siguiente carácter de la entrada"); this.e("mv t0, a0"); return; }
    }
    const ft = e.func.tipo.a, ret = ft.ret, args = e.argumentos;
    let ri = esStruct(ret) ? 1 : 0, rf = 0;
    const destinos = args.map(a => {
      const c = claseDe(a.tipo);
      if (c === "s" || c === "d") { if (rf > 7) this.err(e.linea, "más de 8 argumentos flotantes en una llamada"); return { c, reg: `fa${rf++}` }; }
      if (ri > 7) this.err(e.linea, "más de 8 argumentos enteros/punteros en una llamada (registros a0-a7)");
      return { c, reg: `a${ri++}` };
    });
    const retSlot = esStruct(ret) ? this.reservar(ret.tam, ret.alin) : null;
    if (!d) { this.gen(e.func); this.push("i"); }
    const todosSimples = args.every(a => this.esSimple(a));
    if (todosSimples) args.forEach((a, i) => this.cargarSimple(a, destinos[i].reg));
    else {
      args.forEach((a, i) => {
        const c = destinos[i].c;
        if (c === "struct") {
          const slot = this.reservar(a.tipo.tam, a.tipo.alin);
          this.gen(a); this.sumarInm("t1", "s0", slot); this.copiar("t1", "t0", a.tipo.tam); this.e("mv t0, t1", "copia del struct para el argumento");
          this.push("i");
        } else { this.gen(a); this.push(c === "struct" ? "i" : c); }
      });
      for (let i = args.length - 1; i >= 0; i--) this.pop(destinos[i].c === "struct" ? "i" : destinos[i].c, destinos[i].reg);
    }
    if (retSlot !== null) this.sumarInm("a0", "s0", retSlot, "dónde escribir el struct devuelto");
    if (d) {
      if (d.biblioteca) this.usar(d.nombre);
      this.e(`call ${this.etqFunc(d.nombre)}`);
    } else { this.pop("i", "t0"); this.e("jalr t0", "llamada mediante puntero a función"); }
    const c = claseDe(ret);
    if (c === "i" || c === "struct") this.e("mv t0, a0", "resultado de la llamada");
    else if (c === "s" || c === "d") this.e(`fmv.${c} ft0, fa0`, "resultado de la llamada");
  }

  /* printf: cada pieza del formato se imprime con un ecall o con una rutina con formato */
  printf(e) {
    const partes = e.formato, vals = partes.filter(p => p.conv).map(p => p.valor);
    const apilados = vals.some(v => !this.esSimple(v));
    const desps = [], basePila = this.pila.length;
    if (apilados) {
      this.comentario("evaluar los argumentos de printf antes de imprimir");
      vals.forEach(v => { this.gen(v); this.push(claseDe(v.tipo)); desps.push(this.pila.reduce((s, x) => s + x, 0)); });
    }
    const total = () => this.pila.reduce((s, x) => s + x, 0);
    const aArchivo = !!e.archivo;            // fprintf: todo pasa por las rutinas que escriben en __fd_salida
    if (aArchivo) {
      this.usar("__emitir");
      this.gen(e.archivo);
      this.e("la t1, __fd_salida"); this.e("sw t0, 0(t1)", "fprintf: escribir en este archivo");
    }
    let k = 0;
    for (const p of partes) {
      if (p.texto) {
        if (aArchivo) {
          this.e(`la a0, ${this.cadena(p.texto)}`); this.e(`li a1, ${p.texto.length}`);
          this.e("call __emitir", `escribir ${pyRepr(textoBytes(p.texto))}`);
          continue;
        }
        this.e(`la a0, ${this.cadena(p.texto)}`);
        this.e(`li a7, ${ECALL.cadena}`, `ecall: imprimir ${pyRepr(textoBytes(p.texto))}`);
        this.e("ecall");
        continue;
      }
      const v = vals[k], cls = claseDe(v.tipo);
      const cargar = (reg) => {
        if (!apilados) { if (cls === "i") this.cargarSimple(v, reg); else { this.gen(v); this.e(`fmv.d ${reg}, ft0`); } return; }
        const desp = total() - desps[k];
        if (cls === "i") this.mem("lw", reg, desp, "sp", `valor ${k + 1} de printf`);
        else this.mem("fld", reg, desp, "sp", `valor ${k + 1} de printf`);
      };
      const simple = !p.flags && !p.ancho && p.prec < 0 && !aArchivo;
      const flags = (p.flags.includes("-") ? 1 : 0) | (p.flags.includes("0") ? 2 : 0) | (p.flags.includes("+") ? 4 : 0) |
        (p.flags.includes(" ") ? 8 : 0) | (p.flags.includes("#") ? 64 : 0);
      if (simple && "dicsup".includes(p.conv)) {
        cargar("a0");
        const ec = { d: 1, i: 1, u: 36, c: 11, s: 4, p: 34 }[p.conv];
        this.e(`li a7, ${ec}`, `ecall: imprimir %${p.conv}`);
        this.e("ecall");
      } else if ("diuxXop".includes(p.conv)) {
        this.usar("__printf_int");
        cargar("a0");
        const sinSigno = "uxXop".includes(p.conv);
        this.e(`li a1, ${p.ancho}`, "ancho"); this.e(`li a2, ${flags | (sinSigno ? 16 : 0) | (p.conv === "X" ? 32 : 0) | (p.conv === "p" ? 64 : 0)}`, "banderas");
        this.e(`li a3, ${p.conv === "o" ? 8 : "xXp".includes(p.conv) ? 16 : 10}`, "base"); this.e(`li a4, ${p.conv === "p" ? 8 : p.prec}`, "precisión");
        this.e("call __printf_int", `imprimir %${p.flags}${p.ancho || ""}${p.prec >= 0 ? "." + p.prec : ""}${p.conv}`);
      } else if (p.conv === "s") {
        this.usar("__printf_str"); cargar("a0");
        this.e(`li a1, ${p.ancho}`); this.e(`li a2, ${flags}`); this.e(`li a3, ${p.prec}`);
        this.e("call __printf_str", `imprimir %${p.flags}${p.ancho || ""}${p.prec >= 0 ? "." + p.prec : ""}s`);
      } else if (p.conv === "c") {
        this.usar("__printf_char"); cargar("a0");
        this.e(`li a1, ${p.ancho}`); this.e(`li a2, ${flags}`);
        this.e("call __printf_char", `imprimir %${p.flags}${p.ancho}c`);
      } else {
        this.exigirFlotante(e.linea);
        this.usar("__printf_double"); cargar("fa0");
        this.e(`li a1, ${p.ancho}`, "ancho"); this.e(`li a2, ${flags | ("EG".includes(p.conv) ? 32 : 0)}`, "banderas");
        this.e(`li a3, ${"eE".includes(p.conv) ? 1 : "gG".includes(p.conv) ? 2 : 0}`, "estilo: 0 %f, 1 %e, 2 %g"); this.e(`li a4, ${p.prec}`, "precisión");
        this.e("call __printf_double", `imprimir %${p.flags}${p.ancho || ""}${p.prec >= 0 ? "." + p.prec : ""}${p.conv}`);
      }
      k++;
    }
    if (apilados) {
      const t = this.pila.slice(basePila).reduce((s, x) => s + x, 0);
      this.e(`addi sp, sp, ${t}`, "descartar los valores de printf");
      this.pila.splice(basePila);
    }
    if (aArchivo) { this.e("li t0, 1"); this.e("la t1, __fd_salida"); this.e("sw t0, 0(t1)", "volver a escribir en pantalla"); }
    this.e("li t0, 0");
  }

  /* scanf: devuelve cuántos valores leyó, 0 si el primero no coincide o -1 si se acabó la entrada */
  scanf(e) {
    const partes = e.formato, esps = partes.filter(p => p.conv), n = esps.length;
    const fin = this.nueva("finscanf");
    if (n) this.comentario("scanf: apilar las direcciones de destino");
    esps.forEach(p => { this.gen(p.destino); this.push("i"); });
    const base = this.pila.length;
    const fallas = [];
    let k = 0;
    const desp = j => (n - 1 - j) * 4;
    const falla = () => { const f = this.nueva("scanffalla"); fallas.push([k, f]); return f; };
    for (const p of partes) {
      if (p.espacio) { this.usar("__scanf_espacios"); this.e("call __scanf_espacios", "un espacio en el formato salta blancos"); continue; }
      if (p.literal !== undefined) {
        this.usar("__scanf_literal");
        this.e(`li a0, ${p.literal}`); this.e("call __scanf_literal", `el texto debe tener ${pyRepr(String.fromCharCode(p.literal))}`);
        this.e(`blez a1, ${falla()}`);
        continue;
      }
      if (p.conv === "s") {
        this.usar("__scanf_str");
        this.mem("lw", "a0", desp(k), "sp", `destino ${k + 1}`);
        this.e(`li a1, ${p.limite || 0}`, "tamaño máximo (0 = sin límite)");
        this.e("call __scanf_str", "leer una palabra (%s)");
        this.e(`blez a1, ${falla()}`);
      } else if ("fFeEgG".includes(p.conv)) {
        this.exigirFlotante(e.linea);
        this.usar("__scanf_double");
        this.e("call __scanf_double", `leer %${p.largo}${p.conv}: fa0 = valor, a1 = estado`);
        this.e(`blez a1, ${falla()}`);
        this.mem("lw", "t1", desp(k), "sp", `dirección del destino ${k + 1}`);
        if (esDouble(p.tipoDestino)) this.e("fsd fa0, 0(t1)");
        else { this.e("fcvt.s.d fa0, fa0"); this.e("fsw fa0, 0(t1)"); }
      } else {
        const r = p.conv === "c" ? "__scanf_char" : "__scanf_int";
        this.usar(r);
        if (r === "__scanf_int") this.e(`li a0, ${p.conv === "x" ? 16 : 10}`, "base");
        this.e(`call ${r}`, `leer %${p.conv}: a0 = valor, a1 = estado`);
        this.e(`blez a1, ${falla()}`);
        this.mem("lw", "t1", desp(k), "sp", `dirección del destino ${k + 1}`);
        this.guardar(p.tipoDestino, "t1", 0, "a0");
      }
      k++;
    }
    this.e(`li t0, ${n}`, "scanf devuelve cuántos valores leyó");
    if (fallas.length) this.e(`j ${fin}`);
    fallas.forEach(([j, f], i) => {
      this.etiqueta(f);
      if (j === 0) this.e("mv t0, a1", "0: no coincidió · -1: fin de la entrada");
      else this.e(`li t0, ${j}`, `solo se leyeron ${j} valor(es)`);
      if (i < fallas.length - 1) this.e(`j ${fin}`);
    });
    this.etiqueta(fin);
    if (n) { this.e(`addi sp, sp, ${4 * n}`, "descartar las direcciones"); this.pila.splice(base - n, n); }
  }
}

"use strict";

/* =====================================================================
   INTERFAZ
   ===================================================================== */
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const store = {
  get(k) { try { return localStorage.getItem("ccrv:" + k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem("ccrv:" + k, v); } catch {} },
};
const FASES = [["lexico", "Léxico"], ["sintactico", "Sintáctico"], ["semantico", "Semántico"], ["generacion", "Generación"], ["ensamblado", "Ensamblado"]];
const TABS = ["codigo-c", "ensamblador", "binario", "organizacion", "infografia", "infografia-multiciclo"];
let estado = { r: null, sel: null, fmt: "R", archivos: new Map() };

/* ---------- pestañas ---------- */
function mostrarTab(t) {
  if (!TABS.includes(t)) t = "codigo-c";
  for (const x of TABS) { $("tab-" + x).setAttribute("aria-selected", String(x === t)); $("panel-" + x).hidden = x !== t; }
  store.set("tab", t);
  if (location.hash !== "#" + t) history.replaceState(null, "", "#" + t);
}
document.querySelectorAll(".tab").forEach(b => b.addEventListener("click", () => mostrarTab(b.dataset.tab)));
window.addEventListener("hashchange", () => mostrarTab(location.hash.slice(1)));

/* ---------- editor ---------- */
const fuente = $("fuente"), gutter = $("gutter");
let lineasError = new Set();
function pintarGutter() {
  const n = fuente.value.split("\n").length;
  let h = "";
  for (let i = 1; i <= n; i++) h += `<div${lineasError.has(i) ? ' class="err"' : ""}>${i}</div>`;
  gutter.innerHTML = h;
  gutter.scrollTop = fuente.scrollTop;
}
fuente.addEventListener("scroll", () => { gutter.scrollTop = fuente.scrollTop; });
fuente.addEventListener("keydown", e => {
  if (e.key === "Tab") {
    e.preventDefault();
    const s = fuente.selectionStart, f = fuente.selectionEnd;
    fuente.setRangeText("    ", s, f, "end");
    fuente.dispatchEvent(new Event("input"));
  }
});
let temporizador = null;
fuente.addEventListener("input", () => {
  pintarGutter();
  store.set("fuente", fuente.value);
  clearTimeout(temporizador);
  temporizador = setTimeout(() => compilar(false), 350);
});
function irALinea(l) {
  if (!l) return;
  mostrarTab("codigo-c");
  const lineas = fuente.value.split("\n");
  let pos = 0; for (let i = 0; i < l - 1 && i < lineas.length; i++) pos += lineas[i].length + 1;
  fuente.focus();
  fuente.setSelectionRange(pos, pos + (lineas[l - 1] || "").length);
  fuente.scrollTop = Math.max(0, (l - 6) * 20);
}

/* ---------- compilar ---------- */
/* el mismo código máquina corre igual en monociclo y en multiciclo: solo se elige la ISA.
   Se compila con la organización monociclo y, al ejecutar, se informan los ciclos de las dos. */
const MODO_DE = { riscv: "monociclo", mips: "mips_mono", arm: "arm_mono" };
function modoActual() { return MODO_DE[$("isa").value] || "monociclo"; }
function compilar(ejecutarTambien) {
  const isa = modoActual();
  const r = compilarTodo(fuente.value, isa, $("chk-comentarios").checked);
  estado.r = r;
  // tubería
  let h = "";
  FASES.forEach(([k, nom], i) => {
    const st = r.fases[k] || "";
    h += `<span class="fase ${st}">${nom}</span>` + (i < FASES.length - 1 ? '<span class="pipe-sep" aria-hidden="true">→</span>' : "");
  });
  $("pipeline").innerHTML = h;
  // mensajes
  lineasError = new Set(r.mensajes.filter(m => m.tipo === "err" && m.linea).map(m => m.linea));
  pintarGutter();
  const msgs = r.mensajes.map(m => `<li class="${m.tipo}" data-linea="${m.linea || ""}">${esc(m.texto)}</li>`);
  if (r.prog) {
    const nI = r.prog.items.length;
    const nomIsa = esModoCurso(isa) ? NOMBRE_MODO[isa] : isa.toUpperCase();
    msgs.unshift(`<li class="ok">Compilación correcta (${esc(nomIsa)}): ${r.ntokens} tokens, ${nI} instrucciones de máquina (${nI * 4} bytes de .text), ${r.prog.datos.length} bytes de .data.</li>`);
    const c = r.curso;
    if (c) {
      const mem = organizacion(isa) === "multiciclo" ? "memoria única: código desde 0 y datos a continuación" : "memorias separadas: código y datos desde 0";
      const base = isaBase(isa), llamadas = c.llamadas ? ` · ${c.llamadas} ${c.llamadas === 1 ? "llamada" : "llamadas"} sin instrucciones de enlace (${base === "arm" ? "b" : "beq"} + número de sitio)` : "";
      const conjunto = base === "mips" ? "MIPS32: equivalentes de las 33 instrucciones (tipos R e I; sin tipo J, sin lui, sin ranura de retardo)"
        : base === "arm" ? `ARMv7 A32: equivalentes de las 33 instrucciones (procesamiento de datos, LDR/STR, B con condición) · ${r.prog.mapaRegs ? r.prog.mapaRegs.filter(x => x && x.banco !== undefined && r.prog.mapaRegs.usos && r.prog.mapaRegs.usos[x.banco]).length : 0} registros RISC-V en el banco de memoria`
        : "RISC-V del curso: solo las 33 instrucciones R, I, L, S y B";
      msgs.push(`<li class="ok">${conjunto} · ${mem} · pila desde ${SP_CURSO}${llamadas}</li>`);
      if (isa === "segmentado") msgs.push(`<li class="ok">Planificación de instrucciones: paradas estimadas en el código ${c.paradasAntes} → ${c.paradasDespues} (reordenando cada bloque básico; el hardware adelanta datos y detiene 1 ciclo en carga-uso)</li>`);
      if (isa === "segmentado_nop") msgs.push(`<li class="ok">Sin unidad de riesgos: ${c.nopsDatos} NOPs por dependencias (eran ${c.nopsAntes} sin reordenar) + ${c.nopsRanura} NOPs en la ranura de cada salto</li>`);
    }
  }
  $("msgs").innerHTML = msgs.join("");
  $("cnt-asm").textContent = r.asm ? r.asm.split("\n").filter(l => /^\s+[a-z]/.test(l)).length : "";
  $("cnt-bin").textContent = r.prog ? r.prog.items.length : "";
  $("cnt-asm").title = "Instrucciones escritas en el ensamblador (.s)";
  $("cnt-bin").title = "Palabras de código máquina: una pseudoinstrucción puede ocupar varias";
  // vistas
  pintarAsm(); pintarBinario();
  if (r.prog) {
    const main = r.prog.etiquetas.get("main");
    const idx = r.prog.items.findIndex(it => it.pc === main);
    estado.sel = idx >= 0 ? idx : 0;
  } else estado.sel = null;
  pintarOrganizacion();
  marcarSeleccion();
  if (ejecutarTambien) correr();
  else if (!r.prog) { $("salida").textContent = ""; $("exitinfo").textContent = "Corrige los errores para ejecutar el programa."; }
}
$("msgs").addEventListener("click", e => { const li = e.target.closest("li[data-linea]"); if (li && li.dataset.linea) irALinea(+li.dataset.linea); });

function correr() {
  const r = estado.r;
  if (!r || !r.prog) { $("salida").textContent = ""; $("exitinfo").textContent = "No hay código máquina para ejecutar."; return; }
  const t0 = performance.now();
  const res = ejecutar(r.prog, $("entrada").value, { archivos: estado.archivos });
  const ms = (performance.now() - t0).toFixed(1);
  let salida = res.salida;
  if (res.ciclos) {                      // procesador del curso: no imprime, se muestra la memoria
    const g = volcarGlobales(r, res);
    salida += `a0 (valor de main) = ${res.codigo ?? "?"}\n` + (g ? `\nVariables globales al terminar:\n${g}\n` : "") + "\n" + textoCiclos(res.ciclos);
  }
  $("salida").textContent = salida + (res.error ? `\n[error de ejecución] ${res.error}` : "");
  pintarArchivos();
  $("exitinfo").classList.toggle("espera", !!res.esperaEntrada);
  $("exitinfo").textContent = res.esperaEntrada
    ? "El programa está esperando un dato: escribe la siguiente respuesta en Entrada y pulsa Ejecutar."
    : res.error
      ? `Detenido · ${res.pasos.toLocaleString("es")} instrucciones ejecutadas`
      : `Terminó con código ${res.codigo} · ${res.pasos.toLocaleString("es")} instrucciones ejecutadas · ${ms} ms`;
  $("salida").scrollTop = $("salida").scrollHeight;
}

/* resumen de ciclos de reloj: el mismo programa en monociclo y en multiciclo */
function textoCiclos(c) {
  const t = c.porTipo, base = isaBase(c.modelo);
  const mezcla = base === "arm"
    ? `datos con registro ${t.R} · datos con inmediato ${t.I} · cargas ${t.L} · almacenamientos ${t.S} · saltos ${t.B}`
    : `tipo R ${t.R} · tipo I ${t.I} · cargas ${t.L} · almacenamientos ${t.S} · saltos ${t.B}`;
  const n = c.instrucciones, otras = n - t.L - t.S - t.B;
  const multi = 5 * t.L + 4 * (t.S + otras) + 3 * t.B;
  const f = x => x.toLocaleString("es");
  const nombre = { riscv: "RISC-V", mips: "MIPS32", arm: "ARMv7" }[base] || base;
  const reglas = base === "arm" ? "LDR 5, STR 4, procesamiento de datos 4, B 3"
    : base === "mips" ? "lw 5, sw 4, tipo R/I 4, beq/bne 3" : "lw 5, sw 4, tipo R/I 4, saltos 3";
  return `${nombre}: ${f(n)} instrucciones ejecutadas
${mezcla}
`
    + `Monociclo: ${f(n)} ciclos (CPI 1.00, cada ciclo dura lo que la instrucción más lenta, ${base === "arm" ? "LDR" : "lw"})
`
    + `Multiciclo: ${f(multi)} ciclos (CPI ${(multi / Math.max(n, 1)).toFixed(2)}; ${reglas})`;
}

/* archivos que el programa crea con fopen (viven en la memoria de la página) */
function pintarArchivos() {
  const cont = $("archivos");
  if (!cont) return;
  const lista = [...estado.archivos.entries()];
  cont.hidden = !lista.length;
  if (!lista.length) return;
  const dec = new TextDecoder("utf-8");
  cont.innerHTML = `<div class="arch-head"><span>Archivos del programa (${lista.length})</span><button class="btn small" type="button" id="btn-borrar-arch">Borrar archivos</button></div>` +
    lista.map(([n, b]) => {
      const txt = dec.decode(b), binario = /[\x00-\x08\x0e-\x1f]/.test(txt);
      return `<details><summary><code>${esc(n)}</code> · ${b.length} bytes</summary><pre>${binario ? esc([...b].map(x => x.toString(16).padStart(2, "0")).join(" ")) : esc(txt)}</pre></details>`;
    }).join("");
  $("btn-borrar-arch").onclick = () => { estado.archivos.clear(); pintarArchivos(); toast("Archivos borrados"); };
}

/* ---------- ensamblador ---------- */
function resaltarAsm(l, marca = "#") {
  const i = (() => { let enc = false; for (let k = 0; k < l.length; k++) { if (l[k] === '"' && l[k - 1] !== "\\") enc = !enc; if (l[k] === marca && !enc) return k; } return -1; })();
  const codigo = i >= 0 ? l.slice(0, i) : l, com = i >= 0 ? l.slice(i) : "";
  let h = esc(codigo);
  const m = /^(\s*)([A-Za-z_.$][\w.$]*:)/.exec(codigo);
  if (m) h = esc(m[1]) + `<span class="a-lab">${esc(m[2])}</span>` + esc(codigo.slice(m[0].length));
  else {
    const d = /^(\s*)(\.\w+)(.*)$/.exec(codigo);
    if (d) h = esc(d[1]) + `<span class="a-dir">${esc(d[2])}</span>` + esc(d[3]).replace(/(&quot;.*&quot;)/, '<span class="a-str">$1</span>').replace(/(?<![\w"])(-?\d+)(?![\w])/g, '<span class="a-num">$1</span>');
    else {
      const o = /^(\s*)([a-z][a-z.]*)(.*)$/.exec(codigo);
      if (o) {
        const resto = esc(o[3])
          .replace(/(\$\w+|\b(?:zero|ra|sp|gp|tp|fp|lr|pc|r1[0-2]|r[0-9]|t[0-6]|s[0-9]|s1[01]|a[0-7]|ft(?:[0-9]|1[01])|fs(?:[0-9]|1[01])|fa[0-7])\b)/g, '<span class="a-reg">$1</span>')
          .replace(/(^|[\s,(\[])(#?-?(?:0x[\da-fA-F]+|\d+))(?=[\s,()\]]|$)/g, '$1<span class="a-num">$2</span>');
        h = esc(o[1]) + `<span class="a-op">${esc(o[2])}</span>` + resto;
      }
    }
  }
  return h + (com ? `<span class="a-com">${esc(com)}</span>` : "");
}
/* enlace al simulador en línea (CPUlator) para probar el código de RISC-V, MIPS y ARM */
function pintarInfoAsm() {
  const base = isaBase(modoActual()), sim = SIMULADOR_EN_LINEA[base];
  const sintaxis = base === "arm" ? "Ensamblador ARMv7 (A32)." : base === "mips" ? "Ensamblador MIPS32." : "Ensamblador con sintaxis de RARS.";
  $("asm-info").innerHTML = sintaxis
    + (sim ? ` Para correrlo en <a href="${esc(sim.url)}" target="_blank" rel="noopener noreferrer">CPUlator ↗</a> (${esc(sim.sistema)}), usa <b>Copiar para CPUlator</b> y pégalo en su editor.` : "")
    + " Haz clic en una instrucción para ver su codificación en la pestaña Binario.";
  $("btn-copiar-cpulator").hidden = !sim;
}
function pintarAsm() {
  pintarInfoAsm();
  const r = estado.r, v = $("asm-view");
  if (!r.asm) { v.innerHTML = '<div class="empty">El programa tiene errores. Revisa los mensajes del compilador.</div>'; return; }
  const conIns = new Set(r.prog ? r.prog.items.map(it => it.linea) : []);
  const marca = isaBase(modoActual()) === "arm" ? "@" : "#";
  v.innerHTML = r.asm.split("\n").map((l, i) =>
    `<div class="cl${conIns.has(i) ? " ins" : ""}" data-l="${i}"><span class="n">${i + 1}</span><span>${resaltarAsm(l, marca) || " "}</span></div>`).join("");
}
$("asm-view").addEventListener("click", e => {
  const d = e.target.closest(".cl.ins"); if (!d || !estado.r.prog) return;
  const idx = estado.r.prog.items.findIndex(it => it.linea === +d.dataset.l);
  if (idx >= 0) { seleccionar(idx); mostrarTab("binario"); desplazarA($("bin-table").querySelector(`tr[data-i="${idx}"]`)); }
});
$("chk-comentarios").addEventListener("change", () => compilar(false));

/* ---------- binario ---------- */
function bitsColoreados(it) {
  return `<span class="bits">${it.campos.map(c => `<span class="f-${c.clase}" title="${esc(c.nombre)}">${c.valor}</span>`).join("")}</span>`;
}
function pintarBinario() {
  const r = estado.r, t = $("bin-table"), d = $("data-table");
  if (!r.prog) {
    t.innerHTML = '<tbody><tr><td class="empty">Sin código máquina: el programa tiene errores.</td></tr></tbody>';
    d.innerHTML = ""; $("text-info").textContent = ""; $("data-info").textContent = ""; return;
  }
  const { items, datos, etiquetasPorPc } = r.prog;
  const textBase = r.prog.textBase ?? TEXT_BASE;
  const dataBase = r.prog.dataBase ?? DATA_BASE;
  let h = "<thead><tr><th>Dirección</th><th>Tipo</th><th>Hex</th><th>Binario (campos)</th><th>Instrucción real</th><th>Origen (.s)</th></tr></thead><tbody>";
  items.forEach((it, i) => {
    const etqs = etiquetasPorPc.get(it.pc);
    if (etqs && it.primera) h += `<tr class="lab-row"><td colspan="6">${esc(etqs.join(", "))}:</td></tr>`;
    const origen = it.primera ? esc(it.fuente) + (it.nExp > 1 ? ` <span class="src">(${it.nExp} instr.)</span>` : "") : '<span class="src">↳ continuación</span>';
    const destino = it.destino && (it.fmt === "B" || it.fmt === "J" || (it.ref && it.ref.tipo === "b")) ? ` <span class="src">→ ${esc(it.destino)}</span>` : "";
    h += `<tr data-i="${i}"><td>0x${hex8(it.pc)}</td><td><span class="fmt">${it.fmt}</span></td><td>${hex8(it.word)}</td>` +
      `<td>${bitsColoreados(it)}</td><td>${esc(it.texto)}${destino}</td><td class="src">${origen}</td></tr>`;
  });
  t.innerHTML = h + "</tbody>";
  $("text-info").textContent = `${items.length} instrucciones · desde 0x${hex8(textBase)}`;
  // datos
  const porDir = new Map();
  for (const [n, a] of r.prog.etiquetas) {
    if (a >= dataBase && !(etiquetasPorPc.get(a) || []).includes(n)) {
      if (!porDir.has(a)) porDir.set(a, []);
      porDir.get(a).push(n);
    }
  }
  let hd = "<thead><tr><th>Dirección</th><th>Palabra (hex)</th><th>Bytes</th><th>ASCII</th><th>Etiquetas</th></tr></thead><tbody>";
  for (let o = 0; o < datos.length; o += 4) {
    const b = [0, 1, 2, 3].map(k => datos[o + k] ?? 0);
    const w = (b[0] | (b[1] << 8) | (b[2] << 16) | (b[3] << 24)) >>> 0;
    const etq = []; for (let k = 0; k < 4; k++) if (porDir.has(dataBase + o + k)) etq.push(...porDir.get(dataBase + o + k));
    const ascii = b.map(x => x >= 32 && x < 127 ? String.fromCharCode(x) : "·").join("");
    hd += `<tr><td>0x${hex8(dataBase + o)}</td><td>${hex8(w)}</td><td>${b.map(x => x.toString(16).padStart(2, "0")).join(" ")}</td><td>${esc(ascii)}</td><td class="src">${esc(etq.join(", "))}</td></tr>`;
  }
  if (!datos.length) hd += '<tr><td colspan="5" class="empty">El programa no usa el segmento .data</td></tr>';
  d.innerHTML = hd + "</tbody>";
  $("data-info").textContent = `${datos.length} bytes · desde 0x${hex8(dataBase)} · little-endian`;
}
$("bin-table").addEventListener("click", e => {
  const tr = e.target.closest("tr[data-i]"); if (!tr) return;
  seleccionar(+tr.dataset.i);
});
function seleccionar(i) {
  estado.sel = i;
  const it = estado.r.prog.items[i];
  estado.fmt = formatoTabla(it);
  pintarOrganizacion(); marcarSeleccion();
}
function marcarSeleccion() {
  document.querySelectorAll(".bin-table tr.sel, .cl.sel").forEach(x => x.classList.remove("sel"));
  const r = estado.r; if (!r || !r.prog || estado.sel === null) return;
  const it = r.prog.items[estado.sel];
  const tr = $("bin-table").querySelector(`tr[data-i="${estado.sel}"]`); if (tr) tr.classList.add("sel");
  const cl = $("asm-view").querySelector(`.cl[data-l="${it.linea}"]`); if (cl) cl.classList.add("sel");
}
function desplazarA(el) { if (el) el.scrollIntoView({ block: "center", behavior: "auto" }); }

/* ---------- organización ---------- */
const FORMATOS = {
  R: { titulo: "Instrucciones tipo R", desc: "Operaciones entre registros: rd = rs1 op rs2. funct7 y funct3 eligen la operación; el opcode 0110011 es común a todas.",
    cols: [["funct7", "31:25", ""], ["rs2", "24:20", "c-rs2"], ["rs1", "19:15", "c-rs1"], ["funct3", "14:12", ""], ["rd", "11:7", "c-rd"], ["opcode", "6:0", ""]],
    filas: [["add", "0000000", "000"], ["sub", "0100000", "000"], ["and", "0000000", "111"], ["or", "0000000", "110"], ["xor", "0000000", "100"],
      ["slt", "0000000", "010"], ["sltu", "0000000", "011"], ["sll", "0000000", "001"], ["srl", "0000000", "101"], ["sra", "0100000", "101"],
      ["mul", "0000001", "000", "ext"], ["div", "0000001", "100", "ext"], ["divu", "0000001", "101", "ext"],
      ["rem", "0000001", "110", "ext"], ["remu", "0000001", "111", "ext"]].map(([m, f7, f3, x]) => ({ m, x, v: [f7, "rs2", "rs1", f3, "rd", "0110011"] })) },
  I: { titulo: "Instrucciones tipo I", desc: "Un registro fuente y un inmediato de 12 bits con signo: operaciones con constante, cargas desde memoria, jalr y ecall.",
    cols: [["imm[11:0]", "31:20", "c-imm"], ["rs1", "19:15", "c-rs1"], ["funct3", "14:12", ""], ["rd", "11:7", "c-rd"], ["opcode", "6:0", ""]],
    filas: [["addi", "imm", "000", "0010011"], ["slti", "imm", "010", "0010011"], ["sltiu", "imm", "011", "0010011"], ["xori", "imm", "100", "0010011"],
      ["ori", "imm", "110", "0010011"], ["andi", "imm", "111", "0010011"], ["slli", "0000000 shamt", "001", "0010011"], ["srli", "0000000 shamt", "101", "0010011"],
      ["srai", "0100000 shamt", "101", "0010011"], ["lb", "imm", "000", "0000011"], ["lh", "imm", "001", "0000011"], ["lw", "imm", "010", "0000011"],
      ["lbu", "imm", "100", "0000011"], ["lhu", "imm", "101", "0000011"], ["flw", "imm", "010", "0000111", null, null, "ext"], ["fld", "imm", "011", "0000111", null, null, "ext"],
      ["jalr", "imm", "000", "1100111"], ["ecall", "000000000000", "000", "1110011", "00000", "00000"]].map(([m, im, f3, op, rs1, rd, x]) => ({ m, x, v: [im, rs1 || "rs1", f3, rd || "rd", op] })) },
  S: { titulo: "Instrucciones tipo S", desc: "Almacenamiento: guarda rs2 en memoria[rs1 + imm]. El inmediato se parte en dos campos para que rs1 y rs2 queden siempre en la misma posición.",
    cols: [["imm[11:5]", "31:25", "c-imm"], ["rs2", "24:20", "c-rs2"], ["rs1", "19:15", "c-rs1"], ["funct3", "14:12", ""], ["imm[4:0]", "11:7", "c-imm"], ["opcode", "6:0", ""]],
    filas: [["sb", "000", "0100011"], ["sh", "001", "0100011"], ["sw", "010", "0100011"], ["fsw", "010", "0100111", "ext"], ["fsd", "011", "0100111", "ext"]]
      .map(([m, f3, op, x]) => ({ m, x, v: ["imm", "rs2", "rs1", f3, "imm", op] })) },
  B: { titulo: "Instrucciones tipo B", desc: "Saltos condicionales: compara rs1 con rs2 y suma al pc un desplazamiento par de 13 bits (el bit 0 siempre es 0 y no se guarda).",
    cols: [["imm[12|10:5]", "31:25", "c-imm"], ["rs2", "24:20", "c-rs2"], ["rs1", "19:15", "c-rs1"], ["funct3", "14:12", ""], ["imm[4:1|11]", "11:7", "c-imm"], ["opcode", "6:0", ""]],
    filas: [["beq", "000"], ["bne", "001"], ["blt", "100"], ["bge", "101"], ["bltu", "110"], ["bgeu", "111"]].map(([m, f3]) => ({ m, v: ["imm", "rs2", "rs1", f3, "imm", "1100011"] })) },
  U: { titulo: "Instrucciones tipo U", desc: "Inmediato superior de 20 bits: lui carga una constante en los bits altos; auipc la suma al pc (base de la y de call).",
    cols: [["imm[31:12]", "31:12", "c-imm"], ["rd", "11:7", "c-rd"], ["opcode", "6:0", ""]],
    filas: [["lui", "0110111"], ["auipc", "0010111"]].map(([m, op]) => ({ m, v: ["imm", "rd", op] })) },
  J: { titulo: "Instrucciones tipo J", desc: "Salto incondicional jal: guarda pc+4 en rd y salta ±1 MiB. Las pseudoinstrucciones j y call se apoyan en él o en jalr.",
    cols: [["imm[20|10:1|11|19:12]", "31:12", "c-imm"], ["rd", "11:7", "c-rd"], ["opcode", "6:0", ""]],
    filas: [{ m: "jal", v: ["imm", "rd", "1101111"] }] },
  FD: { titulo: "Extensiones F y D (punto flotante)", desc: "Formato R con opcode 1010011. funct7 = operación (5 bits) + formato (00 float, 01 double); el campo rm elige el redondeo (111 = el del sistema, 001 = truncar).",
    cols: [["funct7", "31:25", ""], ["rs2", "24:20", "c-rs2"], ["rs1", "19:15", "c-rs1"], ["rm", "14:12", ""], ["rd", "11:7", "c-rd"], ["opcode", "6:0", ""]],
    filas: [["fadd.s", "0000000"], ["fadd.d", "0000001"], ["fsub.s", "0000100"], ["fsub.d", "0000101"], ["fmul.s", "0001000"], ["fmul.d", "0001001"],
      ["fdiv.s", "0001100"], ["fdiv.d", "0001101"], ["fsqrt.d", "0101101", "00000"], ["fsgnj.d", "0010001", null, "000"], ["fsgnjn.d", "0010001", null, "001"],
      ["fsgnjx.d", "0010001", null, "010"], ["feq.d", "1010001", null, "010"], ["flt.d", "1010001", null, "001"], ["fle.d", "1010001", null, "000"],
      ["fcvt.w.d", "1100001", "00000"], ["fcvt.wu.d", "1100001", "00001"], ["fcvt.d.w", "1101001", "00000"], ["fcvt.d.wu", "1101001", "00001"],
      ["fcvt.s.d", "0100000", "00001"], ["fcvt.d.s", "0100001", "00000"], ["fcvt.w.s", "1100000", "00000"], ["fcvt.s.w", "1101000", "00000"]]
      .map(([m, f7, rs2, rm]) => ({ m, v: [f7, rs2 || "rs2", "rs1", rm || "rm", "rd", "1010011"] })) },
};
/* RISC-V del curso: solo las 33 instrucciones (sin M, F/D, jalr, ecall, U ni J) */
const FORMATOS_RV = {};
for (const f of ["R", "I", "S", "B"]) FORMATOS_RV[f] = Object.assign({}, FORMATOS[f], { filas: FORMATOS[f].filas.filter(x => INSTRUCCIONES_CURSO.has(x.m)) });
FORMATOS_RV.I.desc = "Un registro fuente y un inmediato de 12 bits con signo: operaciones con constante y cargas desde memoria.";
const FORMATOS_MIPS = {
  R: { titulo: "MIPS32 · tipo R", desc: "Operaciones entre registros: rd = rs op rt. El opcode es 000000 y funct elige la operación; los desplazamientos con constante usan shamt.",
    cols: [["op", "31:26", ""], ["rs", "25:21", "c-rs1"], ["rt", "20:16", "c-rs2"], ["rd", "15:11", "c-rd"], ["shamt", "10:6", "c-imm"], ["funct", "5:0", ""]],
    filas: [["addu", "100001"], ["subu", "100011"], ["and", "100100"], ["or", "100101"], ["xor", "100110"], ["nor", "100111"], ["slt", "101010"], ["sltu", "101011"],
      ["sllv", "000100"], ["srlv", "000110"], ["srav", "000111"], ["sll", "000000", true], ["srl", "000010", true], ["sra", "000011", true]]
      .map(([m, fn, sh]) => ({ m, v: ["000000", sh ? "00000" : "rs", "rt", "rd", sh ? "shamt" : "00000", fn] })) },
  I: { titulo: "MIPS32 · tipo I", desc: "Un registro y un inmediato de 16 bits: operaciones con constante (andi/ori/xori lo extienden con ceros), cargas, almacenamientos y saltos beq/bne (desplazamiento en palabras). No hay tipo J: el salto incondicional es beq $zero, $zero.",
    cols: [["op", "31:26", ""], ["rs", "25:21", "c-rs1"], ["rt", "20:16", "c-rd"], ["imm", "15:0", "c-imm"]],
    filas: [["addiu", "001001"], ["slti", "001010"], ["sltiu", "001011"], ["andi", "001100"], ["ori", "001101"], ["xori", "001110"],
      ["lb", "100000"], ["lh", "100001"], ["lw", "100011"], ["lbu", "100100"], ["lhu", "100101"], ["sb", "101000"], ["sh", "101001"], ["sw", "101011"],
      ["beq", "000100"], ["bne", "000101"]].map(([m, op]) => ({ m, v: [op, "rs", "rt", "imm"] })) },
};
const FORMATOS_ARM = {
  DP: { chip: "Datos", titulo: "ARMv7 · procesamiento de datos", desc: "Rd = Rn op operando2. El operando2 es un inmediato de 8 bits rotado o un registro desplazado (por constante o por registro). cmp y cmn solo actualizan las banderas NZCV que leen las condiciones (lt, ge, lo, hs…).",
    cols: [["cond", "31:28", ""], ["00", "27:26", ""], ["I", "25", ""], ["opcode", "24:21", ""], ["S", "20", ""], ["Rn", "19:16", "c-rs1"], ["Rd", "15:12", "c-rd"], ["operand2", "11:0", "c-imm"]],
    filas: [["and", "0000"], ["eor", "0001"], ["sub", "0010"], ["add", "0100"], ["cmp", "1010", "1"], ["cmn", "1011", "1"], ["orr", "1100"], ["mov", "1101"], ["bic", "1110"], ["mvn", "1111"]]
      .map(([m, opc, S]) => ({ m, v: ["cond", "00", "I", opc, S || "0", "Rn", "Rd", "operand2"] })) },
  MEM: { chip: "Memoria", titulo: "ARMv7 · LDR / STR", desc: "Carga o guarda una palabra o un byte sin signo en [Rn ± imm12]. P = 1 (pre-índice), W = 0 (Rn no cambia).",
    cols: [["cond", "31:28", ""], ["01", "27:26", ""], ["I", "25", ""], ["P", "24", ""], ["U", "23", ""], ["B", "22", ""], ["W", "21", ""], ["L", "20", ""], ["Rn", "19:16", "c-rs1"], ["Rd", "15:12", "c-rd"], ["imm12", "11:0", "c-imm"]],
    filas: [["ldr", "0", "1"], ["str", "0", "0"], ["ldrb", "1", "1"], ["strb", "1", "0"]].map(([m, B, L]) => ({ m, v: ["cond", "01", "0", "1", "U", B, "0", L, "Rn", "Rd", "imm12"] })) },
  MEMX: { chip: "Memoria extra", titulo: "ARMv7 · medias palabras y bytes con signo", desc: "LDRH/STRH/LDRSB/LDRSH: el desplazamiento de 8 bits se parte en immH e immL; los bits S y H eligen el tamaño y el signo.",
    cols: [["cond", "31:28", ""], ["000", "27:25", ""], ["P", "24", ""], ["U", "23", ""], ["1", "22", ""], ["W", "21", ""], ["L", "20", ""], ["Rn", "19:16", "c-rs1"], ["Rd", "15:12", "c-rd"], ["immH", "11:8", "c-imm"], ["1SH1", "7:4", ""], ["immL", "3:0", "c-imm"]],
    filas: [["ldrh", "1", "1011"], ["strh", "0", "1011"], ["ldrsb", "1", "1101"], ["ldrsh", "1", "1111"]].map(([m, L, sh]) => ({ m, v: ["cond", "000", "1", "U", "1", "0", L, "Rn", "Rd", "immH", sh, "immL"] })) },
  B: { chip: "Salto", titulo: "ARMv7 · salto B", desc: "pc = pc + 8 + 4 × imm24 si se cumple la condición. Con cond = 1110 (siempre) es el salto incondicional; ARM no tiene j.",
    cols: [["cond", "31:28", ""], ["101", "27:25", ""], ["L", "24", ""], ["imm24", "23:0", "c-imm"]],
    filas: [{ m: "b", v: ["cond", "101", "0", "imm24"] }] },
};
function formatosDe(isa) { const b = isaBase(isa); return b === "mips" ? FORMATOS_MIPS : b === "arm" ? FORMATOS_ARM : b === "riscv" ? FORMATOS_RV : FORMATOS; }
/* Tabla de la pestaña Organización donde se muestra una instrucción */
function formatoTabla(it) { return it.fp ? "FD" : it.fmt; }
function usos() {
  const u = {}; const r = estado.r;
  if (r && r.prog) for (const it of r.prog.items) u[it.op] = (u[it.op] || 0) + 1;
  return u;
}
function pintarOrganizacion() {
  const r = estado.r, u = usos(), TAB = formatosDe(modoActual());
  if (!TAB[estado.fmt]) estado.fmt = Object.keys(TAB)[0];
  const nomFmt = f => TAB[f].chip || (f === "FD" ? "F/D" : "Tipo " + f);
  // chips de formato
  const porFmt = {}; if (r && r.prog) for (const it of r.prog.items) { const f = formatoTabla(it); porFmt[f] = (porFmt[f] || 0) + 1; }
  $("fmt-chips").innerHTML = Object.keys(TAB).map(f =>
    `<button class="chip" type="button" data-fmt="${f}" aria-pressed="${f === estado.fmt}">${nomFmt(f)}<span class="count">${porFmt[f] || 0}</span></button>`).join("");
  // tabla del formato
  const F = TAB[estado.fmt];
  $("fmt-title").textContent = F.titulo;
  $("fmt-desc").textContent = F.desc;
  let h = `<thead><tr><th class="bitpos"></th>${F.cols.map(c => `<th class="bitpos">${c[1]}</th>`).join("")}<th class="bitpos"></th></tr>`;
  h += `<tr><th class="mn">${nomFmt(estado.fmt)}</th>${F.cols.map(c => `<th class="${c[2]}">${c[0]}</th>`).join("")}<th class="uses">usos</th></tr></thead><tbody>`;
  for (const f of F.filas) {
    const n = u[f.m] || 0;
    h += `<tr class="${n ? "used" : "unused"}${f.x ? " ext" : ""}"><td class="mn"><span>${f.m}</span></td>` +
      f.v.map((v, k) => `<td class="${F.cols[k][2]}">${/^[01 ]+$/.test(v) ? v.split("").join(" ").replace(/\s+/g, " ") : esc(v)}</td>`).join("") +
      `<td class="uses">${n ? "× " + n : ""}</td></tr>`;
  }
  $("fmt-table").innerHTML = h + "</tbody>";
  // instrucción seleccionada
  const d = $("decode");
  if (!r || !r.prog || estado.sel === null) { d.innerHTML = '<div class="empty">Compila un programa sin errores para ver la codificación de sus instrucciones.</div>'; return; }
  const it = r.prog.items[estado.sel];
  const total = it.campos.reduce((s, c) => s + (c.hi - c.lo + 1), 0);
  d.innerHTML = `<div class="decode-head"><span class="ins">${esc(it.texto)}</span>
      <span class="meta">${esc(nomFmt(formatoTabla(it)) || it.fmt)}${it.fp ? " (punto flotante)" : ""} · 0x${hex8(it.pc)} · desde «${esc(it.fuente)}»</span></div>
    <div style="overflow-x:auto"><div class="fields">${it.campos.map(c => `
      <div class="field ${c.clase === "fn" ? "" : c.clase}" style="flex:${c.hi - c.lo + 1} 1 0">
        <span class="rng">${c.hi}${c.hi !== c.lo ? ":" + c.lo : ""}</span>
        <span class="val">${c.valor}</span>
        <span class="nm">${esc(c.nombre)}</span>
        <span class="mean">${esc(c.sig || "")}</span>
      </div>`).join("")}</div></div>
    <div class="hexline">${total} bits = 0x${hex8(it.word)} · ${bin(it.word, 32).replace(/(.{4})/g, "$1 ").trim()}</div>
    <div class="panel-tools"><button class="btn small" type="button" id="btn-prev">← Anterior</button><button class="btn small" type="button" id="btn-next">Siguiente →</button>
      <span class="src">Instrucción ${estado.sel + 1} de ${r.prog.items.length}</span></div>`;
  $("btn-prev").onclick = () => { if (estado.sel > 0) seleccionar(estado.sel - 1); };
  $("btn-next").onclick = () => { if (estado.sel < r.prog.items.length - 1) seleccionar(estado.sel + 1); };
}
$("fmt-chips").addEventListener("click", e => {
  const b = e.target.closest(".chip"); if (!b) return;
  estado.fmt = b.dataset.fmt; pintarOrganizacion();
});

/* ---------- copiar ---------- */
function toast(t) { const el = $("toast"); el.textContent = t; el.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("show"), 1800); }
async function copiar(texto, que) {
  try { await navigator.clipboard.writeText(texto); toast(`${que} copiado`); }
  catch {
    const ta = document.createElement("textarea"); ta.value = texto; document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch {}
    ta.remove(); toast(ok ? `${que} copiado` : "No se pudo copiar; selecciona el texto a mano");
  }
}
function palabrasDataDe(prog) {
  const b = prog.datos, out = [];
  for (let o = 0; o < b.length; o += 4)
    out.push(((b[o] ?? 0) | ((b[o + 1] ?? 0) << 8) | ((b[o + 2] ?? 0) << 16) | ((b[o + 3] ?? 0) << 24)) >>> 0);
  return out;
}
function descargarArchivo(nombre, contenido, mime = "text/plain;charset=utf-8") {
  const blob = contenido instanceof Uint8Array ? new Blob([contenido], { type: mime }) : new Blob([contenido], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = nombre;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function exportarBinarioWeb(fmt) {
  if (!estado.r || !estado.r.prog) { toast("Compila un programa sin errores antes de exportar"); return; }
  const prog = estado.r.prog;
  const base = $("ejemplo").value || "programa";
  const textWords = prog.items.map(it => it.word >>> 0);
  const dataWords = palabrasDataDe(prog);
  const words = organizacion(prog.isa) === "multiciclo" && dataWords.length ? [...textWords, ...dataWords] : textWords;
  const formatea = (ws, f) => {
    if (f === "hex") return ws.map(w => hex8(w)).join("\n") + "\n";
    if (f === "txt") return ws.map(w => (w >>> 0).toString(2).padStart(32, "0")).join("\n") + "\n";
    if (f === "coe") return "memory_initialization_radix=16;\nmemory_initialization_vector=\n" + (ws.length ? ws.map(w => hex8(w)).join(",\n") : "00000000") + ";\n";
    const buf = new Uint8Array(ws.length * 4);
    ws.forEach((w, i) => { buf[i * 4] = w & 255; buf[i * 4 + 1] = (w >>> 8) & 255; buf[i * 4 + 2] = (w >>> 16) & 255; buf[i * 4 + 3] = w >>> 24; });
    return buf;
  };
  const ext = fmt === "txt" ? "_bin.txt" : "." + fmt;
  const mime = fmt === "bin" ? "application/octet-stream" : "text/plain;charset=utf-8";
  descargarArchivo(`${base}_${prog.isa}${ext}`, formatea(words, fmt), mime);
  if (organizacion(prog.isa) !== "multiciclo" && dataWords.length) {
    descargarArchivo(`${base}_${prog.isa}_data${ext}`, formatea(dataWords, fmt), mime);
  }
  toast(`Exportado en formato .${fmt}`);
}
$("btn-copiar-asm").addEventListener("click", () => estado.r && estado.r.asm && copiar(estado.r.asm, "Ensamblador"));
$("btn-copiar-cpulator").addEventListener("click", () => {
  const r = estado.r; if (!r || !r.asm || !r.prog) return;
  copiar(ensambladorParaCPUlator(r.asm, modoActual(), r.prog.mapaRegs), "Código para CPUlator");
});
$("btn-copiar-text").addEventListener("click", () => estado.r && estado.r.prog && copiar(estado.r.prog.items.map(it => hex8(it.word)).join("\n") + "\n", "Segmento .text"));
$("btn-copiar-data").addEventListener("click", () => {
  if (!estado.r || !estado.r.prog) return;
  copiar(palabrasDataDe(estado.r.prog).map(w => hex8(w)).join("\n") + "\n", "Segmento .data");
});
$("btn-exportar-hex").addEventListener("click", () => exportarBinarioWeb("hex"));
$("btn-exportar-txt").addEventListener("click", () => exportarBinarioWeb("txt"));
$("btn-exportar-bin").addEventListener("click", () => exportarBinarioWeb("bin"));
/* .vhd: se vuelve a compilar en el modo multiciclo de la ISA elegida (código y datos en una sola memoria) */
/* nombre del archivo: el del ejemplo (ej_02_fibonacci), con la ISA si no es RISC-V
   y "_editado" si el código ya no es el del ejemplo; "programa" para código propio */
function nombreArchivoVHDL() {
  const c = CASOS_CURSO.find(x => x.id === $("ejemplo").value);
  let n = c ? c.archivo.split("/").pop().replace(/\.c$/, "") : "programa";
  if (c && fuente.value !== c.codigo) n += "_editado";
  if ($("isa").value !== "riscv") n += "_" + $("isa").value;
  return n;
}
$("btn-exportar-vhd").addEventListener("click", () => {
  const modo = MODO_MULTI_DE[$("isa").value] || "multiciclo";
  const r = compilarTodo(fuente.value, modo, false);
  if (!r.prog) { toast("Compila un programa sin errores antes de exportar"); return; }
  const nombre = nombreArchivoVHDL();
  const m = memoriaVHDL(r.prog, nombre);
  if (m.error) { toast(m.error); return; }
  descargarArchivo(`${nombre}.vhd`, m.texto);   // la entidad sigue siendo "memory"; solo cambia el nombre del archivo
  toast(`Exportado ${nombre}.vhd (${m.palabras} de ${PALABRAS_MEMORIA_VHDL} palabras)`);
});

/* ---------- controles ---------- */
const ENTRADAS_EJEMPLO = {};
/* ejemplos del procesador del curso: se agregan al selector desde js/casos_curso.js */
(function agregarEjemplosCurso() {
  const sel = $("ejemplo");
  {
    const og = document.createElement("optgroup");
    og.label = `Ejemplos (${CASOS_CURSO.length})`;
    for (const c of CASOS_CURSO) {
      const o = document.createElement("option");
      o.value = c.id; o.textContent = `${c.id.slice(3)} · ${c.titulo} (a0 = ${c.codigo_salida})`;
      og.appendChild(o);
    }
    sel.insertBefore(og, sel.firstChild);
  }
  sel.selectedIndex = 0;
})();
function textoEjemplo(nombre) {
  const c = CASOS_CURSO.find(x => x.id === nombre);
  if (c) return c.codigo;
  const el = $("ej-" + nombre);
  return el ? el.textContent : null;
}
function cargarEjemplo(nombre) {
  fuente.value = textoEjemplo(nombre);
  $("entrada").value = ENTRADAS_EJEMPLO[nombre] || "";
  store.set("fuente", fuente.value); store.set("ejemplo", nombre); store.set("entrada", $("entrada").value);
  compilar(true);
}
$("entrada").addEventListener("input", () => store.set("entrada", $("entrada").value));
$("ejemplo").addEventListener("change", e => cargarEjemplo(e.target.value));
$("isa").addEventListener("change", () => { store.set("isa", modoActual()); compilar(true); });
$("btn-compilar").addEventListener("click", () => compilar(false));
$("btn-ejecutar").addEventListener("click", () => { compilar(true); });
$("btn-ejecutar-2").addEventListener("click", () => { compilar(true); });

/* ---------- arranque ---------- */
(function iniciar() {
  const ej = store.get("ejemplo"), ejValido = ej && textoEjemplo(ej) !== null;
  if (ejValido) $("ejemplo").value = ej;
  const isa = store.get("isa"), modoGuardado = isa && MODOS_CURSO.includes(isa) ? isa : "monociclo";
  $("isa").value = isaBase(modoGuardado);
  // si el ejemplo guardado ya no existe (p. ej. los programas con printf), se empieza de nuevo
  fuente.value = (ejValido && store.get("fuente")) || textoEjemplo($("ejemplo").value);
  const ent = store.get("entrada");
  $("entrada").value = ent !== null ? ent : (ENTRADAS_EJEMPLO[$("ejemplo").value] || "");
  mostrarTab(location.hash.slice(1) || store.get("tab") || "codigo-c");
  compilar(true);
})();

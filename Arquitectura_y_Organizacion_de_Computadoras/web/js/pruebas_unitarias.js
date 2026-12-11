"use strict";
/* =====================================================================
   PRUEBAS UNITARIAS: traducción, codificación y simulación de RISC-V,
   MIPS32 y ARMv7. Cada prueba lanza un Error si falla.
   ===================================================================== */
function igual(a, b, que = "") {
  const ta = typeof a === "object" ? JSON.stringify(a) : String(a), tb = typeof b === "object" ? JSON.stringify(b) : String(b);
  if (ta !== tb) throw new Error(`${que}: se esperaba ${tb}, llegó ${ta}`);
}
function cierto(c, que) { if (!c) throw new Error(que); }
const huella = s => { let x = 5381; for (let i = 0; i < s.length; i++) x = ((x * 33) ^ s.charCodeAt(i)) >>> 0; return x; };
const hexw = w => "0x" + (w >>> 0).toString(16).toUpperCase().padStart(8, "0");

/* huellas del RISC-V del curso (ejemplos ej_01..ej_06): [asm, palabras] */
const HUELLAS_RV = {"ej_01":{"monociclo":[2766440760,3388838867],"multiciclo":[3030418642,1188631529]},"ej_02":{"monociclo":[1540917372,533033663],"multiciclo":[2338316054,3876411251]},"ej_03":{"monociclo":[127691856,1387740533],"multiciclo":[1209316666,51737880]},"ej_04":{"monociclo":[64907565,3630757822],"multiciclo":[1411527111,2037423336]},"ej_05":{"monociclo":[2808264599,3578923640],"multiciclo":[3593186109,353969243]},"ej_06":{"monociclo":[3740247300,316099502],"multiciclo":[2983430958,299504568]}};
/* ciclos de RISC-V: [monociclo, multiciclo] */
const CICLOS_RV = {ej_01:[1430,6027],ej_02:[290,1233],ej_03:[36,152],ej_04:[36,151],ej_05:[308,1251],ej_06:[235,973]};

/* la cabecera del .s cambió de nombre a propósito; para comparar se repone la original */
function cabeceraOriginal(asm, modo) {
  const l = asm.split("\n");
  l[1] = "#  Código generado por el compilador C -> RISC-V";
  l[2] = `#  ISA destino: RV32I del curso (33 instrucciones)   |   Entorno: procesador del curso: ${modo === "monociclo" ? "Monociclo" : "Multiciclo"}`;
  return l.join("\n");
}
const casoCurso = id => CASOS_CURSO.find(c => c.id === id);
/* compila y ejecuta un ejemplo del curso en un modo; compara con lo esperado y con RV32IM */
function verificarEjemplo(id, modo) {
  const c = casoCurso(id);
  const ref = compilarTodo(c.codigo, "rv32im", false), er = ejecutar(ref.prog, "", {});
  const r = compilarTodo(c.codigo, modo, false);
  cierto(r.prog, `${id} en ${modo} no compiló: ${(r.mensajes.find(m => m.tipo === "err") || {}).texto}`);
  const ej = ejecutar(r.prog, "", {});
  cierto(!ej.error, `${id} en ${modo}: ${ej.error}`);
  igual(ej.codigo, c.codigo_salida, `${id} en ${modo}: valor de main`);
  igual(volcarGlobales(r, ej), volcarGlobales(ref, er), `${id} en ${modo}: memoria final`);
  return { r, ej };
}
const sinSaltosJ = asm => !/^\s*(j|jal|jalr)\b/m.test(asm);

const PRUEBAS_UNITARIAS = [
  { nombre: "modos: isaBase y organizacion", fn() {
    igual(isaBase("mips_multi"), "mips", "isaBase mips_multi"); igual(isaBase("arm_mono"), "arm", "isaBase arm_mono");
    igual(isaBase("multiciclo"), "riscv", "isaBase multiciclo"); igual(isaBase("rv32im"), "rv32", "isaBase rv32im");
    igual(organizacion("arm_mono"), "monociclo", "organizacion arm_mono"); igual(organizacion("mips_multi"), "multiciclo", "organizacion mips_multi");
    igual(MODOS_CURSO, ["monociclo", "multiciclo", "mips_mono", "mips_multi", "arm_mono", "arm_multi"], "MODOS_CURSO");
  } },
  { nombre: "riscv: salida y ciclos sin cambios (ejemplos × 2)", fn() {
    for (const c of CASOS_CURSO) for (const m of ["monociclo", "multiciclo"]) {
      const r = compilarTodo(c.codigo, m, true);
      igual([huella(cabeceraOriginal(r.asm, m)), huella(r.prog.items.map(i => i.word).join(","))], HUELLAS_RV[c.id][m], `${c.id} ${m} huella`);
      igual(ejecutar(r.prog, "", {}).ciclos.ciclos, CICLOS_RV[c.id][m === "monociclo" ? 0 : 1], `${c.id} ${m} ciclos`);
    }
  } },
  /* ---------------- MIPS32: traducción y ensamblador ---------------- */
  { nombre: "mips: codificación R, I, carga y salto", fn() {
    const p = ensamblarMIPS(".text\n_start:\n addu $t0, $t1, $t2\n lw $t0, 4($sp)\ne: beq $zero, $zero, e\n", "mips_mono");
    igual(p.items.map(i => hexw(i.word)), ["0x012A4021", "0x8FA80004", "0x1000FFFF"], "palabras");
    igual(p.items.map(i => i.fmt), ["R", "I", "I"], "formatos");
  } },
  { nombre: "mips: blt se traduce a slt + bne", fn() {
    const asm = traducirMIPS([iB("blt", 10, 11, "e")], {});
    cierto(/slt \$at, \$a0, \$a1/.test(asm), "falta slt $at, $a0, $a1:\n" + asm);
    cierto(/bne \$at, \$zero, e/.test(asm), "falta bne $at, $zero, e:\n" + asm);
  } },
  { nombre: "mips: xori -1 es nor; andi negativo usa $at", fn() {
    const a = traducirMIPS([iI("xori", 10, 11, -1)], {});
    cierto(/nor \$a0, \$a1, \$zero/.test(a), "xori -1:\n" + a);
    const b = traducirMIPS([iI("andi", 10, 10, -4)], {});
    cierto(/addiu \$at, \$zero, -4/.test(b) && /and \$a0, \$a0, \$at/.test(b), "andi -4:\n" + b);
  } },
  { nombre: "mips: ningún j / jal / jalr (ejemplos)", fn() {
    for (const c of CASOS_CURSO) for (const m of ["mips_mono", "mips_multi"]) {
      const r = compilarTodo(c.codigo, m, true);
      cierto(r.asm && r.prog, `${c.id} ${m}: ${(r.mensajes.find(x => x.tipo === "err") || {}).texto}`);
      cierto(sinSaltosJ(r.asm), `${c.id} ${m} contiene j/jal/jalr`);
      cierto(r.prog.items.every(i => (i.word >>> 26) !== 2 && (i.word >>> 26) !== 3), `${c.id} ${m}: palabra de tipo J`);
    }
  } },
  /* ---------------- simulación MIPS ---------------- */
  { nombre: "mips: fin con beq al mismo pc devuelve a0", fn() {
    const p = ensamblarMIPS(".text\n_start:\n addiu $a0, $zero, 42\nfin: beq $zero, $zero, fin\n", "mips_mono");
    const ej = ejecutar(p, "", {});
    igual(ej.error || "", "", "error"); igual(ej.codigo, 42, "codigo");
  } },
  { nombre: "mips_multi: ciclos 5·L + 4·(S+R+I) + 3·B", fn() {
    const p = ensamblarMIPS(".data\nv: .word 7\n.text\n_start:\n lw $a0, v($zero)\n sw $a0, v($zero)\n addu $a0, $a0, $a0\n addiu $a0, $a0, 1\nfin: beq $zero, $zero, fin\n", "mips_multi");
    const ej = ejecutar(p, "", {});
    igual(ej.codigo, 15, "codigo"); igual(ej.ciclos.ciclos, 5 + 4 + 4 + 4 + 3, "ciclos");
    const q = ensamblarMIPS(".text\n_start:\n addiu $a0, $zero, 1\nfin: beq $zero, $zero, fin\n", "mips_mono");
    igual(ejecutar(q, "", {}).ciclos.ciclos, 2, "monociclo");
  } },
  { nombre: "mips_mono: los ejemplos", fn() { for (const c of CASOS_CURSO) verificarEjemplo(c.id, "mips_mono"); } },
  { nombre: "mips_multi: los ejemplos", fn() { for (const c of CASOS_CURSO) verificarEjemplo(c.id, "mips_multi"); } },
  /* ---------------- ARMv7 A32: traducción y ensamblador ---------------- */
  { nombre: "arm: codificación DP, LDR, B, SVC, NOP", fn() {
    const p = ensamblarARM(".text\n_start:\n add r0, r1, r2\n ldr r0, [r1, #4]\n mov r3, r4, lsl r12\n ldrsh r2, [r3, #-6]\n nop\ne: b e\n", "arm_mono");
    igual(p.items.map(i => hexw(i.word)), ["0xE0810002", "0xE5910004", "0xE1A03C14", "0xE15320F6", "0xE1A00000", "0xEAFFFFFE"], "palabras");
    igual(p.items.map(i => i.fmt), ["DP", "MEM", "DP", "MEMX", "DP", "B"], "formatos");
  } },
  { nombre: "arm: condiciones (movlt, bhs, cmp)", fn() {
    const p = ensamblarARM(".text\n_start:\n cmp r0, #5\n movlt r1, #1\n movge r1, #0\ne: bhs e\n", "arm_mono");
    igual(p.items.map(i => hexw(i.word)), ["0xE3500005", "0xB3A01001", "0xA3A01000", "0x2AFFFFFE"], "palabras");
  } },
  { nombre: "arm: slt usa cmp + movlt + movge", fn() {
    const asm = traducirARM([iR("slt", 10, 11, 12)], {});
    cierto(/cmp r\d+, r\d+/.test(asm) && /movlt r\d+, #1/.test(asm) && /movge r\d+, #0/.test(asm), asm);
  } },
  { nombre: "arm: destino en banco se guarda con str", fn() {
    const mapa = new Array(32).fill(null); mapa[1] = { fisico: 14 }; mapa[2] = { fisico: 13 }; mapa[10] = { fisico: 0 }; mapa[11] = { fisico: 1 }; mapa[5] = { banco: 5 };
    const asm = traducirARM([iR("slt", 5, 10, 11)], { mapaForzado: mapa });
    cierto(/movge r11, #0\s*\n\s*str r11, \[r10, #20\]/.test(asm), asm);
    const asm2 = traducirARM([iL("lw", 5, 8, 10)], { mapaForzado: mapa });
    cierto(/ldr r11, \[r0, #8\]\s*\n\s*str r11, \[r10, #20\]/.test(asm2), asm2);
  } },
  { nombre: "arm: shift por registro enmascara a 5 bits", fn() {
    const asm = traducirARM([iR("sll", 10, 11, 12)], {});
    cierto(/and r12, r\d+, #31/.test(asm) && /lsl r12/.test(asm), asm);
  } },
  { nombre: "arm: ningún j / jal / jalr (ejemplos)", fn() {
    for (const c of CASOS_CURSO) for (const m of ["arm_mono", "arm_multi"]) {
      const r = compilarTodo(c.codigo, m, true);
      cierto(r.asm && r.prog, `${c.id} ${m}: ${(r.mensajes.find(x => x.tipo === "err") || {}).texto}`);
      cierto(sinSaltosJ(r.asm), `${c.id} ${m} contiene j/jal/jalr`);
    }
  } },
  /* ---------------- simulación ARM ---------------- */
  { nombre: "arm: fin con b al mismo pc devuelve a0; condición falsa no ejecuta", fn() {
    const mapa = new Array(32).fill(null); mapa[10] = { fisico: 0 };
    const p = ensamblarARM(".text\n_start:\n mov r0, #7\n cmp r0, #9\n movge r0, #1\n addlt r0, r0, #35\nfin: b fin\n", "arm_multi", { mapaRegs: mapa });
    const ej = ejecutar(p, "", {});
    igual(ej.error || "", "", "error"); igual(ej.codigo, 42, "codigo");
    igual(ej.ciclos.ciclos, 4 * 4 + 3, "ciclos multiciclo (4 DP + B)");
  } },
  { nombre: "arm: a0 en el banco se lee al terminar", fn() {
    const mapa = new Array(32).fill(null); mapa[10] = { banco: 10 };
    const p = ensamblarARM(".data\n__banco: .space 128\n.text\n_start:\n movi r10, __banco\n mov r11, #99\n str r11, [r10, #40]\nfin: b fin\n", "arm_mono", { mapaRegs: mapa });
    igual(ejecutar(p, "", {}).codigo, 99, "codigo");
  } },
  { nombre: "arm: shift por registro ≥ 32 igual que RISC-V", fn() {
    const codigo = "int n = 33; int x = 5; int r1; int r2; int r3;\nint main() { r1 = x << n; r2 = x >> n; r3 = -x >> n; return r1 + r2 + r3; }";
    const ref = compilarTodo(codigo, "multiciclo", false), er = ejecutar(ref.prog, "", {});
    for (const m of ["arm_mono", "arm_multi"]) {
      const r = compilarTodo(codigo, m, false); cierto(r.prog, (r.mensajes[0] || {}).texto);
      const ej = ejecutar(r.prog, "", {});
      igual(ej.codigo, er.codigo, m + " codigo"); igual(volcarGlobales(r, ej), volcarGlobales(ref, er), m + " memoria");
    }
  } },
  { nombre: "arm_mono: los ejemplos", fn() { for (const c of CASOS_CURSO) verificarEjemplo(c.id, "arm_mono"); } },
  { nombre: "arm_multi: los ejemplos", fn() { for (const c of CASOS_CURSO) verificarEjemplo(c.id, "arm_multi"); } },
  /* ---------------- exportación a VHDL (memoria del multiciclo) ---------------- */
  { nombre: "vhdl: el Fibonacci de referencia da las mismas palabras que memory.vhd", fn() {
    const p = ensamblar(".text\n_start:\n addi a0, zero, 0\n addi a1, zero, 1\n addi t0, zero, 49\n addi t1, zero, 1\nloop: add a2, a0, a1\n addi t1, t1, 1\n bge t1, t0, fin\n add a0, zero, a1\n add a1, zero, a2\n beq zero, zero, loop\nfin: beq zero, zero, fin\n", "multiciclo");
    const v = memoriaVHDL(p, "fibonacci").texto;
    const esperado = ["00000513", "00100593", "03100293", "00100313", "00b50633", "00130313", "00535863", "00b00533", "00c005b3", "fe0006e3", "00000063"];
    igual([...v.matchAll(/^\s*(\d+)\s+=> x"([0-9a-f]{8})"/gm)].map(m => m[2]), esperado, "palabras");
    cierto(v.includes("entity memory is") && v.includes("others => (others=>'0')") && v.includes("idx <= to_integer(unsigned(addr(11 downto 2)));"), "estructura de la entidad");
    cierto(v.includes("-- 0x18 bge x6, x5, 16   -> fin (0x28)"), "comentario del salto");
  } },
  { nombre: "vhdl: cada ejemplo cabe en 1024 palabras y conserva código y datos", fn() {
    for (const c of CASOS_CURSO) for (const m of ["multiciclo", "mips_multi", "arm_multi"]) {
      const r = compilarTodo(c.codigo, m, false), v = memoriaVHDL(r.prog, c.id);
      cierto(!v.error, `${c.id} ${m}: ${v.error}`);
      const pal = [...v.texto.matchAll(/=> x"([0-9a-f]{8})"/g)].map(x => parseInt(x[1], 16) >>> 0);
      igual(pal.slice(0, r.prog.items.length), r.prog.items.map(i => i.word >>> 0), `${c.id} ${m}: instrucciones`);
      igual(pal.length * 4, r.prog.items.length * 4 + Math.ceil(r.prog.datos.length / 4) * 4, `${c.id} ${m}: tamaño`);
    }
  } },
];

function ejecutarPruebasUnitarias() {
  return PRUEBAS_UNITARIAS.map(p => {
    const t0 = performance.now();
    try { p.fn(); return { nombre: p.nombre, ok: true, detalle: "", ms: performance.now() - t0 }; }
    catch (e) { return { nombre: p.nombre, ok: false, detalle: e.message, ms: performance.now() - t0 }; }
  });
}

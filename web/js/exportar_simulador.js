"use strict";
/* ==========================================================================
   Versión del ensamblador para CPUlator (cpulator.01xz.net), que usa el
   ensamblador de GNU. El código máquina del compilador no cambia; solo se
   adapta el texto:
   - ARM: movi (pseudoinstrucción propia: mov + orr) se escribe como movw/movt,
     porque GNU no puede partir la dirección de una etiqueta en mov + orr.
   - Pila: en CPUlator el código y los datos comparten la memoria desde la
     dirección 0, así que sp = 4096 podría pisar el programa; se pone en 1 MiB.
   - MIPS: se usa el sistema sin ranura de retardo, como el procesador del curso.
     GNU expande "lw $t, etiqueta($zero)" con $at; el traductor solo usa $at
     dentro de un par de instrucciones, así que no hay conflicto.
   - RISC-V: el procesador del curso usa direcciones absolutas de 12 bits
     (addi rd, zero, etiqueta / lw rd, etiqueta(zero)), pero en CPUlator los
     datos quedan más arriba. Se escriben con lui + %lo; para cargas y
     almacenamientos el temporal es gp, que el compilador nunca usa.
   ========================================================================== */
const SIMULADOR_EN_LINEA = {
  riscv: { url: "https://cpulator.01xz.net/?sys=rv32", sistema: "RISC-V RV32" },
  mips: { url: "https://cpulator.01xz.net/?sys=mipsr5b", sistema: "MIPS32r5 (sin ranura de retardo)" },
  arm: { url: "https://cpulator.01xz.net/?sys=arm", sistema: "ARMv7 generic" },
};

/* dónde queda a0 (el valor de main) en la ISA destino */
function ubicacionA0(base, mapaRegs) {
  if (base === "mips") return "$" + NOMBRES_MIPS[(mapaRegs || MAPA_MIPS)[10]];
  const m = mapaRegs && mapaRegs[10];
  if (m && m.fisico !== undefined) return "r" + m.fisico;
  if (m && m.banco !== undefined) return `la memoria en __banco + ${4 * m.banco}`;
  return "a0";
}

function ensambladorParaCPUlator(asm, isa, mapaRegs) {
  const base = isaBase(isa);
  if (!SIMULADOR_EN_LINEA[base]) return asm;
  const c = base === "arm" ? "@" : "#";
  let s = asm;
  if (base === "riscv") {
    const etq = "[A-Za-z_.$][\\w.$]*";
    // dirección larga: addi rd, zero, %a11(e) ; slli rd, rd, 11 ; ori rd, rd, %b11(e)
    s = s.replace(new RegExp(`^(\\s*)addi (\\w+), zero, %a11\\((${etq})\\)([^\\n]*)\\n\\s*slli \\2, \\2, 11[^\\n]*\\n\\s*ori \\2, \\2, %b11\\(\\3\\)[^\\n]*$`, "gm"),
      (_, ind, rd, e, resto) => `${ind}lui ${rd}, %hi(${e})${resto}\n${ind}addi ${rd}, ${rd}, %lo(${e})`);
    // dirección de 12 bits: addi rd, zero, etiqueta
    s = s.replace(new RegExp(`^(\\s*)addi (\\w+), zero, (${etq})(\\s.*)?$`, "gm"),
      (_, ind, rd, e, resto = "") => `${ind}lui ${rd}, %hi(${e})${resto}\n${ind}addi ${rd}, ${rd}, %lo(${e})`);
    // carga o almacenamiento en etiqueta(zero): gp como temporal
    s = s.replace(new RegExp(`^(\\s*)(lw|lh|lhu|lb|lbu|sw|sh|sb) (\\w+), (${etq})\\(zero\\)(.*)$`, "gm"),
      (_, ind, op, r, e, resto) => `${ind}lui gp, %hi(${e})\n${ind}${op} ${r}, %lo(${e})(gp)${resto}`);
    // pila en 1 MiB: el arranque arma 4096 con addi + slli
    s = s.replace(/^(\s*)addi sp, zero, 2\b[^\n]*\n\s*slli sp, sp, 11[^\n]*$/m,
      `$1lui sp, 0x100                 # CPUlator: pila en 1 MiB (código y datos comparten la memoria)`);
  } else if (base === "arm") {
    s = s.replace(/^(\s*)movi\s+(\w+),\s*([^\s@]+)(.*)$/gm, (_, ind, rd, v, resto) =>
      /^#?-?(0x[0-9a-f]+|\d+)$/i.test(v)
        ? `${ind}movw ${rd}, #${Number(v.replace("#", "")) & 0xFFFF}${resto}`
        : `${ind}movw ${rd}, #:lower16:${v}${resto}\n${ind}movt ${rd}, #:upper16:${v}`);
    s = s.replace(/^(\s*)\.half\b/gm, "$1.hword");     // GNU para ARM no conoce .half
    s = s.replace(/^(\s*)mov sp, #\d+[^\n]*\n\s*mov sp, sp, lsl #\d+[^\n]*$/m,
      `$1movw sp, #0                   @ CPUlator: pila en 1 MiB (código y datos comparten la memoria)\n$1movt sp, #0x10`);
  } else {
    s = s.replace(/^(\s*)addiu \$sp, \$zero, \d+[^\n]*\n\s*sll \$sp, \$sp, \d+[^\n]*$/m,
      `$1lui $sp, 0x10                # CPUlator: pila en 1 MiB (código y datos comparten la memoria)`);
    // CPUlator para MIPS empieza en "main": el arranque (_start) pasa a llamarse main y la función main de C, main_c
    s = s.split("\n").map(l => {
      const i = l.indexOf("#"), cod = i >= 0 ? l.slice(0, i) : l, com = i >= 0 ? l.slice(i) : "";
      return cod.replace(/\bmain\b/g, "main_c").replace(/\b_start\b/g, "main") + com;
    }).join("\n");
    // sin esto, GNU llena "ranuras de retardo" moviendo instrucciones después de los saltos
    s = "    .set noreorder                # CPUlator: no reordenar (el procesador no tiene ranura de retardo)\n" + s;
  }
  const sim = SIMULADOR_EN_LINEA[base];
  const cab = [
    `${c} Versión para CPUlator · sistema ${sim.sistema}: ${sim.url}`,
    `${c} 1) Pega este código en el editor  2) Compile and Load (F5)  3) Continue (F3)`,
    `${c} 4) Cuando el programa llegue al salto final a sí mismo, pulsa Stop (F4):`,
    `${c}    el valor de main (a0) está en ${ubicacionA0(base, mapaRegs)}.`,
    ...(base === "mips" ? [
      `${c} Avisos normales al compilar (no afectan el resultado):`,
      `${c}  - "used $at without .set noat": $at es el temporal del traductor.`,
      `${c}  - "macro instruction expanded into multiple instructions in a branch delay slot":`,
      `${c}    este sistema no tiene ranura de retardo, así que no hay nada que corregir.`,
      `${c}  - "cannot find entry symbol _start": el programa empieza igual en la dirección 0 (main).`,
    ] : []),
    ...(base === "riscv" ? [
      `${c} Para CPUlator las direcciones de datos se escriben con lui + %lo (gp como temporal),`,
      `${c} porque ahí los datos no caben en 12 bits; el procesador del curso no usa lui.`,
    ] : []),
    "",
  ].join("\n");
  return cab + s;
}

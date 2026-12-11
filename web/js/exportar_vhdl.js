"use strict";
/* ==========================================================================
   EXPORTAR A VHDL: memoria unificada del procesador multiciclo del curso.
   Genera la entidad "memory" (1024 palabras de 32 bits, 4 KiB) con el
   programa ya cargado en la señal mem: primero las instrucciones desde la
   dirección 0 y enseguida los datos, igual que el modo multiciclo del
   compilador. La pila empieza en 4096, al final de esta misma memoria.
   ========================================================================== */
const PALABRAS_MEMORIA_VHDL = 1024;
const MODO_MULTI_DE = { riscv: "multiciclo", mips: "mips_multi", arm: "arm_multi" };

/* en RISC-V los comentarios usan x0..x31, como el procesador del curso */
function textoInstruccionVHDL(it, base) {
  if (base !== "riscv") return it.texto;
  const m = it.texto.match(/^(\S+)(.*)$/);
  if (!m) return it.texto;
  return m[1] + m[2].replace(/\b[a-z]+\d*\b/g, r => { const i = ABI.indexOf(r); return i >= 0 ? "x" + i : r; });
}

/* devuelve { texto, palabras } o { error } */
function memoriaVHDL(prog, nombre) {
  const base = isaBase(prog.isa);
  const textWords = prog.items.map(it => it.word >>> 0);
  const b = prog.datos, dataWords = [];
  for (let o = 0; o < b.length; o += 4)
    dataWords.push(((b[o] ?? 0) | ((b[o + 1] ?? 0) << 8) | ((b[o + 2] ?? 0) << 16) | ((b[o + 3] ?? 0) << 24)) >>> 0);
  const total = textWords.length + dataWords.length;
  if (total > PALABRAS_MEMORIA_VHDL)
    return { error: `El programa ocupa ${total} palabras y la memoria tiene ${PALABRAS_MEMORIA_VHDL}` };
  const dataBase = prog.dataBase ?? textWords.length * 4;
  if (dataWords.length && dataBase !== textWords.length * 4)
    return { error: "Los datos no quedan junto al código: exporta desde el modo multiciclo" };

  /* nombres de los datos por dirección */
  const etqDatos = new Map();
  for (const [k, dir] of prog.etiquetas) if (dir >= dataBase && dir < dataBase + dataWords.length * 4) {
    if (!etqDatos.has(dir)) etqDatos.set(dir, []);
    etqDatos.get(dir).push(k);
  }
  const lineas = [];
  const fila = (i, w, coment) => `    ${String(i).padEnd(6)} => x"${hex8(w).toLowerCase()}",  -- 0x${(i * 4).toString(16).toUpperCase().padStart(2, "0")} ${coment}`;
  prog.items.forEach((it, i) => {
    const etqs = prog.etiquetasPorPc.get(it.pc);
    let c = (etqs && it.primera ? etqs.join(", ") + ": " : "") + textoInstruccionVHDL(it, base);
    if (it.destino && (it.fmt === "B" || it.fmt === "J" || (it.ref && it.ref.tipo === "b"))) {
      const d = prog.etiquetas.get(it.destino);
      c += `   -> ${it.destino}${d !== undefined ? ` (0x${d.toString(16).toUpperCase()})` : ""}`;
    }
    lineas.push(fila(i, it.word >>> 0, c));
  });
  dataWords.forEach((w, j) => {
    const dir = dataBase + j * 4, i = textWords.length + j;
    const etqs = etqDatos.get(dir);
    lineas.push(fila(i, w, `${etqs ? etqs.join(", ") + ": " : "    "}.word ${w | 0}`));
  });

  const sistema = { riscv: "RISC-V (RV32I del curso)", mips: "MIPS32", arm: "ARMv7" }[base] || base;
  const texto = [
    `-- ${nombre}: memoria del procesador multiciclo (${sistema})`,
    `-- Generado por el compilador C -> RISC-V · MIPS · ARM.`,
    `-- ${textWords.length} instrucciones desde 0x000 y ${dataWords.length} palabras de datos desde 0x${dataBase.toString(16).toUpperCase()}.`,
    `-- La pila empieza en 4096 (0x1000) y crece hacia abajo dentro de esta memoria.`,
    `-- El programa termina en un salto a sí mismo; el resultado de main queda en ${ubicacionA0(base, prog.mapaRegs)}.`,
    "",
    "library ieee;",
    "use ieee.std_logic_1164.all;",
    "use ieee.numeric_std.all;",
    "",
    "entity memory is",
    "\tport(",
    "\t\tdin  : in  std_logic_vector(31 downto 0);",
    "\t\taddr : in  std_logic_vector(31 downto 0);",
    "\t\twe   : in  std_logic;",
    "\t\tclk  : in  std_logic;",
    "\t\tdout : out std_logic_vector(31 downto 0)",
    "\t);",
    "end memory;",
    "",
    "architecture rtl of memory is",
    "\ttype mem_array is array(0 to 1023) of std_logic_vector(31 downto 0);",
    "\t",
    "\tsignal mem   : mem_array := (",
    ...lineas,
    "\t others => (others=>'0')",
    "\t);",
    "\tsignal idx   : integer range 0 to 1023;",
    "\tsignal valid : std_logic;",
    "begin",
    "\tidx <= to_integer(unsigned(addr(11 downto 2)));",
    "\tvalid <= '1' when unsigned(addr) < 4096 else '0';",
    "\tprocess(clk)",
    "\tbegin",
    "\t\tif rising_edge(clk) then",
    "\t\t\tif valid = '1' then",
    "\t\t\t\tif we = '1' then",
    "\t\t\t\t\tmem(idx) <= din;",
    "\t\t\t\tend if;",
    "\t\t\t\tdout <= mem(idx);",
    "\t\t\tend if;",
    "\t\tend if;",
    "\tend process;",
    "end rtl;",
    "",
  ].join("\n");
  return { texto, palabras: total };
}

# C Compiler to RISC-V, ARM and MIPS for a Multicycle Processor (Simulation)

*[Versión en español: LEEME.md](LEEME.md)*

An educational compiler that translates C programs into assembly and machine code for **RISC-V**, **MIPS32** and **ARMv7**. It targets the single-cycle and multicycle processor built in the *Computer Architecture and Organization* course: it uses only that processor's 33 instructions and simulates the program in the browser. The result can be exported as the multicycle processor's `memory.vhd` to test it in ISim/ISE.

**Try it online:** https://tyrfing831.github.io/Compilador-C-a-RISC-V-ARM-y-MIPS-para-Procesador-Multiciclo-Simulacion/

Everything runs in the browser: no server, nothing to install. The interface is in Spanish.

---

## What it does

```text
C code ─► Lexer ─► Parser ─► Semantic analysis ─► Code generation ─► Lowering to the course processor
       ─► Translation to MIPS32 / ARMv7 ─► Assembler ─► Simulation (a0, memory and cycles)
```

- **Three ISAs:** RISC-V, MIPS32 and ARMv7. The same program is translated to all three and gives the same result.
- **Single-cycle and multicycle:** each run reports the cycles on both processors (multicycle: `lw` 5, `sw` 4, R/I-type 4, branches 3).
- **Only 33 instructions:** no `jal`, `jalr`, `lui`, `auipc`, `ecall` or `mul`. Calls, large constants and multiplication are built from what the processor has.
- **VHDL export:** downloads the `memory` entity (1024 words of 32 bits) with the program and its data preloaded, ready for the multicycle processor.
- **CPUlator:** a button copies a version of the assembly that runs on [CPUlator](https://cpulator.01xz.net/) (RISC-V, MIPS and ARM).
- **Visualization:** every instruction in color-coded bit fields, an instruction decoder, the format table and an infographic of the compiler phases.

## The processor's 33 instructions

| Type | Instructions |
| :--- | :--- |
| R | `add sub and or xor slt sltu sll srl sra` |
| I | `addi andi ori xori slti sltiu slli srli srai` |
| Loads | `lb lh lw lbu lhu` |
| Stores | `sb sh sw` |
| B branches | `beq bne blt bge bltu bgeu` |

How the missing pieces are handled:

- **Large constants:** `addi` + `slli 11` + `ori` (no `lui`).
- **Addresses:** absolute, with `addi rd, x0, label`; a longer form is used when they don't fit in 12 bits.
- **Unconditional jumps:** `beq x0, x0, label`.
- **Function calls:** `addi ra, x0, n` (call-site number) + `beq x0, x0, function`; the return compares `ra` with each call site. Recursion works because `ra` is saved on the stack.
- **Multiplication and division:** software routines.
- **No input or output:** the result is left in `a0` (the value returned by `main`) and in the global variables.
- **Start and end:** the program starts at address 0 (`sp = 4096`, calls `main`) and ends in a jump to itself.

## Included examples

| # | Program | `main` returns |
|---|---|---|
| 01 | Bubble sort | 25 |
| 02 | Fibonacci series | 89 |
| 03 | Simple additions and subtractions | 70 |
| 04 | Largest of three integers | 42 |
| 05 | Counter | 10 |
| 06 | Even or odd detector | 3 |

There are also two examples with errors (lexical and semantic) that show how errors are reported.

## Running a program on the multicycle processor (ISim / ISE)

1. Pick an example (or write your own program) and the ISA.
2. In the **Binario** tab, click **Exportar .vhd (multiciclo)**. A file named after the program is downloaded, for example `ej_02_fibonacci.vhd`.
3. Replace the memory file in your project with it. The entity is still called `memory`, so nothing else changes. Keep only one of these files in the project.
4. Simulate. The result ends up in `x10` (`a0`) and the program stops at `beq x0, x0, 0`.

Memory layout: instructions from address 0, data right after them, stack growing down from 4096. Each word has a comment with its address, the instruction and the branch target.

## Repository layout

```text
.
├── README.md / LEEME.md        # Documentation (English / Spanish)
├── LICENSE                     # Educational use license
├── index.html                  # GitHub Pages entry point: opens the compiler
└── Arquitectura_y_Organizacion_de_Computadoras/
    ├── web/                    # The web page (HTML + JavaScript, no dependencies)
    │   ├── compilador.html     # Compiler and simulator
    │   ├── pruebas.html        # Automated tests
    │   ├── diagnostico.html    # Per-module diagnostics
    │   └── js/                 # Lexer, parser, semantic analysis, generator, curso.js (lowering to
    │                           # 33 instructions), mips.js, arm.js, assembler, simulator and exporters
    ├── ejemplos/
    │   ├── curso/              # The 6 processor examples
    │   └── *.c, *.s            # General C examples
    ├── pruebas/                # Collection of 100 C programs and test-case generators
    ├── python/                 # Command-line version (C subset, no dependencies)
    └── docs/                   # Infographic (PDF) and diagnostic reports
```

## Running it locally

Run the commands in this section inside the `Arquitectura_y_Organizacion_de_Computadoras` folder. Serve the page locally (browsers don't load the scripts from `file://`):

```bash
python -m http.server 8765 --directory web
```

- Compiler: http://localhost:8765/compilador.html
- Tests: http://localhost:8765/pruebas.html (23 unit tests, 122 programs and the 6 examples in all 6 modes)
- Diagnostics: http://localhost:8765/diagnostico.html (50 tests, from the lexer to the simulator)

### Command-line version (Python 3.10+)

It implements an integer subset of C (no functions and no `* / %` in the processor modes).

```bash
python python/compilador.py ejemplos/curso/ej_01_burbuja.c --isa multiciclo --exportar todos
python python/compilador.py ejemplos/factorial.c --isa rv32im
python python/exportador_binario.py programa.s --isa multiciclo -f hex
```

Main options: `--isa {monociclo,multiciclo,rv32im,rv32i}`, `--exportar {hex,mem,bin,txt,coe,mif,logisim,todos}`, `--tokens`, `--ast`, `--tabla`, `--asm`, `--todo`, `--sin-comentarios`.

### Regenerating the page's examples

Each example states `Resultado esperado: main devuelve N` in its opening comment. After editing `ejemplos/curso/`:

```bash
python pruebas/generar_casos_curso.py
```

## Supported C

On the course processor: `char short int long`, `unsigned`, pointers, multidimensional arrays, function pointers, `struct union enum typedef`, `static const`, `if while do for switch break continue`, `?:`, `sizeof`, casts, the preprocessor (`#define` with parameters, `#if #ifdef`) and functions from `string.h`, `ctype.h` and `stdlib.h` such as `strlen strcpy strcmp memcpy toupper isdigit abs atoi rand`.

Not available on the course processor: `float`, `double` and `math.h` (no floating point), and `printf scanf getchar fopen malloc exit` (they need `ecall`).

## Known limits

- Without `jal`, calls are `beq` instructions with a ±4 KiB range: a program longer than about 1000 instructions can fail with "salto fuera de rango" (branch out of range).
- The multicycle memory has 4 KiB for code, data and stack.
- OneCompiler can't run this code: its assembler is x86 and expects an operating system. Use CPUlator, RARS, MARS or your own processor.

## Credits

- **Project:** [Tyrfing831](https://github.com/Tyrfing831), for the *Computer Architecture and Organization* course.
- **Web page design:** Claude (Anthropic), with Claude Code.
- The ISA is a subset of RISC-V RV32I. MIPS32 and ARMv7 follow Harris & Harris, *Digital Design and Computer Architecture*.

## License

[Educational use license](LICENSE): you may use, study, modify and share it for educational, non-profit purposes, keeping the attribution. Commercial use is not allowed.

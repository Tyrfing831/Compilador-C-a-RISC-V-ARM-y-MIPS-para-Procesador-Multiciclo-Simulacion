# Compilador de C a RISC-V, ARM y MIPS para Procesador Multiciclo (Simulación)

*[English version: README.md](README.md)*

Compilador educativo que traduce programas en C a ensamblador y código máquina de **RISC-V**, **MIPS32** y **ARMv7**. Está pensado para el procesador monociclo y multiciclo que se construye en la materia *Arquitectura y Organización de Computadoras*: usa solo las 33 instrucciones de ese procesador y simula el programa en el navegador. El resultado se puede exportar como la memoria `memory.vhd` del multiciclo para probarlo en ISim/ISE.

**Pruébalo en línea:** https://tyrfing831.github.io/Compilador-C-a-RISC-V-ARM-y-MIPS-para-Procesador-Multiciclo-Simulacion/

Todo corre en el navegador: no hay servidor ni instalación.

---

## Qué hace

```text
Código C ─► Léxico ─► Sintáctico ─► Semántico ─► Generación ─► Bajada al procesador del curso
        ─► Traducción a MIPS32 / ARMv7 ─► Ensamblado ─► Simulación (a0, memoria y ciclos)
```

- **Tres ISAs:** RISC-V, MIPS32 y ARMv7. El mismo programa se traduce a las tres y da el mismo resultado.
- **Monociclo y multiciclo:** la ejecución informa los ciclos de los dos procesadores (multiciclo: `lw` 5, `sw` 4, tipo R/I 4, saltos 3).
- **Solo 33 instrucciones:** sin `jal`, `jalr`, `lui`, `auipc`, `ecall` ni `mul`. Las llamadas, las constantes grandes y la multiplicación se arman con lo que sí existe.
- **Exportación a VHDL:** descarga la entidad `memory` (1024 palabras de 32 bits) con el programa y sus datos ya cargados, lista para el multiciclo.
- **CPUlator:** botón para copiar una versión del ensamblador que corre en [CPUlator](https://cpulator.01xz.net/) (RISC-V, MIPS y ARM).
- **Visualización:** cada instrucción en bits coloreados por campo, decodificador, tabla de formatos e infografía de las fases.

## Las 33 instrucciones del procesador

| Tipo | Instrucciones |
| :--- | :--- |
| R | `add sub and or xor slt sltu sll srl sra` |
| I | `addi andi ori xori slti sltiu slli srli srai` |
| Cargas | `lb lh lw lbu lhu` |
| Almacenamientos | `sb sh sw` |
| Saltos B | `beq bne blt bge bltu bgeu` |

Cómo se resuelve lo que falta:

- **Constantes grandes:** `addi` + `slli 11` + `ori` (no hay `lui`).
- **Direcciones:** absolutas con `addi rd, x0, etiqueta`; si no caben en 12 bits se usa la forma larga.
- **Saltos incondicionales:** `beq x0, x0, etiqueta`.
- **Llamadas a función:** `addi ra, x0, n` (número de sitio) + `beq x0, x0, función`; el regreso compara `ra` con cada sitio. La recursión funciona porque `ra` se guarda en la pila.
- **Multiplicación y división:** rutinas por software.
- **Sin entrada ni salida:** el resultado queda en `a0` (valor de `main`) y en las variables globales.
- **Inicio y fin:** el programa empieza en la dirección 0 (`sp = 4096`, llama a `main`) y termina en un salto a sí mismo.

## Ejemplos incluidos

| # | Programa | `main` devuelve |
|---|---|---|
| 01 | Ordenamiento burbuja | 25 |
| 02 | Serie de Fibonacci | 89 |
| 03 | Sumas y restas simples | 70 |
| 04 | Número mayor de tres enteros | 42 |
| 05 | Contador | 10 |
| 06 | Detector de número par o impar | 3 |

También hay dos ejemplos con errores (léxico y semántico) para ver cómo se reportan.

## Probar el programa en el procesador multiciclo (ISim / ISE)

1. Elige un ejemplo (o escribe tu programa) y la ISA.
2. En la pestaña **Binario**, pulsa **Exportar .vhd (multiciclo)**. Se descarga un archivo con el nombre del programa, por ejemplo `ej_02_fibonacci.vhd`.
3. En tu proyecto, reemplaza el archivo de la memoria por ese. La entidad sigue llamándose `memory`, así que no hay que cambiar nada más. Deja solo uno de estos archivos en el proyecto.
4. Simula. El resultado queda en `x10` (`a0`) y el programa termina en `beq x0, x0, 0`.

Formato de la memoria: instrucciones desde la dirección 0, datos a continuación, pila desde 4096 hacia abajo. Cada palabra lleva un comentario con su dirección, la instrucción y el destino de los saltos.

## Estructura del repositorio

```text
.
├── README.md / LEEME.md        # Documentación (inglés / español)
├── LICENSE                     # Licencia de uso educativo
├── index.html                  # Entrada de GitHub Pages: abre el compilador
└── Arquitectura_y_Organizacion_de_Computadoras/
    ├── web/                    # La página (HTML + JavaScript, sin dependencias)
    │   ├── compilador.html     # Compilador y simulador
    │   ├── pruebas.html        # Pruebas automáticas
    │   ├── diagnostico.html    # Diagnóstico por módulo
    │   └── js/                 # Léxico, sintáctico, semántico, generador, curso.js (bajada a 33
    │                           # instrucciones), mips.js, arm.js, ensamblador, simulador y exportadores
    ├── ejemplos/
    │   ├── curso/              # Los 6 ejemplos del procesador
    │   └── *.c, *.s            # Ejemplos generales de C
    ├── pruebas/                # Colección de 100 programas en C y generadores de casos
    ├── python/                 # Versión de línea de comandos (subconjunto de C, sin dependencias)
    └── docs/                   # Infografía en PDF y reportes de diagnóstico
```

## Uso local

Los comandos de esta sección se corren dentro de la carpeta `Arquitectura_y_Organizacion_de_Computadoras`. Abre la página con un servidor local (los navegadores no cargan los scripts desde `file://`):

```bash
python -m http.server 8765 --directory web
```

- Compilador: http://localhost:8765/compilador.html
- Pruebas: http://localhost:8765/pruebas.html (23 pruebas unitarias, 122 programas y los 6 ejemplos en los 6 modos)
- Diagnóstico: http://localhost:8765/diagnostico.html (50 pruebas, del léxico al simulador)

### Versión de línea de comandos (Python 3.10+)

Implementa un subconjunto entero de C (sin funciones ni `* / %` en los modos del procesador).

```bash
python python/compilador.py ejemplos/curso/ej_01_burbuja.c --isa multiciclo --exportar todos
python python/compilador.py ejemplos/factorial.c --isa rv32im
python python/exportador_binario.py programa.s --isa multiciclo -f hex
```

Opciones principales: `--isa {monociclo,multiciclo,rv32im,rv32i}`, `--exportar {hex,mem,bin,txt,coe,mif,logisim,todos}`, `--tokens`, `--ast`, `--tabla`, `--asm`, `--todo`, `--sin-comentarios`.

### Regenerar los ejemplos de la página

Cada ejemplo indica en su comentario inicial `Resultado esperado: main devuelve N`. Después de editar `ejemplos/curso/`:

```bash
python pruebas/generar_casos_curso.py
```

## Lenguaje C admitido

En el procesador del curso: `char short int long`, `unsigned`, punteros, arreglos de varias dimensiones, punteros a función, `struct union enum typedef`, `static const`, `if while do for switch break continue`, `?:`, `sizeof`, conversiones, preprocesador (`#define` con parámetros, `#if #ifdef`) y funciones de `string.h`, `ctype.h` y `stdlib.h` como `strlen strcpy strcmp memcpy toupper isdigit abs atoi rand`.

No disponible en el procesador del curso: `float`, `double` y `math.h` (no hay punto flotante), ni `printf scanf getchar fopen malloc exit` (necesitan `ecall`).

## Límites conocidos

- Sin `jal`, las llamadas son `beq` con alcance de ±4 KiB: un programa de más de unas 1000 instrucciones puede dar «salto fuera de rango».
- La memoria del multiciclo tiene 4 KiB para código, datos y pila.
- OneCompiler no sirve para este código: su ensamblador es x86 y espera un sistema operativo. Usa CPUlator, RARS, MARS o tu propio procesador.

## Créditos

- **Proyecto:** [Tyrfing831](https://github.com/Tyrfing831), para la materia *Arquitectura y Organización de Computadoras*.
- **Diseño de la página web:** Claude (Anthropic), con Claude Code.
- El ISA es un subconjunto de RISC-V RV32I. MIPS32 y ARMv7 siguen la presentación de Harris & Harris, *Digital Design and Computer Architecture*.

## Licencia

[Licencia de uso educativo](LICENSE): se puede usar, estudiar, modificar y compartir con fines educativos y sin fines de lucro, conservando la atribución. No se permite el uso comercial.

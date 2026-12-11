# Diagnóstico general del compilador C → RISC-V · MIPS · ARM

> **Nota (11 de diciembre de 2026):** este informe es del 7 de diciembre. Después, los 20 ejemplos `mc_*`/`ms_*` se reemplazaron por 6 (`ejemplos/curso/ej_01..ej_06`) y la exportación `.coe` de la web por `.vhd`. Las pruebas actuales están en `web/pruebas.html` y `web/diagnostico.html`.

7 de diciembre de 2026. Las pruebas se corrieron en el navegador integrado, con el servidor `web-isas` (puerto 8796, sin caché).

## Resultado

| Conjunto | Página | Resultado |
|---|---|---|
| **Diagnóstico por módulo (50 pruebas)** | `web/diagnostico.html` | **50 / 50 correctas** (entre 1.3 y 6.4 s, según el navegador) |
| Pruebas unitarias | `web/pruebas.html` | 21 / 21 |
| Colección de programas C (6 modos) | `web/pruebas.html` | 103 / 103 en cada modo |
| Errores esperados | `web/pruebas.html` | 19 / 19 detectados |
| Ejemplos del curso (6 modos) | `web/pruebas.html` | 20 / 20 |

## Pruebas por módulo

| Módulo | Archivo | Pruebas | Correctas | Qué se prueba |
|---|---|---|---|---|
| Léxico | `lexico.js` | 6 | 6 | Palabras reservadas y operadores de varios caracteres (`>=`, `<<=`, `--`); constantes hexadecimales, octales y de carácter; cadenas en UTF-8; comentarios y números de línea; `#define` con parámetros e `#ifdef`; errores léxicos con línea y columna. |
| Sintáctico | `sintactico.js` | 6 | 6 | Precedencia y asociatividad (revisadas en el árbol y ejecutadas); if/else, for, while, do-while, switch, break y continue; else colgante; struct, typedef, enum, arreglos 2D y punteros; errores sintácticos. |
| Semántico | `semantico.js` | 6 | 6 | Nombres no declarados; ámbitos (redeclarar es error, ocultar en un bloque interno no); número de argumentos; return con valor en una función void; conversiones inválidas; valor-l; break fuera de un bucle; long long; `error_semantico.c` informa todos sus errores en orden. |
| Generador | `generador.js` | 5 | 5 | Arranque (sp = 4096, sin lui) y marco de pila; multiplicación y división por software con signo; recursión (factorial y fibonacci); float rechazado como error de generación; printf rechazado sin ecall y aceptado en las pruebas. |
| Bajada al curso | `curso.js` | 5 | 5 | Solo aparecen las 33 instrucciones del curso; no hay jal, jalr, lui, auipc ni ecall; constantes de 32 bits sin lui; etiquetas lejanas (más de 2 KiB de datos); llamadas con varios sitios de regreso. |
| Ensamblador RISC-V | `ensamblador.js` | 4 | 4 | Palabras exactas de los formatos R, I, S y B; errores de instrucción desconocida, etiqueta indefinida e inmediato fuera de rango; directivas y alineación. |
| MIPS32 | `mips.js` | 4 | 4 | Opcode y funct de las 30 equivalentes; mapa de registros sin repeticiones y sin `$at`; rechazo de j, jal, jr y lui; desplazamiento de saltos hacia adelante y hacia atrás. |
| ARMv7 | `arm.js` | 4 | 4 | Campo de condición (eq, ne, hs, lo, ge, lt, al); inmediatos rotados que se pueden y no se pueden codificar; asignación de r0-r9 y banco de registros; sin bl ni bx, y el simulador rechaza escribir en pc. |
| Simulador | `simulador.js` | 4 | 4 | Límite de pasos ante un bucle infinito; acceso desalineado o fuera de la memoria, en las 3 ISAs; ciclos (monociclo = instrucciones, multiciclo = 5·L + 4·(S+R+I) + 3·B); misma salida por ecall, syscall y svc. |
| **Conversión** | `curso.js` → `mips.js` / `arm.js` | 6 | 6 | Ver la sección siguiente. |
| **Total** | | **50** | **50** | |

## Conversión RISC-V → MIPS32 → ARMv7

Cada instrucción del curso se ensambla en RISC-V, se traduce a MIPS y ARM, y se ejecuta en los 6 modos. El resultado de cada ejecución se compara con un modelo de referencia escrito en JavaScript. Las pruebas no comparan las ISAs entre sí: cada resultado tiene que coincidir con el valor que debe dar. Los valores de borde incluyen 0, ±1, 31, 32, 33, 2047, −2048, 0x7FFFFFFF, 0x80000000 y 0x12345678.

| Prueba | Instrucciones | Resultados comparados |
|---|---|---|
| Tipo R × 196 pares de valores | add sub and or xor slt sltu sll srl sra | 11 760 |
| Tipo I con inmediatos de borde | addi andi ori xori slti sltiu slli srli srai | 5 292 |
| Cargas y almacenamientos | lb lh lw lbu lhu sb sh sw (extensión de signo y orden de bytes) | 90 |
| Saltos condicionales, tomados y no tomados | beq bne blt bge bltu bgeu (con y sin signo) | 288 |
| 10 programas C nuevos | burbuja, MCD, criba de primos, cadenas, Collatz, inversión de bits, producto de matrices, búsqueda binaria, potencia modular, structs | 60 ejecuciones (a0 y memoria iguales a RV32IM) |
| 20 ejemplos del curso | todos | 120 ejecuciones |

**17 430 resultados por instrucción y 180 programas completos: ninguna diferencia entre RISC-V, MIPS32 y ARMv7.**

## Lo que se corrigió

1. **Fase equivocada en los errores del generador** (`web/js/generador.js`, línea 35). Los errores que lanza el generador, por ejemplo "float y double necesitan las extensiones F y D", marcaban la fase **Generación** como fallida, pero el mensaje decía **"[Error semántico]"**. En el compilador se veía Semántico en verde y un mensaje de error semántico al mismo tiempo. Ahora el mensaje dice **"[Error de generación]"**. La prueba 22 lo verifica. Las pruebas de `pruebas.html` siguen pasando, porque buscan el texto del error y no la etiqueta.
2. **Siete valores esperados mal escritos en las pruebas nuevas**, todos errores míos y no del compilador:
   - tokens comparados como número cuando el analizador léxico los entrega como texto;
   - una expresión regular que no reconocía `srai` como desplazamiento;
   - un byte mal calculado en la prueba de `sb`;
   - tres cuentas hechas a mano: inversión de bits (3849), potencia modular (801 + 33 = 834) y suma de structs (−131).

   Comprobé cada valor por separado antes de corregirlo.

## Archivos

- **Nuevos:** `web/diagnostico.html` (página del diagnóstico) y `web/js/diagnostico_modulos.js` (las 50 pruebas).
- **Cambiados:** `web/js/generador.js` (fase de los errores) y `web/pruebas.html` (enlace al diagnóstico).

## Cómo correrlo

Abrir `web/diagnostico.html` desde un servidor web, por ejemplo la configuración `web-isas`. Las pruebas se ejecutan solas al cargar la página. Desde `file://` todo funciona, excepto que los dos ejemplos de error no se pueden leer de `compilador.html`: en ese caso, la prueba 6 usa un ejemplo léxico propio y la 18 falla. Si la página ya se había abierto antes, recargar con Ctrl+F5.

# Diagnóstico: compilador web (RISC-V → RISC-V · MIPS · ARM)

> **Nota (11 de diciembre de 2026):** este informe es del 7 de diciembre. Después, los 20 ejemplos `mc_*`/`ms_*` se reemplazaron por 6 (`ejemplos/curso/ej_01..ej_06`) y la exportación `.coe` de la web por `.vhd`. Las pruebas actuales están en `web/pruebas.html` y `web/diagnostico.html`.

## 1. Antes (7 de diciembre de 2026, código original, respaldado en `respaldo_web_2026-12-07/`)

Las pruebas se corrieron en `web/pruebas.html` con el navegador integrado.

### Colección general (`casos_prueba.js`, 139 casos) en los RV32 completos

| ISA | Correctas | N/A (float, double) | Fallas |
|---|---|---|---|
| RV32IMFD | 137 | 0 | 1 |
| RV32IM | 104 | 16 | 1 |
| RV32I | 103 | 16 | 1 |

La única falla es **`022_factorial_recursivo`**, y ya existía antes de este trabajo: usa `long long`, que el compilador no soporta (*"long long (enteros de 64 bits) no está soportado"*).

### Colección en los modos del procesador del curso (120 casos sin error esperado)

| Modo | Correctas | N/A | Fallas |
|---|---|---|---|
| Monociclo | 103 | 17 | 0 |
| Multiciclo | 103 | 17 | 0 |
| Segmentado | 103 | 17 | 0 |
| Segmentado (NOPs) | 103 | 17 | 0 |

### 20 ejemplos del curso: todos correctos. Ciclos:

| Ejemplo | Monociclo | Multiciclo | Segmentado | Segm. NOPs |
|---|---|---|---|---|
| mc_01 | 33 | 138 | 40 | 52 |
| mc_02 | 40 | 169 | 47 | 58 |
| mc_03 | 36 | 151 | 43 | 53 |
| mc_04 | 68 | 287 | 76 | 100 |
| mc_05 | 58 | 244 | 86 | 115 |
| mc_06 | 623 | 2552 | 873 | 1311 |
| mc_07 | 397 | 1683 | 506 | 717 |
| mc_08 | 1266 | 5219 | 1630 | 2472 |
| mc_09 | 1252 | 4690 | 1687 | 2337 |
| mc_10 | 24706 | 99462 | 28561 | 39267 |
| ms_01 | 756 | 3183 | 908 | 1511 |
| ms_02 | 361 | 1528 | 442 | 728 |
| ms_03 | 668 | 2807 | 768 | 1191 |
| ms_04 | 512 | 2151 | 600 | 979 |
| ms_05 | 592 | 2502 | 681 | 1098 |
| ms_06 | 819 | 3518 | 870 | 1308 |
| ms_07 | 1361 | 5780 | 1482 | 2326 |
| ms_08 | 408 | 1722 | 438 | 646 |
| ms_09 | 516 | 2167 | 612 | 1007 |
| ms_10 | 1088 | 4567 | 1176 | 1935 |

## 2. Después (mismo día, con RISC-V, MIPS32 y ARMv7)

Resultado de `web/pruebas.html`: **21 pruebas unitarias + 122 programas + 20 ejemplos del curso, en 6 modos: todo correcto.**

| Conjunto | RISC-V mono | RISC-V multi | MIPS mono | MIPS multi | ARM mono | ARM multi |
|---|---|---|---|---|---|---|
| Colección (103 programas que imprimen) | 103/103 | 103/103 | 103/103 | 103/103 | 103/103 | 103/103 |
| 20 ejemplos del curso (a0 y memoria igual a RV32IM) | 20/20 | 20/20 | 20/20 | 20/20 | 20/20 | 20/20 |

- **Errores esperados:** los 19 casos se detectan (se revisan una sola vez, en RISC-V monociclo, porque el error aparece antes de generar código).
- **Pruebas unitarias (21/21):** revisan que la salida y los ciclos de RISC-V no cambiaron (20 ejemplos × 2 modos, misma huella de código máquina que antes); codificación MIPS y ARM contra palabras conocidas (`addu $t0,$t1,$t2` = `0x012A4021`, `add r0,r1,r2` = `0xE0810002`, `b .` = `0xEAFFFFFE`, …); traducción de `blt`, `slt`, `xori -1` y `andi` negativo; banco de registros de ARM; desplazamientos por registro ≥ 32; ciclos del multiciclo; fin del programa en las tres ISAs.
- **Revisión de saltos J:** en 738 compilaciones (los 20 ejemplos y la colección, en los 6 modos), ninguna línea del ensamblador es `j`, `jal`, `jalr` ni `jr`, y ninguna palabra MIPS es de tipo J. En RISC-V y MIPS, el salto incondicional es `beq zero, zero` (en MIPS, `beq $zero, $zero`). En ARM es `b`, que es la misma instrucción B con la condición "siempre". ARM tampoco usa `bl` ni `bx`, y el simulador rechaza cualquier escritura en `pc`; las llamadas y los regresos se hacen con `b` y `b<cond>`, igual que en RISC-V.

### Ciclos de los 20 ejemplos (CPI entre paréntesis en multiciclo)

| Ejemplo | RISC-V mono | RISC-V multi | MIPS mono | MIPS multi | ARM mono | ARM multi |
|---|---|---|---|---|---|---|
| mc_01 | 33 | 138 (4.18) | 33 | 138 (4.18) | 67 | 274 (4.09) |
| mc_02 | 40 | 169 (4.22) | 40 | 169 (4.22) | 76 | 313 (4.12) |
| mc_03 | 36 | 151 (4.19) | 36 | 151 (4.19) | 68 | 279 (4.10) |
| mc_04 | 68 | 287 (4.22) | 68 | 287 (4.22) | 117 | 483 (4.13) |
| mc_05 | 58 | 244 (4.21) | 63 | 264 (4.19) | 123 | 504 (4.10) |
| mc_06 | 623 | 2552 (4.10) | 672 | 2748 (4.09) | 836 | 3404 (4.07) |
| mc_07 | 397 | 1683 (4.24) | 428 | 1807 (4.22) | 552 | 2303 (4.17) |
| mc_08 | 1266 | 5219 (4.12) | 1312 | 5403 (4.12) | 1609 | 6591 (4.10) |
| mc_09 | 1252 | 4690 (3.75) | 1330 | 5002 (3.76) | 1893 | 7377 (3.90) |
| mc_10 | 24706 | 99462 (4.03) | 25717 | 103506 (4.02) | 27663 | 111546 (4.03) |
| ms_01 | 756 | 3183 (4.21) | 778 | 3271 (4.20) | 912 | 3807 (4.17) |
| ms_02 | 361 | 1528 (4.23) | 368 | 1556 (4.23) | 402 | 1692 (4.21) |
| ms_03 | 668 | 2807 (4.20) | 686 | 2879 (4.20) | 788 | 3287 (4.17) |
| ms_04 | 512 | 2151 (4.20) | 526 | 2207 (4.20) | 604 | 2519 (4.17) |
| ms_05 | 592 | 2502 (4.23) | 609 | 2570 (4.22) | 735 | 3074 (4.18) |
| ms_06 | 819 | 3518 (4.30) | 827 | 3550 (4.29) | 947 | 4030 (4.26) |
| ms_07 | 1361 | 5780 (4.25) | 1370 | 5816 (4.25) | 1502 | 6344 (4.22) |
| ms_08 | 408 | 1722 (4.22) | 413 | 1742 (4.22) | 462 | 1938 (4.19) |
| ms_09 | 516 | 2167 (4.20) | 530 | 2223 (4.19) | 608 | 2535 (4.17) |
| ms_10 | 1088 | 4567 (4.20) | 1102 | 4623 (4.20) | 1300 | 5415 (4.17) |

Los ciclos de RISC-V son idénticos a los de la sección 1.

## 3. Casos quitados de `casos_prueba.js` (139 → 122)

Se quitaron porque los 6 modos no tienen punto flotante ni enteros de 64 bits. Ya eran N/A en el procesador del curso antes del cambio.

| Caso | Motivo |
|---|---|
| p003 calculadora_basica_4_operaciones | float/double |
| p004 conversion_de_celsius_a_fahrenheit | float/double |
| p005 area_y_perimetro_de_un_circulo | float/double |
| p022 factorial_recursivo | long long (ya fallaba antes en RV32) |
| p025 potencia_recursiva | float/double |
| p031 promedio_de_un_arreglo | float/double |
| p057 apuntador_generico_void | float/double |
| p066 arreglo_dinamico_de_estructuras | float/double |
| p076 uso_de_typedef_con_estructuras | float/double |
| p077 union_memoria_compartida | float/double |
| p080 suma_de_numeros_complejos_con_struct | float/double |
| p086 escribir_estructura_en_archivo_binario | float/double |
| p087 leer_estructura_desde_archivo_binario | float/double |
| p096 medir_tiempo_de_ejecucion_clock | float/double |
| p097 funciones_matematicas_math_h | float/double |
| x_flotantes | float/double |
| x_scanf_variado | float/double |

Ningún caso se quitó por un error de traducción a MIPS o ARM: todos los demás pasan en los 6 modos. El caso de error `err_float_sin_extension` se queda: ya no está atado a RV32IM y da el error esperado en el procesador del curso.

**Ejemplos de error en el menú del compilador:** se quedan `error_lexico.c` (carácter `@`) y `error_semantico.c` (12 errores semánticos). Se quitó `error_sintactico.c`, junto con los programas "Completos" (factorial, ordenamiento, completo, switch, menu_contador, entrada y avanzado), que usan `printf` y no pueden correr sin llamadas al sistema.

## 4. Tamaño del código (instrucciones de máquina, monociclo)

| Ejemplo | RISC-V | MIPS32 | ARMv7 |
|---|---|---|---|
| mc_01 | 34 | 34 | 68 |
| mc_02 | 41 | 41 | 77 |
| mc_03 | 37 | 37 | 69 |
| mc_04 | 69 | 69 | 118 |
| mc_05 | 63 | 68 | 132 |
| mc_06 | 92 | 96 | 130 |
| mc_07 | 69 | 72 | 104 |
| mc_08 | 153 | 157 | 199 |
| mc_09 | 139 | 142 | 187 |
| mc_10 | 302 | 306 | 334 |
| ms_01 | 157 | 159 | 182 |
| ms_02 | 119 | 120 | 134 |
| ms_03 | 103 | 105 | 123 |
| ms_04 | 128 | 130 | 149 |
| ms_05 | 80 | 81 | 102 |
| ms_06 | 181 | 182 | 218 |
| ms_07 | 190 | 191 | 211 |
| ms_08 | 151 | 152 | 177 |
| ms_09 | 129 | 131 | 150 |
| ms_10 | 272 | 274 | 323 |

- **MIPS** sale casi igual que RISC-V. Solo crece en `blt`/`bge`/`bltu`/`bgeu` (que se vuelven `slt` + `bne`/`beq`) y en las lógicas con inmediato negativo.
- **ARM** crece más por cuatro razones:
  1. Cada dirección de una global se arma con 2 instrucciones (`mov` + `orr`), porque ARM no tiene inmediatos de 12 bits.
  2. Cada `slt` se vuelve 3 instrucciones (`cmp` + `movlt` + `movge`).
  3. Cada salto condicional se vuelve `cmp` + `b<cond>`.
  4. Los registros RISC-V que no caben en r0-r9 se leen y se guardan en el banco de memoria.

## 5. Problemas conocidos y decisiones

- Los comentarios explicativos del ensamblador siguen mencionando "no hay jal" o "sin lui" (por ejemplo, `# ra = sitio de regreso 1 (no hay jal)`). Son texto didáctico, no instrucciones.
- `casos_prueba.js` dice que lo genera `pruebas/generar_casos_js.py`. Los archivos Python están congelados, así que la depuración se hizo a mano. Volver a generar el archivo repondría los 17 casos.
- Las ISAs RV32IMFD/IM/I y el segmentado salieron del menú, pero siguen en el código: RV32IM es la referencia de memoria de las pruebas.
- `compilador.html` y `pruebas.html` cargan los JS sin `?v=`. La primera vez que se abran en otro servidor o desde el disco, hay que recargar con Ctrl+F5 para no mezclar JS viejo con HTML nuevo.
- El servidor de desarrollo `web-isas` (`.claude/launch.json`, puerto 8796) sirve sin caché, para que el navegador no use JS viejo. El servidor `web` del puerto 8765 estaba ocupado por otro proceso.

### Archivos

- **Nuevos:** `js/isa_comun.js` (ensamblador común), `js/mips.js`, `js/arm.js` y `js/pruebas_unitarias.js`.
- **Cambiados:** `compilador.html`, `pruebas.html`, `js/casos_prueba.js`, `js/compilacion.js`, `js/comun.js`, `js/curso.js`, `js/ensamblador.js`, `js/generador.js`, `js/interfaz.js`, `js/pruebas.js` y `js/simulador.js`.
- **Respaldo del estado anterior:** `respaldo_web_2026-12-07/`.

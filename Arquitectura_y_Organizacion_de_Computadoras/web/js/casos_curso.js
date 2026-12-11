"use strict";
/* Ejemplos del procesador del curso (monociclo y multiciclo).
   Archivo generado por pruebas/generar_casos_curso.py: no editar a mano. */
const CASOS_CURSO = [
 {
  "id": "ej_01",
  "grupo": "curso",
  "archivo": "ejemplos/curso/ej_01_burbuja.c",
  "titulo": "Ordenamiento burbuja",
  "codigo_salida": 25,
  "codigo": "/* Ejemplo 01: Ordenamiento burbuja\n * Ordena 8 enteros de menor a mayor intercambiando vecinos (lw, sw, blt, bge).\n * Si en una pasada no hubo cambios, el arreglo ya está ordenado y termina antes.\n * Al final: datos = {-17, -4, 0, 3, 8, 15, 29, 42}\n * Resultado esperado: main devuelve 25\n */\nint datos[8] = {29, -4, 15, 8, 0, 42, -17, 3};\nint pasadas;\n\nint main() {\n    int i, n, cambio;\n    pasadas = 0;\n    for (n = 7; n > 0; n--) {\n        cambio = 0;\n        for (i = 0; i < n; i++) {\n            if (datos[i] > datos[i + 1]) {          /* vecinos en desorden */\n                int t = datos[i];\n                datos[i] = datos[i + 1];\n                datos[i + 1] = t;\n                cambio = 1;\n            }\n        }\n        pasadas++;\n        if (cambio == 0) break;\n    }\n    return datos[0] + datos[7];                     /* -17 + 42 = 25 */\n}\n"
 },
 {
  "id": "ej_02",
  "grupo": "curso",
  "archivo": "ejemplos/curso/ej_02_fibonacci.c",
  "titulo": "Serie de Fibonacci",
  "codigo_salida": 89,
  "codigo": "/* Ejemplo 02: Serie de Fibonacci\n * F(0) = 0, F(1) = 1 y F(n+1) = F(n) + F(n-1). Guarda los primeros 12 términos.\n * Al final: fib = {0, 1, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89}\n * Resultado esperado: main devuelve 89\n */\nint fib[12];\n\nint main() {\n    int anterior = 0, actual = 1, i;\n    fib[0] = anterior;\n    fib[1] = actual;\n    for (i = 2; i < 12; i++) {\n        int siguiente = anterior + actual;          /* F(n+1) */\n        anterior = actual;\n        actual = siguiente;\n        fib[i] = actual;\n    }\n    return actual;                                  /* F(11) = 89 */\n}\n"
 },
 {
  "id": "ej_03",
  "grupo": "curso",
  "archivo": "ejemplos/curso/ej_03_suma_resta.c",
  "titulo": "Sumas y restas simples",
  "codigo_salida": 70,
  "codigo": "/* Ejemplo 03: Sumas y restas simples\n * add y sub entre registros, y addi con inmediato positivo y negativo.\n * Al final: suma = 47, resta = 23, negativo = -23, mas_cien = 147, menos_diez = 37\n * Resultado esperado: main devuelve 70\n */\nint a = 35, b = 12;\nint suma, resta, negativo, mas_cien, menos_diez;\n\nint main() {\n    suma = a + b;              /* add : 47  */\n    resta = a - b;             /* sub : 23  */\n    negativo = b - a;          /* sub : -23 */\n    mas_cien = suma + 100;     /* addi: 147 */\n    menos_diez = suma - 10;    /* addi con inmediato negativo: 37 */\n    return suma + resta;       /* 47 + 23 = 70 */\n}\n"
 },
 {
  "id": "ej_04",
  "grupo": "curso",
  "archivo": "ejemplos/curso/ej_04_numero_mayor.c",
  "titulo": "Número mayor de tres enteros",
  "codigo_salida": 42,
  "codigo": "/* Ejemplo 04: Número mayor de tres enteros\n * Carga tres números (lw) y los compara con if / else (blt, bge).\n * Funciona también con negativos porque la comparación es con signo.\n * Al final: mayor = 42, menor = -5\n * Resultado esperado: main devuelve 42\n */\nint a = 17, b = -5, c = 42;\nint mayor, menor;\n\nint main() {\n    mayor = a;\n    if (b > mayor) mayor = b;\n    if (c > mayor) mayor = c;\n\n    menor = a;\n    if (b < menor) menor = b;\n    if (c < menor) menor = c;\n    return mayor;              /* 42 */\n}\n"
 },
 {
  "id": "ej_05",
  "grupo": "curso",
  "archivo": "ejemplos/curso/ej_05_contador.c",
  "titulo": "Contador",
  "codigo_salida": 10,
  "codigo": "/* Ejemplo 05: Contador\n * Un contador que sube de 0 a 10 y otro que baja de 10 a 0 (addi, bge, blt).\n * Cada vuelta escribe el valor en memoria (sw) para verlo cambiar en la simulación.\n * Al final: cuenta = 10, regresiva = 0, vueltas = 20\n * Resultado esperado: main devuelve 10\n */\nint cuenta, regresiva, vueltas;\n\nint main() {\n    vueltas = 0;\n    for (cuenta = 0; cuenta < 10; cuenta++)    /* sube: 0, 1, ..., 10 */\n        vueltas++;\n    for (regresiva = 10; regresiva > 0; regresiva--)   /* baja: 10, 9, ..., 0 */\n        vueltas++;\n    return cuenta;                             /* 10 */\n}\n"
 },
 {
  "id": "ej_06",
  "grupo": "curso",
  "archivo": "ejemplos/curso/ej_06_par_impar.c",
  "titulo": "Detector de número par o impar",
  "codigo_salida": 3,
  "codigo": "/* Ejemplo 06: Detector de número par o impar\n * Un número es impar si su bit 0 vale 1: (n & 1) con andi. Sirve también para negativos.\n * paridad[i] = 0 si numeros[i] es par y 1 si es impar.\n * Al final: paridad = {0, 1, 0, 1, 0, 1}, pares = 3, impares = 3, es_impar = 1 (37)\n * Resultado esperado: main devuelve 3\n */\nint numeros[6] = {4, 7, 10, 13, 0, -3};\nint paridad[6];\nint numero = 37;\nint es_impar, pares, impares;\n\nint main() {\n    int i;\n    es_impar = numero & 1;                 /* 37 = ...100101: impar */\n    pares = 0; impares = 0;\n    for (i = 0; i < 6; i++) {\n        paridad[i] = numeros[i] & 1;\n        if (paridad[i] == 0) pares++;\n        else impares++;\n    }\n    return pares;                          /* 4, 10 y 0 son pares: 3 */\n}\n"
 }
];

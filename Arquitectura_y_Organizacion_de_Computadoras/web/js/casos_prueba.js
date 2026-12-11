"use strict";
/* Generado por pruebas/generar_casos_js.py y depurado a mano el 2026-12-07: se quitaron los 17 casos
   que usan float, double o long long, porque los 6 modos (RISC-V, MIPS32 y ARMv7 del curso) no los
   tienen. La lista está en docs/diagnostico.md. Volver a generar desde Python los repondría. */
const CASOS_PRUEBA = [
 {
  "id": "p001",
  "grupo": "100 programas",
  "nombre": "001_hola_mundo",
  "codigo": "/* 1. Hola Mundo */\n#include <stdio.h>\nint main() {\n    printf(\"Hola, Mundo en C!\\n\");\n    return 0;\n}\n",
  "salida": "Hola, Mundo en C!\n"
 },
 {
  "id": "p002",
  "grupo": "100 programas",
  "nombre": "002_suma_de_dos_enteros",
  "codigo": "/* 2. Suma de dos enteros */\n#include <stdio.h>\nint main() {\n    int a, b;\n    printf(\"Ingresa dos enteros: \");\n    scanf(\"%d %d\", &a, &b);\n    printf(\"Suma: %d\\n\", a + b);\n    return 0;\n}\n",
  "entrada": "3 4\n",
  "salida": "Ingresa dos enteros: 3 4\nSuma: 7\n"
 },
 {
  "id": "p006",
  "grupo": "100 programas",
  "nombre": "006_tamano_de_tipos_de_datos_sizeof",
  "codigo": "/* 6. Tamaño de tipos de datos (`sizeof`) */\n#include <stdio.h>\nint main() {\n    printf(\"char: %zu bytes\\nint: %zu bytes\\nfloat: %zu bytes\\ndouble: %zu bytes\\n\",\n           sizeof(char), sizeof(int), sizeof(float), sizeof(double));\n    return 0;\n}\n",
  "salida": "char: 1 bytes\nint: 4 bytes\nfloat: 4 bytes\ndouble: 8 bytes\n"
 },
 {
  "id": "p007",
  "grupo": "100 programas",
  "nombre": "007_intercambio_de_variables_sin_variable_au",
  "codigo": "/* 7. Intercambio de variables sin variable auxiliar (XOR) */\n#include <stdio.h>\nint main() {\n    int a = 5, b = 9;\n    a ^= b; b ^= a; a ^= b;\n    printf(\"a = %d, b = %d\\n\", a, b);\n    return 0;\n}\n",
  "salida": "a = 9, b = 5\n"
 },
 {
  "id": "p008",
  "grupo": "100 programas",
  "nombre": "008_operadores_bit_a_bit",
  "codigo": "/* 8. Operadores bit a bit */\n#include <stdio.h>\nint main() {\n    unsigned int a = 6, b = 3; // 110 y 011\n    printf(\"AND: %u, OR: %u, XOR: %u, <<1: %u, >>1: %u\\n\", a&b, a|b, a^b, a<<1, a>>1);\n    return 0;\n}\n",
  "salida": "AND: 2, OR: 7, XOR: 5, <<1: 12, >>1: 3\n"
 },
 {
  "id": "p009",
  "grupo": "100 programas",
  "nombre": "009_operador_ternario_maximo_de_dos_numeros",
  "codigo": "/* 9. Operador ternario (máximo de dos números) */\n#include <stdio.h>\nint main() {\n    int a = 15, b = 22;\n    int max = (a > b) ? a : b;\n    printf(\"El mayor es: %d\\n\", max);\n    return 0;\n}\n",
  "salida": "El mayor es: 22\n"
 },
 {
  "id": "p010",
  "grupo": "100 programas",
  "nombre": "010_conversion_de_segundos_a_horas_minutos_y",
  "codigo": "/* 10. Conversión de segundos a horas, minutos y segundos */\n#include <stdio.h>\nint main() {\n    int seg = 3665;\n    int h = seg / 3600, m = (seg % 3600) / 60, s = seg % 60;\n    printf(\"%02d:%02d:%02d\\n\", h, m, s);\n    return 0;\n}\n",
  "salida": "01:01:05\n"
 },
 {
  "id": "p011",
  "grupo": "100 programas",
  "nombre": "011_numero_par_o_impar",
  "codigo": "/* 11. Número par o impar */\n#include <stdio.h>\nint main() {\n    int n = 7;\n    if (n % 2 == 0) printf(\"%d es par\\n\", n);\n    else printf(\"%d es impar\\n\", n);\n    return 0;\n}\n",
  "salida": "7 es impar\n"
 },
 {
  "id": "p012",
  "grupo": "100 programas",
  "nombre": "012_verificador_de_ano_bisiesto",
  "codigo": "/* 12. Verificador de año bisiesto */\n#include <stdio.h>\nint main() {\n    int anio = 2024;\n    if ((anio % 4 == 0 && anio % 100 != 0) || (anio % 400 == 0))\n        printf(\"%d es bisiesto\\n\", anio);\n    else\n        printf(\"%d no es bisiesto\\n\", anio);\n    return 0;\n}\n",
  "salida": "2024 es bisiesto\n"
 },
 {
  "id": "p013",
  "grupo": "100 programas",
  "nombre": "013_mayor_de_tres_numeros",
  "codigo": "/* 13. Mayor de tres números */\n#include <stdio.h>\nint main() {\n    int a = 12, b = 45, c = 23, mayor = a;\n    if (b > mayor) mayor = b;\n    if (c > mayor) mayor = c;\n    printf(\"Mayor: %d\\n\", mayor);\n    return 0;\n}\n",
  "salida": "Mayor: 45\n"
 },
 {
  "id": "p014",
  "grupo": "100 programas",
  "nombre": "014_menu_con_switch_dias_de_la_semana",
  "codigo": "/* 14. Menú con `switch` (días de la semana) */\n#include <stdio.h>\nint main() {\n    int dia = 3;\n    switch (dia) {\n        case 1: printf(\"Lunes\\n\"); break;\n        case 2: printf(\"Martes\\n\"); break;\n        case 3: printf(\"Miercoles\\n\"); break;\n        default: printf(\"Otro dia\\n\");\n    }\n    return 0;\n}\n",
  "salida": "Miercoles\n"
 },
 {
  "id": "p015",
  "grupo": "100 programas",
  "nombre": "015_tabla_de_multiplicar_for",
  "codigo": "/* 15. Tabla de multiplicar (`for`) */\n#include <stdio.h>\nint main() {\n    int n = 7;\n    for (int i = 1; i <= 10; i++)\n        printf(\"%d x %d = %d\\n\", n, i, n * i);\n    return 0;\n}\n",
  "salida": "7 x 1 = 7\n7 x 2 = 14\n7 x 3 = 21\n7 x 4 = 28\n7 x 5 = 35\n7 x 6 = 42\n7 x 7 = 49\n7 x 8 = 56\n7 x 9 = 63\n7 x 10 = 70\n"
 },
 {
  "id": "p016",
  "grupo": "100 programas",
  "nombre": "016_suma_de_los_primeros_n_numeros_while",
  "codigo": "/* 16. Suma de los primeros N números (`while`) */\n#include <stdio.h>\nint main() {\n    int n = 10, i = 1, suma = 0;\n    while (i <= n) {\n        suma += i;\n        i++;\n    }\n    printf(\"Suma: %d\\n\", suma);\n    return 0;\n}\n",
  "salida": "Suma: 55\n"
 },
 {
  "id": "p017",
  "grupo": "100 programas",
  "nombre": "017_validacion_de_pin_do_while",
  "codigo": "/* 17. Validación de PIN (`do-while`) */\n#include <stdio.h>\nint main() {\n    int pin;\n    do {\n        printf(\"Ingresa el PIN (1234): \");\n        scanf(\"%d\", &pin);\n    } while (pin != 1234);\n    printf(\"Acceso concedido.\\n\");\n    return 0;\n}\n",
  "entrada": "1111\n1234\n",
  "salida": "Ingresa el PIN (1234): 1111\nIngresa el PIN (1234): 1234\nAcceso concedido.\n"
 },
 {
  "id": "p018",
  "grupo": "100 programas",
  "nombre": "018_serie_de_fibonacci_iterativa",
  "codigo": "/* 18. Serie de Fibonacci (iterativa) */\n#include <stdio.h>\nint main() {\n    int a = 0, b = 1, sig;\n    for (int i = 0; i < 10; i++) {\n        printf(\"%d \", a);\n        sig = a + b; a = b; b = sig;\n    }\n    printf(\"\\n\");\n    return 0;\n}\n",
  "salida": "0 1 1 2 3 5 8 13 21 34 \n"
 },
 {
  "id": "p019",
  "grupo": "100 programas",
  "nombre": "019_verificador_de_numero_primo",
  "codigo": "/* 19. Verificador de número primo */\n#include <stdio.h>\nint main() {\n    int n = 29, esPrimo = 1;\n    if (n <= 1) esPrimo = 0;\n    for (int i = 2; i * i <= n; i++)\n        if (n % i == 0) { esPrimo = 0; break; }\n    printf(\"%d %s primo\\n\", n, esPrimo ? \"es\" : \"no es\");\n    return 0;\n}\n",
  "salida": "29 es primo\n"
 },
 {
  "id": "p020",
  "grupo": "100 programas",
  "nombre": "020_piramide_de_asteriscos_bucles_anidados",
  "codigo": "/* 20. Pirámide de asteriscos (bucles anidados) */\n#include <stdio.h>\nint main() {\n    int filas = 5;\n    for (int i = 1; i <= filas; i++) {\n        for (int j = 1; j <= filas - i; j++) printf(\" \");\n        for (int k = 1; k <= 2 * i - 1; k++) printf(\"*\");\n        printf(\"\\n\");\n    }\n    return 0;\n}\n",
  "salida": "    *\n   ***\n  *****\n *******\n*********\n"
 },
 {
  "id": "p021",
  "grupo": "100 programas",
  "nombre": "021_funcion_simple_cuadrado_de_un_numero",
  "codigo": "/* 21. Función simple (cuadrado de un número) */\n#include <stdio.h>\nint cuadrado(int x) { return x * x; }\nint main() {\n    printf(\"Cuadrado de 6: %d\\n\", cuadrado(6));\n    return 0;\n}\n",
  "salida": "Cuadrado de 6: 36\n"
 },
 {
  "id": "p023",
  "grupo": "100 programas",
  "nombre": "023_fibonacci_recursivo",
  "codigo": "/* 23. Fibonacci recursivo */\n#include <stdio.h>\nint fib(int n) {\n    return (n <= 1) ? n : fib(n - 1) + fib(n - 2);\n}\nint main() {\n    printf(\"Fib(8) = %d\\n\", fib(8));\n    return 0;\n}\n",
  "salida": "Fib(8) = 21\n"
 },
 {
  "id": "p024",
  "grupo": "100 programas",
  "nombre": "024_maximo_comun_divisor_algoritmo_de_euclid",
  "codigo": "/* 24. Máximo Común Divisor (Algoritmo de Euclides) */\n#include <stdio.h>\nint mcd(int a, int b) {\n    return (b == 0) ? a : mcd(b, a % b);\n}\nint main() {\n    printf(\"MCD(48, 18) = %d\\n\", mcd(48, 18));\n    return 0;\n}\n",
  "salida": "MCD(48, 18) = 6\n"
 },
 {
  "id": "p026",
  "grupo": "100 programas",
  "nombre": "026_suma_de_digitos_de_un_numero",
  "codigo": "/* 26. Suma de dígitos de un número */\n#include <stdio.h>\nint sumaDigitos(int n) {\n    return (n == 0) ? 0 : (n % 10) + sumaDigitos(n / 10);\n}\nint main() {\n    printf(\"Suma de digitos de 1234: %d\\n\", sumaDigitos(1234));\n    return 0;\n}\n",
  "salida": "Suma de digitos de 1234: 10\n"
 },
 {
  "id": "p027",
  "grupo": "100 programas",
  "nombre": "027_invertir_un_numero_entero",
  "codigo": "/* 27. Invertir un número entero */\n#include <stdio.h>\nint invertir(int n) {\n    int inv = 0;\n    while (n != 0) { inv = inv * 10 + n % 10; n /= 10; }\n    return inv;\n}\nint main() {\n    printf(\"Invertido: %d\\n\", invertir(12345));\n    return 0;\n}\n",
  "salida": "Invertido: 54321\n"
 },
 {
  "id": "p028",
  "grupo": "100 programas",
  "nombre": "028_variables_estaticas_static_en_funciones",
  "codigo": "/* 28. Variables estáticas (`static`) en funciones */\n#include <stdio.h>\nvoid contador() {\n    static int c = 0;\n    printf(\"Llamada #%d\\n\", ++c);\n}\nint main() {\n    contador(); contador(); contador();\n    return 0;\n}\n",
  "salida": "Llamada #1\nLlamada #2\nLlamada #3\n"
 },
 {
  "id": "p029",
  "grupo": "100 programas",
  "nombre": "029_torres_de_hanoi",
  "codigo": "/* 29. Torres de Hanoi */\n#include <stdio.h>\nvoid hanoi(int n, char orig, char dest, char aux) {\n    if (n == 1) { printf(\"Mover disco 1 de %c a %c\\n\", orig, dest); return; }\n    hanoi(n - 1, orig, aux, dest);\n    printf(\"Mover disco %d de %c a %c\\n\", n, orig, dest);\n    hanoi(n - 1, aux, dest, orig);\n}\nint main() {\n    hanoi(3, 'A', 'C', 'B');\n    return 0;\n}\n",
  "salida": "Mover disco 1 de A a C\nMover disco 2 de A a B\nMover disco 1 de C a B\nMover disco 3 de A a C\nMover disco 1 de B a A\nMover disco 2 de B a C\nMover disco 1 de A a C\n"
 },
 {
  "id": "p030",
  "grupo": "100 programas",
  "nombre": "030_conversor_decimal_a_binario_recursivo",
  "codigo": "/* 30. Conversor decimal a binario recursivo */\n#include <stdio.h>\nvoid aBinario(int n) {\n    if (n > 1) aBinario(n / 2);\n    printf(\"%d\", n % 2);\n}\nint main() {\n    aBinario(25); printf(\"\\n\");\n    return 0;\n}\n",
  "salida": "11001\n"
 },
 {
  "id": "p032",
  "grupo": "100 programas",
  "nombre": "032_elemento_mayor_y_menor_en_un_arreglo",
  "codigo": "/* 32. Elemento mayor y menor en un arreglo */\n#include <stdio.h>\nint main() {\n    int arr[] = {4, 15, 2, 99, -3}, min = arr[0], max = arr[0];\n    for (int i = 1; i < 5; i++) {\n        if (arr[i] < min) min = arr[i];\n        if (arr[i] > max) max = arr[i];\n    }\n    printf(\"Min: %d, Max: %d\\n\", min, max);\n    return 0;\n}\n",
  "salida": "Min: -3, Max: 99\n"
 },
 {
  "id": "p033",
  "grupo": "100 programas",
  "nombre": "033_invertir_un_arreglo",
  "codigo": "/* 33. Invertir un arreglo */\n#include <stdio.h>\nint main() {\n    int a[] = {1, 2, 3, 4, 5}, n = 5;\n    for (int i = 0; i < n / 2; i++) {\n        int tmp = a[i]; a[i] = a[n - 1 - i]; a[n - 1 - i] = tmp;\n    }\n    for (int i = 0; i < n; i++) printf(\"%d \", a[i]);\n    printf(\"\\n\");\n    return 0;\n}\n",
  "salida": "5 4 3 2 1 \n"
 },
 {
  "id": "p034",
  "grupo": "100 programas",
  "nombre": "034_busqueda_lineal",
  "codigo": "/* 34. Búsqueda lineal */\n#include <stdio.h>\nint main() {\n    int a[] = {5, 12, 8, 21, 3}, buscar = 21, pos = -1;\n    for (int i = 0; i < 5; i++) if (a[i] == buscar) { pos = i; break; }\n    printf(\"Posicion: %d\\n\", pos);\n    return 0;\n}\n",
  "salida": "Posicion: 3\n"
 },
 {
  "id": "p035",
  "grupo": "100 programas",
  "nombre": "035_busqueda_binaria",
  "codigo": "/* 35. Búsqueda binaria */\n#include <stdio.h>\nint main() {\n    int a[] = {2, 5, 8, 12, 16, 23, 38}, izq = 0, der = 6, obj = 16, pos = -1;\n    while (izq <= der) {\n        int mid = izq + (der - izq) / 2;\n        if (a[mid] == obj) { pos = mid; break; }\n        else if (a[mid] < obj) izq = mid + 1;\n        else der = mid - 1;\n    }\n    printf(\"Encontrado en indice: %d\\n\", pos);\n    return 0;\n}\n",
  "salida": "Encontrado en indice: 4\n"
 },
 {
  "id": "p036",
  "grupo": "100 programas",
  "nombre": "036_ordenamiento_burbuja_bubble_sort",
  "codigo": "/* 36. Ordenamiento burbuja (Bubble Sort) */\n#include <stdio.h>\nint main() {\n    int a[] = {64, 34, 25, 12, 22}, n = 5;\n    for (int i = 0; i < n - 1; i++)\n        for (int j = 0; j < n - i - 1; j++)\n            if (a[j] > a[j+1]) { int t = a[j]; a[j] = a[j+1]; a[j+1] = t; }\n    for (int i = 0; i < n; i++) printf(\"%d \", a[i]);\n    printf(\"\\n\");\n    return 0;\n}\n",
  "salida": "12 22 25 34 64 \n"
 },
 {
  "id": "p037",
  "grupo": "100 programas",
  "nombre": "037_ordenamiento_por_seleccion_selection_sor",
  "codigo": "/* 37. Ordenamiento por selección (Selection Sort) */\n#include <stdio.h>\nint main() {\n    int a[] = {29, 10, 14, 37, 13}, n = 5;\n    for (int i = 0; i < n - 1; i++) {\n        int min = i;\n        for (int j = i + 1; j < n; j++) if (a[j] < a[min]) min = j;\n        int t = a[min]; a[min] = a[i]; a[i] = t;\n    }\n    for (int i = 0; i < n; i++) printf(\"%d \", a[i]);\n    printf(\"\\n\");\n    return 0;\n}\n",
  "salida": "10 13 14 29 37 \n"
 },
 {
  "id": "p038",
  "grupo": "100 programas",
  "nombre": "038_suma_de_dos_matrices_2x2",
  "codigo": "/* 38. Suma de dos matrices 2x2 */\n#include <stdio.h>\nint main() {\n    int A[2][2] = {{1, 2}, {3, 4}}, B[2][2] = {{5, 6}, {7, 8}};\n    for (int i = 0; i < 2; i++) {\n        for (int j = 0; j < 2; j++) printf(\"%d \", A[i][j] + B[i][j]);\n        printf(\"\\n\");\n    }\n    return 0;\n}\n",
  "salida": "6 8 \n10 12 \n"
 },
 {
  "id": "p039",
  "grupo": "100 programas",
  "nombre": "039_transpuesta_de_una_matriz",
  "codigo": "/* 39. Transpuesta de una matriz */\n#include <stdio.h>\nint main() {\n    int M[2][3] = {{1, 2, 3}, {4, 5, 6}};\n    for (int j = 0; j < 3; j++) {\n        for (int i = 0; i < 2; i++) printf(\"%d \", M[i][j]);\n        printf(\"\\n\");\n    }\n    return 0;\n}\n",
  "salida": "1 4 \n2 5 \n3 6 \n"
 },
 {
  "id": "p040",
  "grupo": "100 programas",
  "nombre": "040_multiplicacion_de_matrices_2x2",
  "codigo": "/* 40. Multiplicación de matrices 2x2 */\n#include <stdio.h>\nint main() {\n    int A[2][2] = {{1, 2}, {3, 4}}, B[2][2] = {{2, 0}, {1, 2}}, C[2][2] = {0};\n    for (int i = 0; i < 2; i++)\n        for (int j = 0; j < 2; j++)\n            for (int k = 0; k < 2; k++) C[i][j] += A[i][k] * B[k][j];\n    for (int i = 0; i < 2; i++) printf(\"%d %d\\n\", C[i][0], C[i][1]);\n    return 0;\n}\n",
  "salida": "4 4\n10 8\n"
 },
 {
  "id": "p041",
  "grupo": "100 programas",
  "nombre": "041_longitud_de_una_cadena_sin_strlen",
  "codigo": "/* 41. Longitud de una cadena sin `strlen` */\n#include <stdio.h>\nint main() {\n    char s[] = \"Lenguaje C\";\n    int len = 0;\n    while (s[len] != '\\0') len++;\n    printf(\"Longitud: %d\\n\", len);\n    return 0;\n}\n",
  "salida": "Longitud: 10\n"
 },
 {
  "id": "p042",
  "grupo": "100 programas",
  "nombre": "042_copiar_cadena_manualmente",
  "codigo": "/* 42. Copiar cadena manualmente */\n#include <stdio.h>\nint main() {\n    char orig[] = \"Hola\", dest[20];\n    int i = 0;\n    while ((dest[i] = orig[i]) != '\\0') i++;\n    printf(\"Copia: %s\\n\", dest);\n    return 0;\n}\n",
  "salida": "Copia: Hola\n"
 },
 {
  "id": "p043",
  "grupo": "100 programas",
  "nombre": "043_concatenar_cadenas_strcat",
  "codigo": "/* 43. Concatenar cadenas (`strcat`) */\n#include <stdio.h>\n#include <string.h>\nint main() {\n    char s1[30] = \"Hola \", s2[] = \"Mundo\";\n    strcat(s1, s2);\n    printf(\"%s\\n\", s1);\n    return 0;\n}\n",
  "salida": "Hola Mundo\n"
 },
 {
  "id": "p044",
  "grupo": "100 programas",
  "nombre": "044_comparar_cadenas_strcmp",
  "codigo": "/* 44. Comparar cadenas (`strcmp`) */\n#include <stdio.h>\n#include <string.h>\nint main() {\n    char a[] = \"gato\", b[] = \"perro\";\n    int res = strcmp(a, b);\n    printf(\"%s\\n\", res == 0 ? \"Iguales\" : (res < 0 ? \"a < b\" : \"a > b\"));\n    return 0;\n}\n",
  "salida": "a < b\n"
 },
 {
  "id": "p045",
  "grupo": "100 programas",
  "nombre": "045_contar_vocales_en_una_cadena",
  "codigo": "/* 45. Contar vocales en una cadena */\n#include <stdio.h>\n#include <ctype.h>\nint main() {\n    char s[] = \"Programacion en C\";\n    int v = 0;\n    for (int i = 0; s[i]; i++) {\n        char c = tolower(s[i]);\n        if (c=='a'||c=='e'||c=='i'||c=='o'||c=='u') v++;\n    }\n    printf(\"Vocales: %d\\n\", v);\n    return 0;\n}\n",
  "salida": "Vocales: 6\n"
 },
 {
  "id": "p046",
  "grupo": "100 programas",
  "nombre": "046_verificar_si_una_cadena_es_palindromo",
  "codigo": "/* 46. Verificar si una cadena es palíndromo */\n#include <stdio.h>\n#include <string.h>\nint main() {\n    char s[] = \"reconocer\";\n    int n = strlen(s), pal = 1;\n    for (int i = 0; i < n / 2; i++)\n        if (s[i] != s[n - 1 - i]) { pal = 0; break; }\n    printf(\"%s\\n\", pal ? \"Es palindromo\" : \"No es palindromo\");\n    return 0;\n}\n",
  "salida": "Es palindromo\n"
 },
 {
  "id": "p047",
  "grupo": "100 programas",
  "nombre": "047_convertir_cadena_a_mayusculas",
  "codigo": "/* 47. Convertir cadena a mayúsculas */\n#include <stdio.h>\n#include <ctype.h>\nint main() {\n    char s[] = \"hola mundo\";\n    for (int i = 0; s[i]; i++) s[i] = toupper(s[i]);\n    printf(\"%s\\n\", s);\n    return 0;\n}\n",
  "salida": "HOLA MUNDO\n"
 },
 {
  "id": "p048",
  "grupo": "100 programas",
  "nombre": "048_invertir_una_cadena_in_place",
  "codigo": "/* 48. Invertir una cadena in-place */\n#include <stdio.h>\n#include <string.h>\nint main() {\n    char s[] = \"Computadora\";\n    int i = 0, j = strlen(s) - 1;\n    while (i < j) { char t = s[i]; s[i++] = s[j]; s[j--] = t; }\n    printf(\"%s\\n\", s);\n    return 0;\n}\n",
  "salida": "arodatupmoC\n"
 },
 {
  "id": "p049",
  "grupo": "100 programas",
  "nombre": "049_contar_palabras_en_una_frase",
  "codigo": "/* 49. Contar palabras en una frase */\n#include <stdio.h>\nint main() {\n    char s[] = \"Aprender C es muy util\";\n    int palabras = 0, enPalabra = 0;\n    for (int i = 0; s[i]; i++) {\n        if (s[i] != ' ' && !enPalabra) { enPalabra = 1; palabras++; }\n        else if (s[i] == ' ') enPalabra = 0;\n    }\n    printf(\"Palabras: %d\\n\", palabras);\n    return 0;\n}\n",
  "salida": "Palabras: 5\n"
 },
 {
  "id": "p050",
  "grupo": "100 programas",
  "nombre": "050_cifrado_cesar_basico",
  "codigo": "/* 50. Cifrado César básico */\n#include <stdio.h>\nint main() {\n    char s[] = \"hola\";\n    int desp = 3;\n    for (int i = 0; s[i]; i++)\n        if (s[i] >= 'a' && s[i] <= 'z') s[i] = ((s[i] - 'a' + desp) % 26) + 'a';\n    printf(\"Cifrado: %s\\n\", s);\n    return 0;\n}\n",
  "salida": "Cifrado: krod\n"
 },
 {
  "id": "p051",
  "grupo": "100 programas",
  "nombre": "051_declaracion_direccion_y_desreferencia",
  "codigo": "/* 51. Declaración, dirección (`&`) y desreferencia (`*`) */\n#include <stdio.h>\nint main() {\n    int x = 42, *p = &x;\n    printf(\"Valor: %d, Direccion: %p, Via puntero: %d\\n\", x, (void*)p, *p);\n    return 0;\n}\n",
  "patron": "Valor: 42, Direccion: (0x)?[0-9a-fA-F]+, Via puntero: 42\\n"
 },
 {
  "id": "p052",
  "grupo": "100 programas",
  "nombre": "052_intercambio_de_variables_por_referencia_",
  "codigo": "/* 52. Intercambio de variables por referencia (`swap`) */\n#include <stdio.h>\nvoid swap(int *a, int *b) { int t = *a; *a = *b; *b = t; }\nint main() {\n    int x = 10, y = 20;\n    swap(&x, &y);\n    printf(\"x = %d, y = %d\\n\", x, y);\n    return 0;\n}\n",
  "salida": "x = 20, y = 10\n"
 },
 {
  "id": "p053",
  "grupo": "100 programas",
  "nombre": "053_aritmetica_de_apuntadores_con_arreglos",
  "codigo": "/* 53. Aritmética de apuntadores con arreglos */\n#include <stdio.h>\nint main() {\n    int a[] = {10, 20, 30, 40}, *p = a;\n    for (int i = 0; i < 4; i++) printf(\"%d \", *(p + i));\n    printf(\"\\n\");\n    return 0;\n}\n",
  "salida": "10 20 30 40 \n"
 },
 {
  "id": "p054",
  "grupo": "100 programas",
  "nombre": "054_apuntador_a_apuntador_doble_puntero",
  "codigo": "/* 54. Apuntador a apuntador (doble puntero) */\n#include <stdio.h>\nint main() {\n    int x = 7, *p = &x, **pp = &p;\n    **pp = 99;\n    printf(\"Nuevo valor de x: %d\\n\", x);\n    return 0;\n}\n",
  "salida": "Nuevo valor de x: 99\n"
 },
 {
  "id": "p055",
  "grupo": "100 programas",
  "nombre": "055_arreglo_de_apuntadores_cadenas",
  "codigo": "/* 55. Arreglo de apuntadores (cadenas) */\n#include <stdio.h>\nint main() {\n    const char *frutas[] = {\"Manzana\", \"Pera\", \"Uva\"};\n    for (int i = 0; i < 3; i++) printf(\"%s\\n\", frutas[i]);\n    return 0;\n}\n",
  "salida": "Manzana\nPera\nUva\n"
 },
 {
  "id": "p056",
  "grupo": "100 programas",
  "nombre": "056_apuntador_a_funcion_callback_simple",
  "codigo": "/* 56. Apuntador a función (callback simple) */\n#include <stdio.h>\nint sumar(int a, int b) { return a + b; }\nint ejecutar(int (*op)(int, int), int x, int y) { return op(x, y); }\nint main() {\n    printf(\"Resultado: %d\\n\", ejecutar(sumar, 5, 3));\n    return 0;\n}\n",
  "salida": "Resultado: 8\n"
 },
 {
  "id": "p058",
  "grupo": "100 programas",
  "nombre": "058_longitud_de_cadena_usando_apuntadores",
  "codigo": "/* 58. Longitud de cadena usando apuntadores */\n#include <stdio.h>\nint miStrlen(const char *s) {\n    const char *inicio = s;\n    while (*s) s++;\n    return s - inicio;\n}\nint main() {\n    printf(\"Longitud: %d\\n\", miStrlen(\"Apuntadores\"));\n    return 0;\n}\n",
  "salida": "Longitud: 11\n"
 },
 {
  "id": "p059",
  "grupo": "100 programas",
  "nombre": "059_retornar_multiples_valores_con_apuntador",
  "codigo": "/* 59. Retornar múltiples valores con apuntadores */\n#include <stdio.h>\nvoid dividir(int a, int b, int *coc, int *res) {\n    *coc = a / b; *res = a % b;\n}\nint main() {\n    int c, r;\n    dividir(17, 5, &c, &r);\n    printf(\"Cociente: %d, Residuo: %d\\n\", c, r);\n    return 0;\n}\n",
  "salida": "Cociente: 3, Residuo: 2\n"
 },
 {
  "id": "p060",
  "grupo": "100 programas",
  "nombre": "060_apuntadores_a_constantes_vs_apuntadores_",
  "codigo": "/* 60. Apuntadores a constantes vs apuntadores constantes */\n#include <stdio.h>\nint main() {\n    int a = 5, b = 10;\n    const int *p1 = &a; // No se puede modificar *p1\n    p1 = &b;            // Si se puede cambiar a donde apunta\n    int *const p2 = &a; // No se puede cambiar p2\n    *p2 = 20;           // Si se puede modificar *p2\n    printf(\"a = %d, *p1 = %d\\n\", a, *p1);\n    return 0;\n}\n",
  "salida": "a = 20, *p1 = 10\n"
 },
 {
  "id": "p061",
  "grupo": "100 programas",
  "nombre": "061_arreglo_dinamico_con_malloc",
  "codigo": "/* 61. Arreglo dinámico con `malloc` */\n#include <stdio.h>\n#include <stdlib.h>\nint main() {\n    int n = 5, *arr = malloc(n * sizeof(int));\n    if (!arr) return 1;\n    for (int i = 0; i < n; i++) arr[i] = (i + 1) * 10;\n    for (int i = 0; i < n; i++) printf(\"%d \", arr[i]);\n    free(arr);\n    return 0;\n}\n",
  "salida": "10 20 30 40 50 "
 },
 {
  "id": "p062",
  "grupo": "100 programas",
  "nombre": "062_inicializacion_en_cero_con_calloc",
  "codigo": "/* 62. Inicialización en cero con `calloc` */\n#include <stdio.h>\n#include <stdlib.h>\nint main() {\n    int *arr = calloc(4, sizeof(int));\n    for (int i = 0; i < 4; i++) printf(\"%d \", arr[i]);\n    printf(\"\\n\");\n    free(arr);\n    return 0;\n}\n",
  "salida": "0 0 0 0 \n"
 },
 {
  "id": "p063",
  "grupo": "100 programas",
  "nombre": "063_redimensionar_arreglo_con_realloc",
  "codigo": "/* 63. Redimensionar arreglo con `realloc` */\n#include <stdio.h>\n#include <stdlib.h>\nint main() {\n    int *a = malloc(2 * sizeof(int));\n    a[0] = 1; a[1] = 2;\n    a = realloc(a, 4 * sizeof(int));\n    a[2] = 3; a[3] = 4;\n    for (int i = 0; i < 4; i++) printf(\"%d \", a[i]);\n    free(a);\n    return 0;\n}\n",
  "salida": "1 2 3 4 "
 },
 {
  "id": "p064",
  "grupo": "100 programas",
  "nombre": "064_cadena_dinamica_duplicada_strdup_manual",
  "codigo": "/* 64. Cadena dinámica duplicada (`strdup` manual) */\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\nint main() {\n    const char *orig = \"Memoria dinamica\";\n    char *copia = malloc(strlen(orig) + 1);\n    strcpy(copia, orig);\n    printf(\"%s\\n\", copia);\n    free(copia);\n    return 0;\n}\n",
  "salida": "Memoria dinamica\n"
 },
 {
  "id": "p065",
  "grupo": "100 programas",
  "nombre": "065_matriz_dinamica_2d",
  "codigo": "/* 65. Matriz dinámica 2D */\n#include <stdio.h>\n#include <stdlib.h>\nint main() {\n    int filas = 2, cols = 3;\n    int **m = malloc(filas * sizeof(int*));\n    for (int i = 0; i < filas; i++) m[i] = calloc(cols, sizeof(int));\n    m[1][2] = 99;\n    printf(\"m[1][2] = %d\\n\", m[1][2]);\n    for (int i = 0; i < filas; i++) free(m[i]);\n    free(m);\n    return 0;\n}\n",
  "salida": "m[1][2] = 99\n"
 },
 {
  "id": "p067",
  "grupo": "100 programas",
  "nombre": "067_liberacion_segura_evitar_dangling_pointe",
  "codigo": "/* 67. Liberación segura (evitar dangling pointers) */\n#include <stdio.h>\n#include <stdlib.h>\nvoid liberarSeguro(int **p) { free(*p); *p = NULL; }\nint main() {\n    int *ptr = malloc(sizeof(int));\n    *ptr = 100;\n    liberarSeguro(&ptr);\n    printf(\"Es NULL? %s\\n\", ptr == NULL ? \"Si\" : \"No\");\n    return 0;\n}\n",
  "salida": "Es NULL? Si\n"
 },
 {
  "id": "p068",
  "grupo": "100 programas",
  "nombre": "068_pila_stack_dinamica_basica",
  "codigo": "/* 68. Pila (Stack) dinámica básica */\n#include <stdio.h>\n#include <stdlib.h>\nint main() {\n    int cap = 3, tope = -1, *pila = malloc(cap * sizeof(int));\n    pila[++tope] = 10; pila[++tope] = 20;\n    printf(\"Pop: %d\\n\", pila[tope--]);\n    free(pila);\n    return 0;\n}\n",
  "salida": "Pop: 20\n"
 },
 {
  "id": "p069",
  "grupo": "100 programas",
  "nombre": "069_lista_enlazada_simple_insercion_y_recorr",
  "codigo": "/* 69. Lista enlazada simple (inserción y recorrido) */\n#include <stdio.h>\n#include <stdlib.h>\ntypedef struct Nodo { int dato; struct Nodo *sig; } Nodo;\nint main() {\n    Nodo *n1 = malloc(sizeof(Nodo)), *n2 = malloc(sizeof(Nodo));\n    n1->dato = 10; n1->sig = n2;\n    n2->dato = 20; n2->sig = NULL;\n    for (Nodo *act = n1; act; act = act->sig) printf(\"%d -> \", act->dato);\n    printf(\"NULL\\n\");\n    free(n2); free(n1);\n    return 0;\n}\n",
  "salida": "10 -> 20 -> NULL\n"
 },
 {
  "id": "p070",
  "grupo": "100 programas",
  "nombre": "070_funcion_que_retorna_un_arreglo_dinamico",
  "codigo": "/* 70. Función que retorna un arreglo dinámico */\n#include <stdio.h>\n#include <stdlib.h>\nint* crearRango(int n) {\n    int *a = malloc(n * sizeof(int));\n    for (int i = 0; i < n; i++) a[i] = i + 1;\n    return a;\n}\nint main() {\n    int *r = crearRango(5);\n    for (int i = 0; i < 5; i++) printf(\"%d \", r[i]);\n    free(r);\n    return 0;\n}\n",
  "salida": "1 2 3 4 5 "
 },
 {
  "id": "p071",
  "grupo": "100 programas",
  "nombre": "071_struct_basica",
  "codigo": "/* 71. `struct` básica */\n#include <stdio.h>\nstruct Estudiante { char nombre[30]; int edad; };\nint main() {\n    struct Estudiante e = {\"Ana\", 21};\n    printf(\"%s tiene %d anios\\n\", e.nombre, e.edad);\n    return 0;\n}\n",
  "salida": "Ana tiene 21 anios\n"
 },
 {
  "id": "p072",
  "grupo": "100 programas",
  "nombre": "072_arreglo_de_estructuras",
  "codigo": "/* 72. Arreglo de estructuras */\n#include <stdio.h>\nstruct Punto { int x, y; };\nint main() {\n    struct Punto pts[2] = {{1, 2}, {3, 4}};\n    for (int i = 0; i < 2; i++) printf(\"(%d, %d)\\n\", pts[i].x, pts[i].y);\n    return 0;\n}\n",
  "salida": "(1, 2)\n(3, 4)\n"
 },
 {
  "id": "p073",
  "grupo": "100 programas",
  "nombre": "073_estructuras_anidadas",
  "codigo": "/* 73. Estructuras anidadas */\n#include <stdio.h>\nstruct Fecha { int d, m, a; };\nstruct Evento { char titulo[20]; struct Fecha f; };\nint main() {\n    struct Evento ev = {\"Examen\", {15, 6, 2026}};\n    printf(\"%s: %02d/%02d/%d\\n\", ev.titulo, ev.f.d, ev.f.m, ev.f.a);\n    return 0;\n}\n",
  "salida": "Examen: 15/06/2026\n"
 },
 {
  "id": "p074",
  "grupo": "100 programas",
  "nombre": "074_apuntador_a_struct_operador",
  "codigo": "/* 74. Apuntador a `struct` (operador `->`) */\n#include <stdio.h>\nstruct Rect { int ancho, alto; };\nint main() {\n    struct Rect r = {5, 10}, *p = &r;\n    printf(\"Area: %d\\n\", p->ancho * p->alto);\n    return 0;\n}\n",
  "salida": "Area: 50\n"
 },
 {
  "id": "p075",
  "grupo": "100 programas",
  "nombre": "075_paso_de_struct_a_funcion_por_referencia",
  "codigo": "/* 75. Paso de `struct` a función por referencia */\n#include <stdio.h>\ntypedef struct { int x; } Dato;\nvoid duplicar(Dato *d) { d->x *= 2; }\nint main() {\n    Dato d = {15};\n    duplicar(&d);\n    printf(\"x = %d\\n\", d.x);\n    return 0;\n}\n",
  "salida": "x = 30\n"
 },
 {
  "id": "p078",
  "grupo": "100 programas",
  "nombre": "078_enum_estados_de_un_semaforo",
  "codigo": "/* 78. `enum` (estados de un semáforo) */\n#include <stdio.h>\nenum Semaforo { ROJO, AMARILLO, VERDE };\nint main() {\n    enum Semaforo estado = VERDE;\n    if (estado == VERDE) printf(\"Avanzar\\n\");\n    return 0;\n}\n",
  "salida": "Avanzar\n"
 },
 {
  "id": "p079",
  "grupo": "100 programas",
  "nombre": "079_campos_de_bits_bit_fields",
  "codigo": "/* 79. Campos de bits (Bit fields) */\n#include <stdio.h>\nstruct Flags { unsigned int activo : 1; unsigned int error : 1; };\nint main() {\n    struct Flags f = {1, 0};\n    printf(\"Activo: %u, Error: %u\\n\", f.activo, f.error);\n    return 0;\n}\n",
  "salida": "Activo: 1, Error: 0\n"
 },
 {
  "id": "p081",
  "grupo": "100 programas",
  "nombre": "081_crear_y_escribir_un_archivo_de_texto_fpr",
  "codigo": "/* 81. Crear y escribir un archivo de texto (`fprintf`) */\n#include <stdio.h>\nint main() {\n    FILE *f = fopen(\"saludo.txt\", \"w\");\n    if (f) { fprintf(f, \"Hola archivo!\\n\"); fclose(f); }\n    return 0;\n}\n",
  "fs": true,
  "salida": ""
 },
 {
  "id": "p082",
  "grupo": "100 programas",
  "nombre": "082_leer_un_archivo_linea_por_linea_fgets",
  "codigo": "/* 82. Leer un archivo línea por línea (`fgets`) */\n#include <stdio.h>\nint main() {\n    FILE *f = fopen(\"saludo.txt\", \"r\");\n    char linea[100];\n    if (f) {\n        while (fgets(linea, sizeof(linea), f)) printf(\"%s\", linea);\n        fclose(f);\n    }\n    return 0;\n}\n",
  "fs": true,
  "salida": "Hola archivo!\n"
 },
 {
  "id": "p083",
  "grupo": "100 programas",
  "nombre": "083_agregar_contenido_al_final_de_un_archivo",
  "codigo": "/* 83. Agregar contenido al final de un archivo (`\"a\"`) */\n#include <stdio.h>\nint main() {\n    FILE *f = fopen(\"saludo.txt\", \"a\");\n    if (f) { fprintf(f, \"Nueva linea agregada.\\n\"); fclose(f); }\n    return 0;\n}\n",
  "fs": true,
  "salida": ""
 },
 {
  "id": "p084",
  "grupo": "100 programas",
  "nombre": "084_contar_caracteres_y_lineas_en_un_archivo",
  "codigo": "/* 84. Contar caracteres y líneas en un archivo */\n#include <stdio.h>\nint main() {\n    FILE *f = fopen(\"saludo.txt\", \"r\");\n    int c, chars = 0, lineas = 0;\n    if (!f) return 1;\n    while ((c = fgetc(f)) != EOF) { chars++; if (c == '\\n') lineas++; }\n    fclose(f);\n    printf(\"Chars: %d, Lineas: %d\\n\", chars, lineas);\n    return 0;\n}\n",
  "fs": true,
  "salida": "Chars: 36, Lineas: 2\n"
 },
 {
  "id": "p085",
  "grupo": "100 programas",
  "nombre": "085_copiar_un_archivo_a_otro",
  "codigo": "/* 85. Copiar un archivo a otro */\n#include <stdio.h>\nint main() {\n    FILE *orig = fopen(\"saludo.txt\", \"r\"), *dest = fopen(\"copia.txt\", \"w\");\n    if (orig && dest) {\n        int c;\n        while ((c = fgetc(orig)) != EOF) fputc(c, dest);\n        fclose(orig); fclose(dest);\n    }\n    return 0;\n}\n",
  "fs": true,
  "salida": ""
 },
 {
  "id": "p088",
  "grupo": "100 programas",
  "nombre": "088_obtener_tamano_de_un_archivo_fseek_y_fte",
  "codigo": "/* 88. Obtener tamaño de un archivo (`fseek` y `ftell`) */\n#include <stdio.h>\nint main() {\n    FILE *f = fopen(\"saludo.txt\", \"rb\");\n    if (f) {\n        fseek(f, 0, SEEK_END);\n        printf(\"Tamano: %ld bytes\\n\", ftell(f));\n        fclose(f);\n    }\n    return 0;\n}\n",
  "fs": true,
  "salida": "Tamano: 36 bytes\n"
 },
 {
  "id": "p089",
  "grupo": "100 programas",
  "nombre": "089_renombrar_y_eliminar_archivos_rename_rem",
  "codigo": "/* 89. Renombrar y eliminar archivos (`rename`, `remove`) */\n#include <stdio.h>\nint main() {\n    if (rename(\"copia.txt\", \"temp.txt\") == 0) printf(\"Renombrado.\\n\");\n    if (remove(\"temp.txt\") == 0) printf(\"Eliminado.\\n\");\n    return 0;\n}\n",
  "fs": true,
  "salida": "Renombrado.\nEliminado.\n"
 },
 {
  "id": "p090",
  "grupo": "100 programas",
  "nombre": "090_guardar_y_leer_un_arreglo_de_enteros_en_",
  "codigo": "/* 90. Guardar y leer un arreglo de enteros en archivo */\n#include <stdio.h>\nint main() {\n    int out[3] = {10, 20, 30}, in[3];\n    FILE *f = fopen(\"nums.bin\", \"wb\");\n    fwrite(out, sizeof(int), 3, f); fclose(f);\n    f = fopen(\"nums.bin\", \"rb\");\n    fread(in, sizeof(int), 3, f); fclose(f);\n    printf(\"%d %d %d\\n\", in[0], in[1], in[2]);\n    return 0;\n}\n",
  "fs": true,
  "salida": "10 20 30\n"
 },
 {
  "id": "p091",
  "grupo": "100 programas",
  "nombre": "091_macros_con_parametros_define",
  "codigo": "/* 91. Macros con parámetros (`#define`) */\n#include <stdio.h>\n#define MAX(a, b) ((a) > (b) ? (a) : (b))\nint main() {\n    printf(\"Mayor: %d\\n\", MAX(14, 27));\n    return 0;\n}\n",
  "salida": "Mayor: 27\n"
 },
 {
  "id": "p092",
  "grupo": "100 programas",
  "nombre": "092_compilacion_condicional_ifdef",
  "codigo": "/* 92. Compilación condicional (`#ifdef`) */\n#include <stdio.h>\n#define MODO_DEBUG\nint main() {\n#ifdef MODO_DEBUG\n    printf(\"[DEBUG] Modo depuracion activo.\\n\");\n#endif\n    printf(\"Programa ejecutado.\\n\");\n    return 0;\n}\n",
  "salida": "[DEBUG] Modo depuracion activo.\nPrograma ejecutado.\n"
 },
 {
  "id": "p093",
  "grupo": "100 programas",
  "nombre": "093_argumentos_de_linea_de_comandos_argc_arg",
  "codigo": "/* 93. Argumentos de línea de comandos (`argc`, `argv`) */\n#include <stdio.h>\nint main(int argc, char *argv[]) {\n    printf(\"Argumentos recibidos: %d\\n\", argc);\n    for (int i = 0; i < argc; i++) printf(\"argv[%d]: %s\\n\", i, argv[i]);\n    return 0;\n}\n",
  "patron": "Argumentos recibidos: 1\\nargv\\[0\\]: \\S+\\n"
 },
 {
  "id": "p094",
  "grupo": "100 programas",
  "nombre": "094_numeros_aleatorios_lanzamiento_de_dado",
  "codigo": "/* 94. Números aleatorios (lanzamiento de dado) */\n#include <stdio.h>\n#include <stdlib.h>\n#include <time.h>\nint main() {\n    srand(time(NULL));\n    printf(\"Dado: %d\\n\", (rand() % 6) + 1);\n    return 0;\n}\n",
  "patron": "Dado: [1-6]\\n"
 },
 {
  "id": "p095",
  "grupo": "100 programas",
  "nombre": "095_fecha_y_hora_actual_time_h",
  "codigo": "/* 95. Fecha y hora actual (`time.h`) */\n#include <stdio.h>\n#include <time.h>\nint main() {\n    time_t t = time(NULL);\n    printf(\"Fecha y hora: %s\", ctime(&t));\n    return 0;\n}\n",
  "patron": "Fecha y hora: \\w{3} \\w{3} [ \\d]\\d \\d\\d:\\d\\d:\\d\\d \\d{4}\\n"
 },
 {
  "id": "p098",
  "grupo": "100 programas",
  "nombre": "098_conversor_de_texto_a_codigos_ascii",
  "codigo": "/* 98. Conversor de texto a códigos ASCII */\n#include <stdio.h>\nint main() {\n    char s[] = \"ABC\";\n    for (int i = 0; s[i]; i++) printf(\"%c -> %d\\n\", s[i], s[i]);\n    return 0;\n}\n",
  "salida": "A -> 65\nB -> 66\nC -> 67\n"
 },
 {
  "id": "p099",
  "grupo": "100 programas",
  "nombre": "099_cola_queue_estatica_simple",
  "codigo": "/* 99. Cola (Queue) estática simple */\n#include <stdio.h>\nint main() {\n    int cola[5], frente = 0, fin = 0;\n    cola[fin++] = 100; cola[fin++] = 200;\n    printf(\"Desencolado: %d\\n\", cola[frente++]);\n    printf(\"Siguiente: %d\\n\", cola[frente]);\n    return 0;\n}\n",
  "salida": "Desencolado: 100\nSiguiente: 200\n"
 },
 {
  "id": "p100",
  "grupo": "100 programas",
  "nombre": "100_mini_agenda_de_contactos_en_memoria",
  "codigo": "/* 100. Mini agenda de contactos en memoria */\n#include <stdio.h>\n#include <string.h>\ntypedef struct { char nombre[30], tel[15]; } Contacto;\nint main() {\n    Contacto agenda[10];\n    int total = 0;\n    strcpy(agenda[total].nombre, \"Carlos\");\n    strcpy(agenda[total++].tel, \"555-1234\");\n    for (int i = 0; i < total; i++)\n        printf(\"%d. %s - %s\\n\", i + 1, agenda[i].nombre, agenda[i].tel);\n    return 0;\n}\n",
  "salida": "1. Carlos - 555-1234\n"
 },
 {
  "id": "e_factorial",
  "grupo": "Ejemplos",
  "nombre": "factorial.c",
  "codigo": "#include <stdio.h>\n\n/* Factorial recursivo e iterativo */\n\nint factorial(int n) {\n    if (n <= 1)\n        return 1;\n    return n * factorial(n - 1);\n}\n\nint factorial_iterativo(int n) {\n    int r = 1;\n    int i;\n    for (i = 2; i <= n; i++)\n        r *= i;\n    return r;\n}\n\nint main() {\n    int i;\n    for (i = 0; i <= 10; i++) {\n        printf(\"%d! = %d\\n\", i, factorial(i));\n    }\n    if (factorial(7) == factorial_iterativo(7))\n        printf(\"Ambas versiones coinciden\\n\");\n    return 0;\n}\n",
  "salida": "0! = 1\n1! = 1\n2! = 2\n3! = 6\n4! = 24\n5! = 120\n6! = 720\n7! = 5040\n8! = 40320\n9! = 362880\n10! = 3628800\nAmbas versiones coinciden\n"
 },
 {
  "id": "e_ordenamiento",
  "grupo": "Ejemplos",
  "nombre": "ordenamiento.c",
  "codigo": "#include <stdio.h>\n\n/* Ordenamiento burbuja y búsqueda binaria sobre un arreglo */\n\nint datos[10] = {29, -3, 15, 8, 42, 0, 17, -11, 4, 23};\n\nvoid imprimir(int a[], int n) {\n    int i;\n    printf(\"[\");\n    for (i = 0; i < n; i++) {\n        printf(\"%d\", a[i]);\n        if (i < n - 1)\n            printf(\", \");\n    }\n    printf(\"]\\n\");\n}\n\nvoid burbuja(int a[], int n) {\n    int i, j, tmp;\n    int cambio;\n    for (i = 0; i < n - 1; i++) {\n        cambio = 0;\n        for (j = 0; j < n - 1 - i; j++) {\n            if (a[j] > a[j + 1]) {\n                tmp = a[j];\n                a[j] = a[j + 1];\n                a[j + 1] = tmp;\n                cambio = 1;\n            }\n        }\n        if (!cambio)\n            break;\n    }\n}\n\nint busqueda_binaria(int a[], int n, int x) {\n    int izq = 0, der = n - 1;\n    while (izq <= der) {\n        int medio = (izq + der) / 2;\n        if (a[medio] == x)\n            return medio;\n        else if (a[medio] < x)\n            izq = medio + 1;\n        else\n            der = medio - 1;\n    }\n    return -1;\n}\n\nint main() {\n    printf(\"Original: \");\n    imprimir(datos, 10);\n    burbuja(datos, 10);\n    printf(\"Ordenado: \");\n    imprimir(datos, 10);\n    printf(\"Posicion de 17: %d\\n\", busqueda_binaria(datos, 10, 17));\n    printf(\"Posicion de 5: %d\\n\", busqueda_binaria(datos, 10, 5));\n    return 0;\n}\n",
  "salida": "Original: [29, -3, 15, 8, 42, 0, 17, -11, 4, 23]\nOrdenado: [-11, -3, 0, 4, 8, 15, 17, 23, 29, 42]\nPosicion de 17: 6\nPosicion de 5: -1\n"
 },
 {
  "id": "e_completo",
  "grupo": "Ejemplos",
  "nombre": "completo.c",
  "codigo": "#include <stdio.h>\n\n/* Recorre la mayoría de las construcciones que admite el compilador */\n\nint contador = 0;\nchar mensaje[] = \"RISC-V\";\n\nint fibonacci(int n);          /* prototipo: se define más abajo */\n\nint mcd(int a, int b) {\n    while (b != 0) {\n        int t = b;\n        b = a % b;\n        a = t;\n    }\n    return a;\n}\n\nint es_primo(int n) {\n    int d;\n    if (n < 2) return 0;\n    for (d = 2; d * d <= n; d++)\n        if (n % d == 0) return 0;\n    return 1;\n}\n\nint longitud(char s[]) {\n    int n = 0;\n    while (s[n] != '\\0')\n        n++;\n    return n;\n}\n\nvoid mayusculas_a_minusculas(char s[]) {\n    int i;\n    for (i = 0; s[i]; i++)\n        if (s[i] >= 'A' && s[i] <= 'Z')\n            s[i] += 'a' - 'A';\n}\n\nint main() {\n    int i, suma = 0;\n    int cuadrados[8];\n    char letra = 'A';\n\n    /* Aritmética y precedencia */\n    printf(\"2 + 3 * 4 = %d\\n\", 2 + 3 * 4);\n    printf(\"(2 + 3) * 4 = %d\\n\", (2 + 3) * 4);\n    printf(\"-17 / 5 = %d, -17 %% 5 = %d\\n\", -17 / 5, -17 % 5);\n\n    /* Operadores de bits */\n    printf(\"0xF0 | 0x0F = %d, 6 & 3 = %d, 6 ^ 3 = %d\\n\", 0xF0 | 0x0F, 6 & 3, 6 ^ 3);\n    printf(\"1 << 10 = %d, -64 >> 2 = %d, ~0 = %d\\n\", 1 << 10, -64 >> 2, ~0);\n\n    /* Arreglos, for, continue */\n    for (i = 0; i < 8; i++)\n        cuadrados[i] = i * i;\n    for (i = 0; i < 8; i++) {\n        if (i % 2 == 1) continue;\n        suma += cuadrados[i];\n    }\n    printf(\"Suma de cuadrados pares: %d\\n\", suma);\n\n    /* do-while y break */\n    i = 0;\n    do {\n        contador++;\n        if (++i == 5) break;\n    } while (1);\n    printf(\"contador = %d\\n\", contador);\n\n    /* Funciones */\n    printf(\"mcd(84, 36) = %d\\n\", mcd(84, 36));\n    printf(\"fibonacci(15) = %d\\n\", fibonacci(15));\n    printf(\"Primos < 30:\");\n    for (i = 0; i < 30; i++)\n        if (es_primo(i)) printf(\" %d\", i);\n    putchar('\\n');\n\n    /* Caracteres y cadenas */\n    printf(\"mensaje = %s (longitud %d)\\n\", mensaje, longitud(mensaje));\n    mayusculas_a_minusculas(mensaje);\n    printf(\"minusculas = %s\\n\", mensaje);\n    letra += 2;\n    printf(\"letra = %c, codigo = %d\\n\", letra, letra);\n\n    /* Lógicos con cortocircuito */\n    if (contador > 3 && (suma > 1000 || !es_primo(4)))\n        printf(\"Condicion compuesta verdadera\\n\");\n\n    return contador;\n}\n\nint fibonacci(int n) {\n    int a = 0, b = 1, k;\n    for (k = 0; k < n; k++) {\n        int t = a + b;\n        a = b;\n        b = t;\n    }\n    return a;\n}\n",
  "codigo_salida": 5,
  "salida": "2 + 3 * 4 = 14\n(2 + 3) * 4 = 20\n-17 / 5 = -3, -17 % 5 = -2\n0xF0 | 0x0F = 255, 6 & 3 = 2, 6 ^ 3 = 5\n1 << 10 = 1024, -64 >> 2 = -16, ~0 = -1\nSuma de cuadrados pares: 56\ncontador = 5\nmcd(84, 36) = 12\nfibonacci(15) = 610\nPrimos < 30: 2 3 5 7 11 13 17 19 23 29\nmensaje = RISC-V (longitud 6)\nminusculas = risc-v\nletra = C, codigo = 67\nCondicion compuesta verdadera\n"
 },
 {
  "id": "e_switch",
  "grupo": "Ejemplos",
  "nombre": "switch.c",
  "codigo": "#include <stdio.h>\n\n/* switch-case: selección múltiple, casos agrupados, caída (fall-through) y default */\n\nint dias_del_mes(int mes) {\n    switch (mes) {\n        case 2:\n            return 28;\n        case 4: case 6: case 9: case 11:\n            return 30;\n        default:\n            return 31;\n    }\n}\n\nint calcular(char op, int a, int b) {\n    int r;\n    switch (op) {\n        case '+': r = a + b; break;\n        case '-': r = a - b; break;\n        case '*': r = a * b; break;\n        case '/':\n            if (b == 0) {\n                printf(\"division entre cero\\n\");\n                return 0;\n            }\n            r = a / b;\n            break;\n        default:\n            printf(\"operador desconocido: %c\\n\", op);\n            r = 0;\n    }\n    return r;\n}\n\nint main() {\n    int mes, total = 0, i;\n    char ops[5] = {'+', '-', '*', '/', '?'};\n\n    for (mes = 1; mes <= 12; mes++)\n        total += dias_del_mes(mes);\n    printf(\"Dias del anio: %d\\n\", total);\n\n    for (i = 0; i < 5; i++)\n        printf(\"17 %c 5 = %d\\n\", ops[i], calcular(ops[i], 17, 5));\n\n    /* Sin break, la ejecución cae al caso siguiente */\n    for (i = 0; i < 4; i++) {\n        switch (i) {\n            case 3: printf(\"3 \");\n            case 2: printf(\"2 \");\n            case 1: printf(\"1 \");\n            default: printf(\"despegue\\n\");\n        }\n    }\n\n    /* continue dentro de un switch avanza el bucle que lo contiene */\n    for (i = 0; i < 6; i++) {\n        switch (i % 3) {\n            case 0: continue;\n            case 1: printf(\"[%d uno]\", i); break;\n            default: printf(\"[%d dos]\", i);\n        }\n        printf(\" \");\n    }\n    putchar('\\n');\n    return 0;\n}\n",
  "salida": "Dias del anio: 365\n17 + 5 = 22\n17 - 5 = 12\n17 * 5 = 85\n17 / 5 = 3\noperador desconocido: ?\n17 ? 5 = 0\ndespegue\n1 despegue\n2 1 despegue\n3 2 1 despegue\n[1 uno] [2 dos] [4 uno] [5 dos] \n"
 },
 {
  "id": "e_menu_contador",
  "grupo": "Ejemplos",
  "nombre": "menu_contador.c",
  "codigo": "#include <stdio.h>\n\nint main() {\n    int contador = 0;\n    int opcion;\n\n    do {\n        printf(\"\\n=== MENU DEL CONTADOR ===\\n\");\n        printf(\"Valor actual: %d\\n\", contador);\n        printf(\"1. Incrementar (+1)\\n\");\n        printf(\"2. Decrementar (-1)\\n\");\n        printf(\"3. Reiniciar a 0\\n\");\n        printf(\"4. Salir\\n\");\n        printf(\"Elige una opcion: \");\n\n        // Validar que la entrada sea un numero entero\n        if (scanf(\"%d\", &opcion) != 1) {\n            printf(\"Entrada invalida. Por favor ingresa un numero.\\n\");\n            while (getchar() != '\\n'); // Limpiar el buffer\n            continue;\n        }\n\n        switch (opcion) {\n            case 1:\n                contador++;\n                printf(\"Contador incrementado.\\n\");\n                break;\n            case 2:\n                contador--;\n                printf(\"Contador decrementado.\\n\");\n                break;\n            case 3:\n                contador = 0;\n                printf(\"Contador reiniciado.\\n\");\n                break;\n            case 4:\n                printf(\"Saliendo del programa...\\n\");\n                break;\n            default:\n                printf(\"Opcion no valida. Intenta de nuevo.\\n\");\n        }\n    } while (opcion != 4);\n\n    return 0;\n}\n",
  "entrada": "1\n1\nabc\n2\n7\n3\n4\n",
  "salida": "\n=== MENU DEL CONTADOR ===\nValor actual: 0\n1. Incrementar (+1)\n2. Decrementar (-1)\n3. Reiniciar a 0\n4. Salir\nElige una opcion: 1\nContador incrementado.\n\n=== MENU DEL CONTADOR ===\nValor actual: 1\n1. Incrementar (+1)\n2. Decrementar (-1)\n3. Reiniciar a 0\n4. Salir\nElige una opcion: 1\nContador incrementado.\n\n=== MENU DEL CONTADOR ===\nValor actual: 2\n1. Incrementar (+1)\n2. Decrementar (-1)\n3. Reiniciar a 0\n4. Salir\nElige una opcion: abc\nEntrada invalida. Por favor ingresa un numero.\n\n=== MENU DEL CONTADOR ===\nValor actual: 2\n1. Incrementar (+1)\n2. Decrementar (-1)\n3. Reiniciar a 0\n4. Salir\nElige una opcion: 2\nContador decrementado.\n\n=== MENU DEL CONTADOR ===\nValor actual: 1\n1. Incrementar (+1)\n2. Decrementar (-1)\n3. Reiniciar a 0\n4. Salir\nElige una opcion: 7\nOpcion no valida. Intenta de nuevo.\n\n=== MENU DEL CONTADOR ===\nValor actual: 1\n1. Incrementar (+1)\n2. Decrementar (-1)\n3. Reiniciar a 0\n4. Salir\nElige una opcion: 3\nContador reiniciado.\n\n=== MENU DEL CONTADOR ===\nValor actual: 0\n1. Incrementar (+1)\n2. Decrementar (-1)\n3. Reiniciar a 0\n4. Salir\nElige una opcion: 4\nSaliendo del programa...\n"
 },
 {
  "id": "e_entrada",
  "grupo": "Ejemplos",
  "nombre": "entrada.c",
  "codigo": "#include <stdio.h>\n#define MAX 5\n#define LIMITE (MAX * 2)\n\n/* Lectura con scanf (%d %c %s), getchar, #define, operador ?: y acentos */\n\nint maximo(int a, int b) {\n    return a > b ? a : b;\n}\n\nint main() {\n    char nombre[16];\n    char inicial;\n    int numeros[MAX];\n    int i, n, mayor;\n\n    printf(\"¿Cómo te llamas? \");\n    scanf(\"%s\", nombre);\n    printf(\"Hola, %s. \", nombre);\n\n    printf(\"¿Cuántos números (1-%d)? \", MAX);\n    if (scanf(\"%d\", &n) != 1 || n < 1 || n > MAX) {\n        puts(\"Cantidad inválida.\");\n        return 1;\n    }\n    for (i = 0; i < n; i++) {\n        printf(\"Número %d: \", i + 1);\n        scanf(\"%d\", &numeros[i]);\n    }\n    mayor = numeros[0];\n    for (i = 1; i < n; i++)\n        mayor = maximo(mayor, numeros[i]);\n    printf(\"El mayor es %d (%s %d)\\n\", mayor, mayor > LIMITE ? \"mayor que\" : \"hasta\", LIMITE);\n\n    while (getchar() != '\\n');          // descartar el resto de la línea\n    printf(\"Escribe una letra: \");\n    scanf(\"%c\", &inicial);\n    printf(\"Letra '%c' = código %d, %s\\n\", inicial, inicial,\n           inicial >= 'a' && inicial <= 'z' ? \"minúscula\" : \"no minúscula\");\n    return 0;\n}\n",
  "entrada": "Ana\n3\n4 17 9\nxyz\n",
  "salida": "¿Cómo te llamas? Ana\nHola, Ana. ¿Cuántos números (1-5)? 3\nNúmero 1: 4 17 9\nNúmero 2: Número 3: El mayor es 17 (mayor que 10)\nEscribe una letra: xyz\nLetra 'x' = código 120, minúscula\n"
 },
 {
  "id": "e_error_lexico",
  "grupo": "Ejemplos",
  "nombre": "error_lexico.c",
  "codigo": "int main() {\n    int x = 5;\n    int y = x @ 3;   // '@' no pertenece a C\n    return 0;\n}\n",
  "error": "carácter no reconocido '@'"
 },
 {
  "id": "e_error_sintactico",
  "grupo": "Ejemplos",
  "nombre": "error_sintactico.c",
  "codigo": "int main() {\n    int x = 5;\n    if (x > 3 {          // falta ')'\n        x = 1;\n    }\n    return 0;\n}\n",
  "error": "se esperaba ')'"
 },
 {
  "id": "e_error_semantico",
  "grupo": "Ejemplos",
  "nombre": "error_semantico.c",
  "codigo": "int g = 3;\nint h = g + 1;              // inicializador global no constante\n\nint suma(int a, int b) {\n    return a + b;\n}\n\nvoid saludar() {\n    return 5;               // void no devuelve valor\n}\n\nint main() {\n    int x = 10;\n    int x = 3;              // redeclaración\n    int arr[4];\n    int arr2[2] = {1, 2, 3};// demasiados inicializadores\n    y = 4;                  // 'y' no declarada\n    arr = 5;                // no se puede asignar a un arreglo\n    x = arr + 1;            // arreglo usado como valor\n    5 = x;                  // lado izquierdo no asignable\n    x = suma(1);            // faltan argumentos\n    x = resta(4, 2);        // función no declarada\n    printf(\"%d %d\\n\", x);   // faltan valores para printf\n    break;                  // break fuera de un bucle\n    x = saludar() + 1;      // void usado como valor\n    return x;\n}\n",
  "error": "inicializador de 'h' debe ser constante"
 },
 {
  "id": "x_punteros_aritmetica",
  "grupo": "Pruebas extra",
  "nombre": "punteros_aritmetica",
  "codigo": "#include <stdio.h>\nint main() {\n    int a[5] = {10, 20, 30, 40, 50};\n    int *p = a, *q = &a[4];\n    printf(\"%d %d %d\\n\", *p, *(p + 2), q[-1]);\n    printf(\"distancia: %d\\n\", (int)(q - p));\n    p++; *p += 5;\n    printf(\"%d %d\\n\", a[1], *p);\n    for (int *r = a; r < a + 5; r++) printf(\"%d \", *r);\n    printf(\"\\n\");\n    char s[] = \"hola\";\n    char *c = s;\n    while (*c) { *c = *c - 32; c++; }\n    printf(\"%s %d\\n\", s, (int)(c - s));\n    return 0;\n}\n",
  "salida": "10 30 40\ndistancia: 4\n25 25\n10 25 30 40 50 \nHOLA 4\n"
 },
 {
  "id": "x_structs",
  "grupo": "Pruebas extra",
  "nombre": "structs",
  "codigo": "#include <stdio.h>\n#include <string.h>\ntypedef struct { int x, y; } Punto;\nstruct Rect { Punto a, b; char nombre[12]; };\nPunto mover(Punto p, int dx, int dy) { p.x += dx; p.y += dy; return p; }\nint area(const struct Rect *r) { return (r->b.x - r->a.x) * (r->b.y - r->a.y); }\nint main() {\n    struct Rect r = {{1, 2}, {6, 10}, \"caja\"};\n    Punto p = mover(r.a, 3, 4);\n    printf(\"%s: area %d\\n\", r.nombre, area(&r));\n    printf(\"p = (%d, %d), a = (%d, %d)\\n\", p.x, p.y, r.a.x, r.a.y);\n    struct Rect copia = r;\n    copia.a = p;\n    strcpy(copia.nombre, \"otra\");\n    printf(\"%s %d / %s %d\\n\", r.nombre, area(&r), copia.nombre, area(&copia));\n    printf(\"sizeof: %d %d\\n\", (int)sizeof(Punto), (int)sizeof(struct Rect));\n    Punto pts[3] = {{1, 1}, {2, 4}, {3, 9}};\n    int suma = 0;\n    for (int i = 0; i < 3; i++) suma += pts[i].y;\n    printf(\"suma y = %d\\n\", suma);\n    return 0;\n}\n",
  "salida": "caja: area 40\np = (4, 6), a = (1, 2)\ncaja 40 / otra 8\nsizeof: 8 28\nsuma y = 14\n"
 },
 {
  "id": "x_funciones_puntero",
  "grupo": "Pruebas extra",
  "nombre": "funciones_puntero",
  "codigo": "#include <stdio.h>\nint suma(int a, int b) { return a + b; }\nint resta(int a, int b) { return a - b; }\nint mult(int a, int b) { return a * b; }\nint aplicar(int (*f)(int, int), int x, int y) { return f(x, y); }\nvoid ordenar(int *v, int n, int (*cmp)(int, int)) {\n    for (int i = 0; i < n - 1; i++)\n        for (int j = 0; j < n - 1 - i; j++)\n            if (cmp(v[j], v[j + 1]) > 0) { int t = v[j]; v[j] = v[j + 1]; v[j + 1] = t; }\n}\nint desc(int a, int b) { return b - a; }\nint main() {\n    int (*ops[3])(int, int) = {suma, resta, mult};\n    const char *nombres[] = {\"suma\", \"resta\", \"mult\"};\n    for (int i = 0; i < 3; i++) printf(\"%s(7, 3) = %d\\n\", nombres[i], aplicar(ops[i], 7, 3));\n    int v[5] = {3, 1, 4, 1, 5};\n    ordenar(v, 5, desc);\n    for (int i = 0; i < 5; i++) printf(\"%d \", v[i]);\n    printf(\"\\n\");\n    return 0;\n}\n",
  "salida": "suma(7, 3) = 10\nresta(7, 3) = 4\nmult(7, 3) = 21\n5 4 3 1 1 \n"
 },
 {
  "id": "x_malloc_lista",
  "grupo": "Pruebas extra",
  "nombre": "malloc_lista",
  "codigo": "#include <stdio.h>\n#include <stdlib.h>\ntypedef struct Nodo { int valor; struct Nodo *sig; } Nodo;\nNodo *agregar(Nodo *cabeza, int v) {\n    Nodo *n = malloc(sizeof(Nodo));\n    n->valor = v; n->sig = cabeza;\n    return n;\n}\nint main() {\n    Nodo *lista = NULL;\n    for (int i = 1; i <= 5; i++) lista = agregar(lista, i * i);\n    int total = 0;\n    for (Nodo *p = lista; p != NULL; p = p->sig) { printf(\"%d \", p->valor); total += p->valor; }\n    printf(\"\\ntotal = %d\\n\", total);\n    int *v = calloc(4, sizeof(int));\n    v[2] = 7;\n    v = realloc(v, 6 * sizeof(int));\n    v[5] = 9;\n    printf(\"%d %d %d %d\\n\", v[0], v[2], v[4], v[5]);\n    free(v);\n    return 0;\n}\n",
  "salida": "25 16 9 4 1 \ntotal = 55\n0 7 0 9\n"
 },
 {
  "id": "x_matrices",
  "grupo": "Pruebas extra",
  "nombre": "matrices",
  "codigo": "#include <stdio.h>\n#define N 3\nvoid imprimir(int m[][N], int filas) {\n    for (int i = 0; i < filas; i++) {\n        for (int j = 0; j < N; j++) printf(\"%3d\", m[i][j]);\n        printf(\"\\n\");\n    }\n}\nint main() {\n    int a[N][N] = {{1, 2, 3}, {4, 5, 6}, {7, 8, 9}};\n    int t[N][N];\n    for (int i = 0; i < N; i++)\n        for (int j = 0; j < N; j++) t[j][i] = a[i][j] * 2;\n    imprimir(t, N);\n    int suma = 0;\n    for (int i = 0; i < N; i++) suma += a[i][i];\n    printf(\"traza = %d, sizeof = %d\\n\", suma, (int)sizeof(a));\n    int *p = &a[0][0];\n    printf(\"a[1][2] = %d = %d\\n\", a[1][2], p[1 * N + 2]);\n    return 0;\n}\n",
  "salida": "  2  8 14\n  4 10 16\n  6 12 18\ntraza = 15, sizeof = 36\na[1][2] = 6 = 6\n"
 },
 {
  "id": "x_printf_formatos",
  "grupo": "Pruebas extra",
  "nombre": "printf_formatos",
  "codigo": "#include <stdio.h>\nint main() {\n    int n = 42, neg = -7;\n    printf(\"[%5d] [%-5d] [%05d] [%+d] [% d]\\n\", n, n, n, n, n);\n    printf(\"[%x] [%X] [%o] [%#x] [%08X]\\n\", 255, 255, 8, 255, 3054);\n    printf(\"[%u] [%d] [%5.3d]\\n\", 4294967295u, neg, 7);\n    printf(\"[%s] [%8s] [%-8s] [%.3s]\\n\", \"hola\", \"hola\", \"hola\", \"hola\");\n    printf(\"[%c] [%3c] [%-3c] [%%]\\n\", 'A', 'B', 'C');\n    return 0;\n}\n",
  "salida": "[   42] [42   ] [00042] [+42] [ 42]\n[ff] [FF] [10] [0xff] [00000BEE]\n[4294967295] [-7] [  007]\n[hola] [    hola] [hola    ] [hol]\n[A] [  B] [C  ] [%]\n"
 },
 {
  "id": "x_unsigned_y_tamanos",
  "grupo": "Pruebas extra",
  "nombre": "unsigned_y_tamanos",
  "codigo": "#include <stdio.h>\nint main() {\n    unsigned int u = 3000000000u;\n    int s = -1;\n    printf(\"%u %u\\n\", u / 3, u % 7);\n    printf(\"%d\\n\", (unsigned)s > 10u);\n    printf(\"%u\\n\", (unsigned)s >> 28);\n    printf(\"%d\\n\", s >> 28);\n    unsigned char c = 250;\n    c += 10;\n    signed char sc = 127;\n    sc++;\n    printf(\"%d %d\\n\", c, sc);\n    short sh = 40000;\n    unsigned short us = 70000;\n    printf(\"%d %d\\n\", sh, us);\n    long l = 123456789L;\n    printf(\"%ld %d\\n\", l * 10, (int)sizeof(long));\n    return 0;\n}\n",
  "salida": "1000000000 4\n1\n15\n-1\n4 -128\n-25536 4464\n1234567890 4\n"
 },
 {
  "id": "x_static_enum_macros",
  "grupo": "Pruebas extra",
  "nombre": "static_enum_macros",
  "codigo": "#include <stdio.h>\n#define CUADRADO(x) ((x) * (x))\n#define MAX(a, b) ((a) > (b) ? (a) : (b))\n#define DEBUG 1\nenum Color { ROJO, VERDE = 5, AZUL };\nint siguiente(void) { static int n = 10; return n++; }\nint main() {\n    printf(\"%d %d\\n\", CUADRADO(3 + 1), MAX(4, 9));\n#if DEBUG && defined(MAX)\n    printf(\"debug activo\\n\");\n#else\n    printf(\"sin debug\\n\");\n#endif\n#ifndef NO_DEFINIDO\n    printf(\"NO_DEFINIDO no existe\\n\");\n#endif\n    printf(\"%d %d %d\\n\", ROJO, VERDE, AZUL);\n    enum Color c = AZUL;\n    switch (c) { case VERDE: printf(\"verde\\n\"); break; case AZUL: printf(\"azul\\n\"); break; default: break; }\n    int a = siguiente(), b = siguiente(), d = siguiente();\n    printf(\"%d %d %d\\n\", a, b, d);\n    return 0;\n}\n",
  "salida": "16 9\ndebug activo\nNO_DEFINIDO no existe\n0 5 6\nazul\n10 11 12\n"
 },
 {
  "id": "x_cadenas_biblioteca",
  "grupo": "Pruebas extra",
  "nombre": "cadenas_biblioteca",
  "codigo": "#include <stdio.h>\n#include <string.h>\n#include <ctype.h>\n#include <stdlib.h>\nint main() {\n    char a[40] = \"Hola\";\n    char b[] = \" Mundo\";\n    strcat(a, b);\n    printf(\"%s (%d)\\n\", a, (int)strlen(a));\n    char c[40];\n    strcpy(c, a);\n    c[0] = tolower(c[0]);\n    printf(\"%s %d %d\\n\", c, strcmp(a, c) < 0, strncmp(a, \"Hola\", 4));\n    int letras = 0, digitos = 0;\n    const char *t = \"abc 123 X!\";\n    for (int i = 0; t[i]; i++) { if (isalpha(t[i])) letras++; if (isdigit(t[i])) digitos++; }\n    printf(\"%d letras, %d digitos\\n\", letras, digitos);\n    printf(\"%d %d\\n\", atoi(\"  -345xyz\"), abs(-12));\n    char *p = strchr(a, 'M');\n    printf(\"%s\\n\", p ? p : \"no\");\n    return 0;\n}\n",
  "salida": "Hola Mundo (10)\nhola Mundo 1 0\n4 letras, 3 digitos\n-345 12\nMundo\n"
 },
 {
  "id": "x_recursion_globales",
  "grupo": "Pruebas extra",
  "nombre": "recursion_globales",
  "codigo": "#include <stdio.h>\nint memo[50];\nint llamadas = 0;\nconst char *mensaje = \"fin\";\nlong fib(int n) {\n    llamadas++;\n    if (n < 2) return n;\n    if (memo[n]) return memo[n];\n    return memo[n] = fib(n - 1) + fib(n - 2);\n}\nint ackermann(int m, int n) {\n    if (m == 0) return n + 1;\n    if (n == 0) return ackermann(m - 1, 1);\n    return ackermann(m - 1, ackermann(m, n - 1));\n}\nint main() {\n    long r = fib(40);\n    printf(\"fib(40) = %ld, llamadas = %d\\n\", r, llamadas);\n    printf(\"ackermann(2, 3) = %d\\n\", ackermann(2, 3));\n    printf(\"%s\\n\", mensaje);\n    return 0;\n}\n",
  "salida": "fib(40) = 102334155, llamadas = 79\nackermann(2, 3) = 9\nfin\n"
 },
 {
  "id": "x_campos_de_bits",
  "grupo": "Pruebas extra",
  "nombre": "campos_de_bits",
  "codigo": "#include <stdio.h>\nstruct Registro {\n    unsigned int modo : 3;\n    unsigned int listo : 1;\n    int ajuste : 4;\n    unsigned int : 0;\n    unsigned int cuenta : 8;\n};\nstruct Registro global = {5, 1, -3, 200};\nint main() {\n    struct Registro r = {2, 0, 7, 10};\n    printf(\"%u %u %d %u\\n\", r.modo, r.listo, r.ajuste, r.cuenta);\n    r.modo = 9;            /* se recorta a 3 bits: 1 */\n    r.ajuste = -8;\n    r.listo++;\n    r.cuenta += 250;       /* 260 -> 4 */\n    printf(\"%u %u %d %u\\n\", r.modo, r.listo, r.ajuste, r.cuenta);\n    printf(\"%u %u %d %u %d\\n\", global.modo, global.listo, global.ajuste, global.cuenta, (int)sizeof(struct Registro));\n    global.ajuste++;\n    struct Registro *p = &r;\n    p->modo = p->modo + 6;\n    printf(\"%d %u\\n\", global.ajuste, p->modo);\n    return 0;\n}\n",
  "salida": "2 0 7 10\n1 1 -8 4\n5 1 -3 200 8\n-2 7\n"
 },
 {
  "id": "x_archivos",
  "grupo": "Pruebas extra",
  "nombre": "archivos",
  "codigo": "#include <stdio.h>\nint main() {\n    FILE *f = fopen(\"datos.txt\", \"w\");\n    if (f == NULL) { printf(\"no se pudo abrir\\n\"); return 1; }\n    for (int i = 1; i <= 3; i++) fprintf(f, \"linea %d: %d\\n\", i, i * i);\n    fclose(f);\n    char buf[64];\n    int n = 0;\n    f = fopen(\"datos.txt\", \"r\");\n    while (fgets(buf, sizeof(buf), f) != NULL) { n++; printf(\"> %s\", buf); }\n    fclose(f);\n    printf(\"%d lineas\\n\", n);\n    FILE *g = fopen(\"no_existe.txt\", \"r\");\n    printf(\"%s\\n\", g == NULL ? \"no existe\" : \"existe\");\n    return 0;\n}\n",
  "salida": "> linea 1: 1\n> linea 2: 4\n> linea 3: 9\n3 lineas\nno existe\n"
 },
 {
  "id": "err_void_desreferencia",
  "grupo": "Errores esperados",
  "nombre": "void_desreferencia",
  "codigo": "int main() { void *p = 0; return *p; }",
  "error": "no se puede desreferenciar un void *"
 },
 {
  "id": "err_campo_inexistente",
  "grupo": "Errores esperados",
  "nombre": "campo_inexistente",
  "codigo": "struct P { int x; }; int main() { struct P p; p.x = 1; return p.y; }",
  "error": "no tiene un campo 'y'"
 },
 {
  "id": "err_punto_en_puntero",
  "grupo": "Errores esperados",
  "nombre": "punto_en_puntero",
  "codigo": "struct P { int x; }; int main() { struct P *p = 0; return p.x; }",
  "error": "para un puntero use '->'"
 },
 {
  "id": "err_long_long",
  "grupo": "Errores esperados",
  "nombre": "long_long",
  "codigo": "int main() { long long x = 5; return 0; }",
  "error": "long long"
 },
 {
  "id": "err_bits_demasiado_ancho",
  "grupo": "Errores esperados",
  "nombre": "bits_demasiado_ancho",
  "codigo": "struct F { char a : 9; }; int main() { return 0; }",
  "error": "no cabe en char"
 },
 {
  "id": "err_bits_direccion",
  "grupo": "Errores esperados",
  "nombre": "bits_direccion",
  "codigo": "struct F { int a : 3; }; int main() { struct F f; int *p = &f.a; return 0; }",
  "error": "dirección del campo de bits"
 },
 {
  "id": "err_asignar_arreglo",
  "grupo": "Errores esperados",
  "nombre": "asignar_arreglo",
  "codigo": "int main() { int a[3], b[3]; a = b; return 0; }",
  "error": "no se puede asignar a un arreglo completo"
 },
 {
  "id": "err_funcion_no_declarada",
  "grupo": "Errores esperados",
  "nombre": "funcion_no_declarada",
  "codigo": "int main() { return inventada(3); }",
  "error": "no ha sido declarada"
 },
 {
  "id": "err_tipo_incompleto",
  "grupo": "Errores esperados",
  "nombre": "tipo_incompleto",
  "codigo": "struct X; int main() { struct X x; return 0; }",
  "error": "tipo incompleto"
 },
 {
  "id": "err_macro_argumentos",
  "grupo": "Errores esperados",
  "nombre": "macro_argumentos",
  "codigo": "#define F(a, b) a + b\nint main() { return F(1); }",
  "error": "espera 2 argumento"
 },
 {
  "id": "err_if_sin_endif",
  "grupo": "Errores esperados",
  "nombre": "if_sin_endif",
  "codigo": "#ifdef X\nint main() { return 0; }",
  "error": "sin su #endif"
 },
 {
  "id": "err_break_fuera",
  "grupo": "Errores esperados",
  "nombre": "break_fuera",
  "codigo": "int main() { break; return 0; }",
  "error": "'break' fuera de un bucle o switch"
 },
 {
  "id": "err_printf_long_long",
  "grupo": "Errores esperados",
  "nombre": "printf_long_long",
  "codigo": "int main() { printf(\"%lld\", 1); return 0; }",
  "error": "long long"
 },
 {
  "id": "err_scanf_sin_amp",
  "grupo": "Errores esperados",
  "nombre": "scanf_sin_amp",
  "codigo": "int main() { int x; scanf(\"%d\", x); return x; }",
  "error": "falta '&'"
 },
 {
  "id": "err_variadic_propia",
  "grupo": "Errores esperados",
  "nombre": "variadic_propia",
  "codigo": "int f(int a, ...) { return a; } int main() { return f(1); }",
  "error": "número variable de argumentos"
 },
 {
  "id": "err_float_sin_extension",
  "grupo": "Errores esperados",
  "nombre": "float_sin_extension",
  "codigo": "int main() { float f = 1.5; return (int)f; }",
  "error": "extensiones F y D"
 }
];

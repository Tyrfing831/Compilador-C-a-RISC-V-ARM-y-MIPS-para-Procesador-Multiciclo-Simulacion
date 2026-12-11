/* Ejemplo 03: Sumas y restas simples
 * add y sub entre registros, y addi con inmediato positivo y negativo.
 * Al final: suma = 47, resta = 23, negativo = -23, mas_cien = 147, menos_diez = 37
 * Resultado esperado: main devuelve 70
 */
int a = 35, b = 12;
int suma, resta, negativo, mas_cien, menos_diez;

int main() {
    suma = a + b;              /* add : 47  */
    resta = a - b;             /* sub : 23  */
    negativo = b - a;          /* sub : -23 */
    mas_cien = suma + 100;     /* addi: 147 */
    menos_diez = suma - 10;    /* addi con inmediato negativo: 37 */
    return suma + resta;       /* 47 + 23 = 70 */
}

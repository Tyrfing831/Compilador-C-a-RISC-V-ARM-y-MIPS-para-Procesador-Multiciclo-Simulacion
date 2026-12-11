/* Ejemplo 06: Detector de número par o impar
 * Un número es impar si su bit 0 vale 1: (n & 1) con andi. Sirve también para negativos.
 * paridad[i] = 0 si numeros[i] es par y 1 si es impar.
 * Al final: paridad = {0, 1, 0, 1, 0, 1}, pares = 3, impares = 3, es_impar = 1 (37)
 * Resultado esperado: main devuelve 3
 */
int numeros[6] = {4, 7, 10, 13, 0, -3};
int paridad[6];
int numero = 37;
int es_impar, pares, impares;

int main() {
    int i;
    es_impar = numero & 1;                 /* 37 = ...100101: impar */
    pares = 0; impares = 0;
    for (i = 0; i < 6; i++) {
        paridad[i] = numeros[i] & 1;
        if (paridad[i] == 0) pares++;
        else impares++;
    }
    return pares;                          /* 4, 10 y 0 son pares: 3 */
}

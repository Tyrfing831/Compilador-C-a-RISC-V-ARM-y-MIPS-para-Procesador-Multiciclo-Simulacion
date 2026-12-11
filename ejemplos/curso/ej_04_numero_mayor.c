/* Ejemplo 04: Número mayor de tres enteros
 * Carga tres números (lw) y los compara con if / else (blt, bge).
 * Funciona también con negativos porque la comparación es con signo.
 * Al final: mayor = 42, menor = -5
 * Resultado esperado: main devuelve 42
 */
int a = 17, b = -5, c = 42;
int mayor, menor;

int main() {
    mayor = a;
    if (b > mayor) mayor = b;
    if (c > mayor) mayor = c;

    menor = a;
    if (b < menor) menor = b;
    if (c < menor) menor = c;
    return mayor;              /* 42 */
}

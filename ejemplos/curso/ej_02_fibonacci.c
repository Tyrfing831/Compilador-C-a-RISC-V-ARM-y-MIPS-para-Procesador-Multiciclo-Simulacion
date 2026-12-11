/* Ejemplo 02: Serie de Fibonacci
 * F(0) = 0, F(1) = 1 y F(n+1) = F(n) + F(n-1). Guarda los primeros 12 términos.
 * Al final: fib = {0, 1, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89}
 * Resultado esperado: main devuelve 89
 */
int fib[12];

int main() {
    int anterior = 0, actual = 1, i;
    fib[0] = anterior;
    fib[1] = actual;
    for (i = 2; i < 12; i++) {
        int siguiente = anterior + actual;          /* F(n+1) */
        anterior = actual;
        actual = siguiente;
        fib[i] = actual;
    }
    return actual;                                  /* F(11) = 89 */
}

/* Ejemplo 01: Ordenamiento burbuja
 * Ordena 8 enteros de menor a mayor intercambiando vecinos (lw, sw, blt, bge).
 * Si en una pasada no hubo cambios, el arreglo ya está ordenado y termina antes.
 * Al final: datos = {-17, -4, 0, 3, 8, 15, 29, 42}
 * Resultado esperado: main devuelve 25
 */
int datos[8] = {29, -4, 15, 8, 0, 42, -17, 3};
int pasadas;

int main() {
    int i, n, cambio;
    pasadas = 0;
    for (n = 7; n > 0; n--) {
        cambio = 0;
        for (i = 0; i < n; i++) {
            if (datos[i] > datos[i + 1]) {          /* vecinos en desorden */
                int t = datos[i];
                datos[i] = datos[i + 1];
                datos[i + 1] = t;
                cambio = 1;
            }
        }
        pasadas++;
        if (cambio == 0) break;
    }
    return datos[0] + datos[7];                     /* -17 + 42 = 25 */
}

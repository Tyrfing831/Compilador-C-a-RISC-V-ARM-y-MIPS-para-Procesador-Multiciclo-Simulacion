/* Ejemplo 05: Contador
 * Un contador que sube de 0 a 10 y otro que baja de 10 a 0 (addi, bge, blt).
 * Cada vuelta escribe el valor en memoria (sw) para verlo cambiar en la simulación.
 * Al final: cuenta = 10, regresiva = 0, vueltas = 20
 * Resultado esperado: main devuelve 10
 */
int cuenta, regresiva, vueltas;

int main() {
    vueltas = 0;
    for (cuenta = 0; cuenta < 10; cuenta++)    /* sube: 0, 1, ..., 10 */
        vueltas++;
    for (regresiva = 10; regresiva > 0; regresiva--)   /* baja: 10, 9, ..., 0 */
        vueltas++;
    return cuenta;                             /* 10 */
}

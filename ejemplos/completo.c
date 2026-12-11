#include <stdio.h>

/* Recorre la mayoría de las construcciones que admite el compilador */

int contador = 0;
char mensaje[] = "RISC-V";

int fibonacci(int n);          /* prototipo: se define más abajo */

int mcd(int a, int b) {
    while (b != 0) {
        int t = b;
        b = a % b;
        a = t;
    }
    return a;
}

int es_primo(int n) {
    int d;
    if (n < 2) return 0;
    for (d = 2; d * d <= n; d++)
        if (n % d == 0) return 0;
    return 1;
}

int longitud(char s[]) {
    int n = 0;
    while (s[n] != '\0')
        n++;
    return n;
}

void mayusculas_a_minusculas(char s[]) {
    int i;
    for (i = 0; s[i]; i++)
        if (s[i] >= 'A' && s[i] <= 'Z')
            s[i] += 'a' - 'A';
}

int main() {
    int i, suma = 0;
    int cuadrados[8];
    char letra = 'A';

    /* Aritmética y precedencia */
    printf("2 + 3 * 4 = %d\n", 2 + 3 * 4);
    printf("(2 + 3) * 4 = %d\n", (2 + 3) * 4);
    printf("-17 / 5 = %d, -17 %% 5 = %d\n", -17 / 5, -17 % 5);

    /* Operadores de bits */
    printf("0xF0 | 0x0F = %d, 6 & 3 = %d, 6 ^ 3 = %d\n", 0xF0 | 0x0F, 6 & 3, 6 ^ 3);
    printf("1 << 10 = %d, -64 >> 2 = %d, ~0 = %d\n", 1 << 10, -64 >> 2, ~0);

    /* Arreglos, for, continue */
    for (i = 0; i < 8; i++)
        cuadrados[i] = i * i;
    for (i = 0; i < 8; i++) {
        if (i % 2 == 1) continue;
        suma += cuadrados[i];
    }
    printf("Suma de cuadrados pares: %d\n", suma);

    /* do-while y break */
    i = 0;
    do {
        contador++;
        if (++i == 5) break;
    } while (1);
    printf("contador = %d\n", contador);

    /* Funciones */
    printf("mcd(84, 36) = %d\n", mcd(84, 36));
    printf("fibonacci(15) = %d\n", fibonacci(15));
    printf("Primos < 30:");
    for (i = 0; i < 30; i++)
        if (es_primo(i)) printf(" %d", i);
    putchar('\n');

    /* Caracteres y cadenas */
    printf("mensaje = %s (longitud %d)\n", mensaje, longitud(mensaje));
    mayusculas_a_minusculas(mensaje);
    printf("minusculas = %s\n", mensaje);
    letra += 2;
    printf("letra = %c, codigo = %d\n", letra, letra);

    /* Lógicos con cortocircuito */
    if (contador > 3 && (suma > 1000 || !es_primo(4)))
        printf("Condicion compuesta verdadera\n");

    return contador;
}

int fibonacci(int n) {
    int a = 0, b = 1, k;
    for (k = 0; k < n; k++) {
        int t = a + b;
        a = b;
        b = t;
    }
    return a;
}

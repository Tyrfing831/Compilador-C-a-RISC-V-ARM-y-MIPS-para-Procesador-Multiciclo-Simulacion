#include <stdio.h>
#define MAX 5
#define LIMITE (MAX * 2)

/* Lectura con scanf (%d %c %s), getchar, #define, operador ?: y acentos */

int maximo(int a, int b) {
    return a > b ? a : b;
}

int main() {
    char nombre[16];
    char inicial;
    int numeros[MAX];
    int i, n, mayor;

    printf("¿Cómo te llamas? ");
    scanf("%s", nombre);
    printf("Hola, %s. ", nombre);

    printf("¿Cuántos números (1-%d)? ", MAX);
    if (scanf("%d", &n) != 1 || n < 1 || n > MAX) {
        puts("Cantidad inválida.");
        return 1;
    }
    for (i = 0; i < n; i++) {
        printf("Número %d: ", i + 1);
        scanf("%d", &numeros[i]);
    }
    mayor = numeros[0];
    for (i = 1; i < n; i++)
        mayor = maximo(mayor, numeros[i]);
    printf("El mayor es %d (%s %d)\n", mayor, mayor > LIMITE ? "mayor que" : "hasta", LIMITE);

    while (getchar() != '\n');          // descartar el resto de la línea
    printf("Escribe una letra: ");
    scanf("%c", &inicial);
    printf("Letra '%c' = código %d, %s\n", inicial, inicial,
           inicial >= 'a' && inicial <= 'z' ? "minúscula" : "no minúscula");
    return 0;
}

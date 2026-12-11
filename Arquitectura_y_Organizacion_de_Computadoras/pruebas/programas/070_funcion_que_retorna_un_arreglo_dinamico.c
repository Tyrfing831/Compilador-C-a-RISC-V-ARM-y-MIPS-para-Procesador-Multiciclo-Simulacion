/* 70. Función que retorna un arreglo dinámico */
#include <stdio.h>
#include <stdlib.h>
int* crearRango(int n) {
    int *a = malloc(n * sizeof(int));
    for (int i = 0; i < n; i++) a[i] = i + 1;
    return a;
}
int main() {
    int *r = crearRango(5);
    for (int i = 0; i < 5; i++) printf("%d ", r[i]);
    free(r);
    return 0;
}

/* 65. Matriz dinámica 2D */
#include <stdio.h>
#include <stdlib.h>
int main() {
    int filas = 2, cols = 3;
    int **m = malloc(filas * sizeof(int*));
    for (int i = 0; i < filas; i++) m[i] = calloc(cols, sizeof(int));
    m[1][2] = 99;
    printf("m[1][2] = %d\n", m[1][2]);
    for (int i = 0; i < filas; i++) free(m[i]);
    free(m);
    return 0;
}

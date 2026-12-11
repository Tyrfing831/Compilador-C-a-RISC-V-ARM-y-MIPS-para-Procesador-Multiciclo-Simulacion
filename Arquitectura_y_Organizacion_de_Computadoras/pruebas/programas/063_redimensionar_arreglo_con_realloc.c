/* 63. Redimensionar arreglo con `realloc` */
#include <stdio.h>
#include <stdlib.h>
int main() {
    int *a = malloc(2 * sizeof(int));
    a[0] = 1; a[1] = 2;
    a = realloc(a, 4 * sizeof(int));
    a[2] = 3; a[3] = 4;
    for (int i = 0; i < 4; i++) printf("%d ", a[i]);
    free(a);
    return 0;
}

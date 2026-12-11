/* 62. Inicialización en cero con `calloc` */
#include <stdio.h>
#include <stdlib.h>
int main() {
    int *arr = calloc(4, sizeof(int));
    for (int i = 0; i < 4; i++) printf("%d ", arr[i]);
    printf("\n");
    free(arr);
    return 0;
}

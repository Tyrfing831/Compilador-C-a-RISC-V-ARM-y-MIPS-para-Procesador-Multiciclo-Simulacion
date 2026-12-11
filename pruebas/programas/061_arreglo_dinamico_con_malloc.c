/* 61. Arreglo dinámico con `malloc` */
#include <stdio.h>
#include <stdlib.h>
int main() {
    int n = 5, *arr = malloc(n * sizeof(int));
    if (!arr) return 1;
    for (int i = 0; i < n; i++) arr[i] = (i + 1) * 10;
    for (int i = 0; i < n; i++) printf("%d ", arr[i]);
    free(arr);
    return 0;
}

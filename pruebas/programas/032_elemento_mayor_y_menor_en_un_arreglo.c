/* 32. Elemento mayor y menor en un arreglo */
#include <stdio.h>
int main() {
    int arr[] = {4, 15, 2, 99, -3}, min = arr[0], max = arr[0];
    for (int i = 1; i < 5; i++) {
        if (arr[i] < min) min = arr[i];
        if (arr[i] > max) max = arr[i];
    }
    printf("Min: %d, Max: %d\n", min, max);
    return 0;
}

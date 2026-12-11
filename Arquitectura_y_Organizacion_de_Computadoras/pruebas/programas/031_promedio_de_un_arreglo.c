/* 31. Promedio de un arreglo */
#include <stdio.h>
int main() {
    int arr[] = {10, 20, 30, 40, 50}, suma = 0;
    for (int i = 0; i < 5; i++) suma += arr[i];
    printf("Promedio: %.2f\n", suma / 5.0);
    return 0;
}

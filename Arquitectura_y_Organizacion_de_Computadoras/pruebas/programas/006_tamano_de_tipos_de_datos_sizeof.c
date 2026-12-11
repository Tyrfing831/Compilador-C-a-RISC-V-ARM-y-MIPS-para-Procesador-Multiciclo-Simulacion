/* 6. Tamaño de tipos de datos (`sizeof`) */
#include <stdio.h>
int main() {
    printf("char: %zu bytes\nint: %zu bytes\nfloat: %zu bytes\ndouble: %zu bytes\n",
           sizeof(char), sizeof(int), sizeof(float), sizeof(double));
    return 0;
}

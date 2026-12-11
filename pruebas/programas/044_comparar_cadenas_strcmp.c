/* 44. Comparar cadenas (`strcmp`) */
#include <stdio.h>
#include <string.h>
int main() {
    char a[] = "gato", b[] = "perro";
    int res = strcmp(a, b);
    printf("%s\n", res == 0 ? "Iguales" : (res < 0 ? "a < b" : "a > b"));
    return 0;
}

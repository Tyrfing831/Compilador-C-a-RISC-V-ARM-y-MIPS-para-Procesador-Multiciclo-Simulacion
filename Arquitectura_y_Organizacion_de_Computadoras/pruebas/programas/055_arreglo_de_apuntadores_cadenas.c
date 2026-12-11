/* 55. Arreglo de apuntadores (cadenas) */
#include <stdio.h>
int main() {
    const char *frutas[] = {"Manzana", "Pera", "Uva"};
    for (int i = 0; i < 3; i++) printf("%s\n", frutas[i]);
    return 0;
}

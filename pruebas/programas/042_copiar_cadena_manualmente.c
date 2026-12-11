/* 42. Copiar cadena manualmente */
#include <stdio.h>
int main() {
    char orig[] = "Hola", dest[20];
    int i = 0;
    while ((dest[i] = orig[i]) != '\0') i++;
    printf("Copia: %s\n", dest);
    return 0;
}

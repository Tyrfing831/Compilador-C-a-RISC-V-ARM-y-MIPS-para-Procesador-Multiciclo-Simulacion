/* 43. Concatenar cadenas (`strcat`) */
#include <stdio.h>
#include <string.h>
int main() {
    char s1[30] = "Hola ", s2[] = "Mundo";
    strcat(s1, s2);
    printf("%s\n", s1);
    return 0;
}

/* 41. Longitud de una cadena sin `strlen` */
#include <stdio.h>
int main() {
    char s[] = "Lenguaje C";
    int len = 0;
    while (s[len] != '\0') len++;
    printf("Longitud: %d\n", len);
    return 0;
}

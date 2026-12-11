/* 47. Convertir cadena a mayúsculas */
#include <stdio.h>
#include <ctype.h>
int main() {
    char s[] = "hola mundo";
    for (int i = 0; s[i]; i++) s[i] = toupper(s[i]);
    printf("%s\n", s);
    return 0;
}

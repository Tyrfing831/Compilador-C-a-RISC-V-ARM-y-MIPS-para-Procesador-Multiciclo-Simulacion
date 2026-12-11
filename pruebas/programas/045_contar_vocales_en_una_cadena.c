/* 45. Contar vocales en una cadena */
#include <stdio.h>
#include <ctype.h>
int main() {
    char s[] = "Programacion en C";
    int v = 0;
    for (int i = 0; s[i]; i++) {
        char c = tolower(s[i]);
        if (c=='a'||c=='e'||c=='i'||c=='o'||c=='u') v++;
    }
    printf("Vocales: %d\n", v);
    return 0;
}

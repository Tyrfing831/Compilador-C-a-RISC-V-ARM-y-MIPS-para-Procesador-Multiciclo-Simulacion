/* 49. Contar palabras en una frase */
#include <stdio.h>
int main() {
    char s[] = "Aprender C es muy util";
    int palabras = 0, enPalabra = 0;
    for (int i = 0; s[i]; i++) {
        if (s[i] != ' ' && !enPalabra) { enPalabra = 1; palabras++; }
        else if (s[i] == ' ') enPalabra = 0;
    }
    printf("Palabras: %d\n", palabras);
    return 0;
}

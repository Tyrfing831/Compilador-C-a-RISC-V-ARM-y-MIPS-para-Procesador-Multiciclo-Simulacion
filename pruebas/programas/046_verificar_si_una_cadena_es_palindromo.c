/* 46. Verificar si una cadena es palíndromo */
#include <stdio.h>
#include <string.h>
int main() {
    char s[] = "reconocer";
    int n = strlen(s), pal = 1;
    for (int i = 0; i < n / 2; i++)
        if (s[i] != s[n - 1 - i]) { pal = 0; break; }
    printf("%s\n", pal ? "Es palindromo" : "No es palindromo");
    return 0;
}

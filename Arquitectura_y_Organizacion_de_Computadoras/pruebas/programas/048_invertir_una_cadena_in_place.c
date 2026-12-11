/* 48. Invertir una cadena in-place */
#include <stdio.h>
#include <string.h>
int main() {
    char s[] = "Computadora";
    int i = 0, j = strlen(s) - 1;
    while (i < j) { char t = s[i]; s[i++] = s[j]; s[j--] = t; }
    printf("%s\n", s);
    return 0;
}

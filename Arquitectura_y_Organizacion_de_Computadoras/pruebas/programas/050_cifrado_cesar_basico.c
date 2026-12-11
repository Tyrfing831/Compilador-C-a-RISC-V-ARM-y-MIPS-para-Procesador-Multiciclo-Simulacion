/* 50. Cifrado César básico */
#include <stdio.h>
int main() {
    char s[] = "hola";
    int desp = 3;
    for (int i = 0; s[i]; i++)
        if (s[i] >= 'a' && s[i] <= 'z') s[i] = ((s[i] - 'a' + desp) % 26) + 'a';
    printf("Cifrado: %s\n", s);
    return 0;
}

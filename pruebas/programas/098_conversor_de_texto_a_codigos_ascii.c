/* 98. Conversor de texto a códigos ASCII */
#include <stdio.h>
int main() {
    char s[] = "ABC";
    for (int i = 0; s[i]; i++) printf("%c -> %d\n", s[i], s[i]);
    return 0;
}

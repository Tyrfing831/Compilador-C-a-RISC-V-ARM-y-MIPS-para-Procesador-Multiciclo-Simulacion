/* 8. Operadores bit a bit */
#include <stdio.h>
int main() {
    unsigned int a = 6, b = 3; // 110 y 011
    printf("AND: %u, OR: %u, XOR: %u, <<1: %u, >>1: %u\n", a&b, a|b, a^b, a<<1, a>>1);
    return 0;
}

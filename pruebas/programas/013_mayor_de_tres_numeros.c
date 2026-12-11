/* 13. Mayor de tres números */
#include <stdio.h>
int main() {
    int a = 12, b = 45, c = 23, mayor = a;
    if (b > mayor) mayor = b;
    if (c > mayor) mayor = c;
    printf("Mayor: %d\n", mayor);
    return 0;
}

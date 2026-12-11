/* 91. Macros con parámetros (`#define`) */
#include <stdio.h>
#define MAX(a, b) ((a) > (b) ? (a) : (b))
int main() {
    printf("Mayor: %d\n", MAX(14, 27));
    return 0;
}

/* 77. `union` (memoria compartida) */
#include <stdio.h>
union Valor { int i; float f; };
int main() {
    union Valor v;
    v.i = 10; printf("int: %d\n", v.i);
    v.f = 2.5; printf("float: %.1f\n", v.f);
    return 0;
}

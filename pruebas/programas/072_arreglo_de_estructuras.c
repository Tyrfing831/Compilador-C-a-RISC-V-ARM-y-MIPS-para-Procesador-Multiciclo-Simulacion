/* 72. Arreglo de estructuras */
#include <stdio.h>
struct Punto { int x, y; };
int main() {
    struct Punto pts[2] = {{1, 2}, {3, 4}};
    for (int i = 0; i < 2; i++) printf("(%d, %d)\n", pts[i].x, pts[i].y);
    return 0;
}

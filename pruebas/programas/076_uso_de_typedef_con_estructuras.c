/* 76. Uso de `typedef` con estructuras */
#include <stdio.h>
typedef struct { float x, y; } Vector2D;
int main() {
    Vector2D v = {3.5, -1.2};
    printf("(%.1f, %.1f)\n", v.x, v.y);
    return 0;
}

/* 14. Menú con `switch` (días de la semana) */
#include <stdio.h>
int main() {
    int dia = 3;
    switch (dia) {
        case 1: printf("Lunes\n"); break;
        case 2: printf("Martes\n"); break;
        case 3: printf("Miercoles\n"); break;
        default: printf("Otro dia\n");
    }
    return 0;
}

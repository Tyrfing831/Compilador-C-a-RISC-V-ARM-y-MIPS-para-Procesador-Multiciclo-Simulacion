/* 71. `struct` básica */
#include <stdio.h>
struct Estudiante { char nombre[30]; int edad; };
int main() {
    struct Estudiante e = {"Ana", 21};
    printf("%s tiene %d anios\n", e.nombre, e.edad);
    return 0;
}

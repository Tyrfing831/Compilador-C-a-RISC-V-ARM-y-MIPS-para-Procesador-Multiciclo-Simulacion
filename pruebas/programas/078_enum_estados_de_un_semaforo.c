/* 78. `enum` (estados de un semáforo) */
#include <stdio.h>
enum Semaforo { ROJO, AMARILLO, VERDE };
int main() {
    enum Semaforo estado = VERDE;
    if (estado == VERDE) printf("Avanzar\n");
    return 0;
}

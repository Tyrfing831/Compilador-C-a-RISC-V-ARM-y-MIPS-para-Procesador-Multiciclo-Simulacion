/* 73. Estructuras anidadas */
#include <stdio.h>
struct Fecha { int d, m, a; };
struct Evento { char titulo[20]; struct Fecha f; };
int main() {
    struct Evento ev = {"Examen", {15, 6, 2026}};
    printf("%s: %02d/%02d/%d\n", ev.titulo, ev.f.d, ev.f.m, ev.f.a);
    return 0;
}

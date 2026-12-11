/* 100. Mini agenda de contactos en memoria */
#include <stdio.h>
#include <string.h>
typedef struct { char nombre[30], tel[15]; } Contacto;
int main() {
    Contacto agenda[10];
    int total = 0;
    strcpy(agenda[total].nombre, "Carlos");
    strcpy(agenda[total++].tel, "555-1234");
    for (int i = 0; i < total; i++)
        printf("%d. %s - %s\n", i + 1, agenda[i].nombre, agenda[i].tel);
    return 0;
}

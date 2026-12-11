#include <stdio.h>

/* switch-case: selección múltiple, casos agrupados, caída (fall-through) y default */

int dias_del_mes(int mes) {
    switch (mes) {
        case 2:
            return 28;
        case 4: case 6: case 9: case 11:
            return 30;
        default:
            return 31;
    }
}

int calcular(char op, int a, int b) {
    int r;
    switch (op) {
        case '+': r = a + b; break;
        case '-': r = a - b; break;
        case '*': r = a * b; break;
        case '/':
            if (b == 0) {
                printf("division entre cero\n");
                return 0;
            }
            r = a / b;
            break;
        default:
            printf("operador desconocido: %c\n", op);
            r = 0;
    }
    return r;
}

int main() {
    int mes, total = 0, i;
    char ops[5] = {'+', '-', '*', '/', '?'};

    for (mes = 1; mes <= 12; mes++)
        total += dias_del_mes(mes);
    printf("Dias del anio: %d\n", total);

    for (i = 0; i < 5; i++)
        printf("17 %c 5 = %d\n", ops[i], calcular(ops[i], 17, 5));

    /* Sin break, la ejecución cae al caso siguiente */
    for (i = 0; i < 4; i++) {
        switch (i) {
            case 3: printf("3 ");
            case 2: printf("2 ");
            case 1: printf("1 ");
            default: printf("despegue\n");
        }
    }

    /* continue dentro de un switch avanza el bucle que lo contiene */
    for (i = 0; i < 6; i++) {
        switch (i % 3) {
            case 0: continue;
            case 1: printf("[%d uno]", i); break;
            default: printf("[%d dos]", i);
        }
        printf(" ");
    }
    putchar('\n');
    return 0;
}

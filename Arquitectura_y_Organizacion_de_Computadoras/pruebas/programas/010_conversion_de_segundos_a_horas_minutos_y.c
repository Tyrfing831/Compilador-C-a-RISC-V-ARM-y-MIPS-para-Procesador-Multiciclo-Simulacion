/* 10. Conversión de segundos a horas, minutos y segundos */
#include <stdio.h>
int main() {
    int seg = 3665;
    int h = seg / 3600, m = (seg % 3600) / 60, s = seg % 60;
    printf("%02d:%02d:%02d\n", h, m, s);
    return 0;
}

"""
Pruebas adicionales: programas que ejercitan a fondo cada parte del compilador
y casos que deben producir un error con un mensaje concreto.
"""

EXTRA = {
    "punteros_aritmetica": {
        "codigo": r'''#include <stdio.h>
int main() {
    int a[5] = {10, 20, 30, 40, 50};
    int *p = a, *q = &a[4];
    printf("%d %d %d\n", *p, *(p + 2), q[-1]);
    printf("distancia: %d\n", (int)(q - p));
    p++; *p += 5;
    printf("%d %d\n", a[1], *p);
    for (int *r = a; r < a + 5; r++) printf("%d ", *r);
    printf("\n");
    char s[] = "hola";
    char *c = s;
    while (*c) { *c = *c - 32; c++; }
    printf("%s %d\n", s, (int)(c - s));
    return 0;
}
''', "salida": "10 30 40\ndistancia: 4\n25 25\n10 25 30 40 50 \nHOLA 4\n"},

    "structs": {
        "codigo": r'''#include <stdio.h>
#include <string.h>
typedef struct { int x, y; } Punto;
struct Rect { Punto a, b; char nombre[12]; };
Punto mover(Punto p, int dx, int dy) { p.x += dx; p.y += dy; return p; }
int area(const struct Rect *r) { return (r->b.x - r->a.x) * (r->b.y - r->a.y); }
int main() {
    struct Rect r = {{1, 2}, {6, 10}, "caja"};
    Punto p = mover(r.a, 3, 4);
    printf("%s: area %d\n", r.nombre, area(&r));
    printf("p = (%d, %d), a = (%d, %d)\n", p.x, p.y, r.a.x, r.a.y);
    struct Rect copia = r;
    copia.a = p;
    strcpy(copia.nombre, "otra");
    printf("%s %d / %s %d\n", r.nombre, area(&r), copia.nombre, area(&copia));
    printf("sizeof: %d %d\n", (int)sizeof(Punto), (int)sizeof(struct Rect));
    Punto pts[3] = {{1, 1}, {2, 4}, {3, 9}};
    int suma = 0;
    for (int i = 0; i < 3; i++) suma += pts[i].y;
    printf("suma y = %d\n", suma);
    return 0;
}
''', "salida": "caja: area 40\np = (4, 6), a = (1, 2)\ncaja 40 / otra 8\nsizeof: 8 28\nsuma y = 14\n"},

    "funciones_puntero": {
        "codigo": r'''#include <stdio.h>
int suma(int a, int b) { return a + b; }
int resta(int a, int b) { return a - b; }
int mult(int a, int b) { return a * b; }
int aplicar(int (*f)(int, int), int x, int y) { return f(x, y); }
void ordenar(int *v, int n, int (*cmp)(int, int)) {
    for (int i = 0; i < n - 1; i++)
        for (int j = 0; j < n - 1 - i; j++)
            if (cmp(v[j], v[j + 1]) > 0) { int t = v[j]; v[j] = v[j + 1]; v[j + 1] = t; }
}
int desc(int a, int b) { return b - a; }
int main() {
    int (*ops[3])(int, int) = {suma, resta, mult};
    const char *nombres[] = {"suma", "resta", "mult"};
    for (int i = 0; i < 3; i++) printf("%s(7, 3) = %d\n", nombres[i], aplicar(ops[i], 7, 3));
    int v[5] = {3, 1, 4, 1, 5};
    ordenar(v, 5, desc);
    for (int i = 0; i < 5; i++) printf("%d ", v[i]);
    printf("\n");
    return 0;
}
''', "salida": "suma(7, 3) = 10\nresta(7, 3) = 4\nmult(7, 3) = 21\n5 4 3 1 1 \n"},

    "malloc_lista": {
        "codigo": r'''#include <stdio.h>
#include <stdlib.h>
typedef struct Nodo { int valor; struct Nodo *sig; } Nodo;
Nodo *agregar(Nodo *cabeza, int v) {
    Nodo *n = malloc(sizeof(Nodo));
    n->valor = v; n->sig = cabeza;
    return n;
}
int main() {
    Nodo *lista = NULL;
    for (int i = 1; i <= 5; i++) lista = agregar(lista, i * i);
    int total = 0;
    for (Nodo *p = lista; p != NULL; p = p->sig) { printf("%d ", p->valor); total += p->valor; }
    printf("\ntotal = %d\n", total);
    int *v = calloc(4, sizeof(int));
    v[2] = 7;
    v = realloc(v, 6 * sizeof(int));
    v[5] = 9;
    printf("%d %d %d %d\n", v[0], v[2], v[4], v[5]);
    free(v);
    return 0;
}
''', "salida": "25 16 9 4 1 \ntotal = 55\n0 7 0 9\n"},

    "matrices": {
        "codigo": r'''#include <stdio.h>
#define N 3
void imprimir(int m[][N], int filas) {
    for (int i = 0; i < filas; i++) {
        for (int j = 0; j < N; j++) printf("%3d", m[i][j]);
        printf("\n");
    }
}
int main() {
    int a[N][N] = {{1, 2, 3}, {4, 5, 6}, {7, 8, 9}};
    int t[N][N];
    for (int i = 0; i < N; i++)
        for (int j = 0; j < N; j++) t[j][i] = a[i][j] * 2;
    imprimir(t, N);
    int suma = 0;
    for (int i = 0; i < N; i++) suma += a[i][i];
    printf("traza = %d, sizeof = %d\n", suma, (int)sizeof(a));
    int *p = &a[0][0];
    printf("a[1][2] = %d = %d\n", a[1][2], p[1 * N + 2]);
    return 0;
}
''', "salida": "  2  8 14\n  4 10 16\n  6 12 18\ntraza = 15, sizeof = 36\na[1][2] = 6 = 6\n"},

    "printf_formatos": {
        "codigo": r'''#include <stdio.h>
int main() {
    int n = 42, neg = -7;
    printf("[%5d] [%-5d] [%05d] [%+d] [% d]\n", n, n, n, n, n);
    printf("[%x] [%X] [%o] [%#x] [%08X]\n", 255, 255, 8, 255, 3054);
    printf("[%u] [%d] [%5.3d]\n", 4294967295u, neg, 7);
    printf("[%s] [%8s] [%-8s] [%.3s]\n", "hola", "hola", "hola", "hola");
    printf("[%c] [%3c] [%-3c] [%%]\n", 'A', 'B', 'C');
    return 0;
}
''', "salida": "[   42] [42   ] [00042] [+42] [ 42]\n[ff] [FF] [10] [0xff] [00000BEE]\n"
               "[4294967295] [-7] [  007]\n[hola] [    hola] [hola    ] [hol]\n[A] [  B] [C  ] [%]\n"},

    "unsigned_y_tamanos": {
        "codigo": r'''#include <stdio.h>
int main() {
    unsigned int u = 3000000000u;
    int s = -1;
    printf("%u %u\n", u / 3, u % 7);
    printf("%d\n", (unsigned)s > 10u);
    printf("%u\n", (unsigned)s >> 28);
    printf("%d\n", s >> 28);
    unsigned char c = 250;
    c += 10;
    signed char sc = 127;
    sc++;
    printf("%d %d\n", c, sc);
    short sh = 40000;
    unsigned short us = 70000;
    printf("%d %d\n", sh, us);
    long l = 123456789L;
    printf("%ld %d\n", l * 10, (int)sizeof(long));
    return 0;
}
''', "salida": "1000000000 4\n1\n15\n-1\n4 -128\n-25536 4464\n1234567890 4\n"},

    "static_enum_macros": {
        "codigo": r'''#include <stdio.h>
#define CUADRADO(x) ((x) * (x))
#define MAX(a, b) ((a) > (b) ? (a) : (b))
#define DEBUG 1
enum Color { ROJO, VERDE = 5, AZUL };
int siguiente(void) { static int n = 10; return n++; }
int main() {
    printf("%d %d\n", CUADRADO(3 + 1), MAX(4, 9));
#if DEBUG && defined(MAX)
    printf("debug activo\n");
#else
    printf("sin debug\n");
#endif
#ifndef NO_DEFINIDO
    printf("NO_DEFINIDO no existe\n");
#endif
    printf("%d %d %d\n", ROJO, VERDE, AZUL);
    enum Color c = AZUL;
    switch (c) { case VERDE: printf("verde\n"); break; case AZUL: printf("azul\n"); break; default: break; }
    int a = siguiente(), b = siguiente(), d = siguiente();
    printf("%d %d %d\n", a, b, d);
    return 0;
}
''', "salida": "16 9\ndebug activo\nNO_DEFINIDO no existe\n0 5 6\nazul\n10 11 12\n"},

    "cadenas_biblioteca": {
        "codigo": r'''#include <stdio.h>
#include <string.h>
#include <ctype.h>
#include <stdlib.h>
int main() {
    char a[40] = "Hola";
    char b[] = " Mundo";
    strcat(a, b);
    printf("%s (%d)\n", a, (int)strlen(a));
    char c[40];
    strcpy(c, a);
    c[0] = tolower(c[0]);
    printf("%s %d %d\n", c, strcmp(a, c) < 0, strncmp(a, "Hola", 4));
    int letras = 0, digitos = 0;
    const char *t = "abc 123 X!";
    for (int i = 0; t[i]; i++) { if (isalpha(t[i])) letras++; if (isdigit(t[i])) digitos++; }
    printf("%d letras, %d digitos\n", letras, digitos);
    printf("%d %d\n", atoi("  -345xyz"), abs(-12));
    char *p = strchr(a, 'M');
    printf("%s\n", p ? p : "no");
    return 0;
}
''', "salida": "Hola Mundo (10)\nhola Mundo 1 0\n4 letras, 3 digitos\n-345 12\nMundo\n"},

    "recursion_globales": {
        "codigo": r'''#include <stdio.h>
int memo[50];
int llamadas = 0;
const char *mensaje = "fin";
long fib(int n) {
    llamadas++;
    if (n < 2) return n;
    if (memo[n]) return memo[n];
    return memo[n] = fib(n - 1) + fib(n - 2);
}
int ackermann(int m, int n) {
    if (m == 0) return n + 1;
    if (n == 0) return ackermann(m - 1, 1);
    return ackermann(m - 1, ackermann(m, n - 1));
}
int main() {
    long r = fib(40);
    printf("fib(40) = %ld, llamadas = %d\n", r, llamadas);
    printf("ackermann(2, 3) = %d\n", ackermann(2, 3));
    printf("%s\n", mensaje);
    return 0;
}
''', "salida": "fib(40) = 102334155, llamadas = 79\nackermann(2, 3) = 9\nfin\n"},

    "flotantes": {
        "codigo": r'''#include <stdio.h>
#include <math.h>
double promedio(double v[], int n) { double s = 0; for (int i = 0; i < n; i++) s += v[i]; return s / n; }
int main() {
    float f = 2.5f;
    double d = 1.0 / 3.0;
    double v[4] = {1.5, 2.5, 3.5, 4.5};
    printf("%f %.2f %.3f\n", f, d, promedio(v, 4));
    printf("%d %d\n", (int)3.99, (int)-3.99);
    double x = 10;
    x /= 4;
    printf("%.1f %.0f %8.3f|\n", x, 2.5, -1.25);
    printf("%.4f %.2f %.1f\n", sqrt(2.0), pow(2.0, 10.0), fabs(-7.5));
    printf("%g %g %e\n", 0.5, 100000.0, 12345.678);
    int n = 7;
    double r = n / 2;
    double q = n / 2.0;
    printf("%.1f %.1f %d\n", r, q, f > 2 && d < 0.5);
    return 0;
}
''', "salida": "2.500000 0.33 3.000\n3 -3\n2.5 2   -1.250|\n1.4142 1024.00 7.5\n0.5 100000 1.234568e+04\n3.0 3.5 1\n"},

    "campos_de_bits": {
        "codigo": r'''#include <stdio.h>
struct Registro {
    unsigned int modo : 3;
    unsigned int listo : 1;
    int ajuste : 4;
    unsigned int : 0;
    unsigned int cuenta : 8;
};
struct Registro global = {5, 1, -3, 200};
int main() {
    struct Registro r = {2, 0, 7, 10};
    printf("%u %u %d %u\n", r.modo, r.listo, r.ajuste, r.cuenta);
    r.modo = 9;            /* se recorta a 3 bits: 1 */
    r.ajuste = -8;
    r.listo++;
    r.cuenta += 250;       /* 260 -> 4 */
    printf("%u %u %d %u\n", r.modo, r.listo, r.ajuste, r.cuenta);
    printf("%u %u %d %u %d\n", global.modo, global.listo, global.ajuste, global.cuenta, (int)sizeof(struct Registro));
    global.ajuste++;
    struct Registro *p = &r;
    p->modo = p->modo + 6;
    printf("%d %u\n", global.ajuste, p->modo);
    return 0;
}
''', "salida": "2 0 7 10\n1 1 -8 4\n5 1 -3 200 8\n-2 7\n"},

    "archivos": {
        "codigo": r'''#include <stdio.h>
int main() {
    FILE *f = fopen("datos.txt", "w");
    if (f == NULL) { printf("no se pudo abrir\n"); return 1; }
    for (int i = 1; i <= 3; i++) fprintf(f, "linea %d: %d\n", i, i * i);
    fclose(f);
    char buf[64];
    int n = 0;
    f = fopen("datos.txt", "r");
    while (fgets(buf, sizeof(buf), f) != NULL) { n++; printf("> %s", buf); }
    fclose(f);
    printf("%d lineas\n", n);
    FILE *g = fopen("no_existe.txt", "r");
    printf("%s\n", g == NULL ? "no existe" : "existe");
    return 0;
}
''', "salida": "> linea 1: 1\n> linea 2: 4\n> linea 3: 9\n3 lineas\nno existe\n"},

    "scanf_variado": {
        "codigo": r'''#include <stdio.h>
int main() {
    int d, m, a;
    char nombre[20];
    float altura;
    printf("Fecha (dd/mm/aaaa): ");
    if (scanf("%d/%d/%d", &d, &m, &a) == 3) printf("Dia %d, mes %d, anio %d\n", d, m, a);
    printf("Nombre y altura: ");
    scanf("%s %f", nombre, &altura);
    printf("%s mide %.2f m\n", nombre, altura);
    int x;
    int r = scanf("%d", &x);
    printf("scanf devolvio %d\n", r);
    return 0;
}
''', "entrada": "15/06/2026\nAna 1.68\nabc\n",
        "salida": "Fecha (dd/mm/aaaa): 15/06/2026\nDia 15, mes 6, anio 2026\nNombre y altura: Ana 1.68\n"
                  "Ana mide 1.68 m\nabc\nscanf devolvio 0\n"},
}

# Programas que deben fallar con un mensaje que contenga el texto indicado
ERRORES = {
    "void_desreferencia": ("int main() { void *p = 0; return *p; }", "no se puede desreferenciar un void *"),
    "campo_inexistente": ("struct P { int x; }; int main() { struct P p; p.x = 1; return p.y; }", "no tiene un campo 'y'"),
    "punto_en_puntero": ("struct P { int x; }; int main() { struct P *p = 0; return p.x; }", "para un puntero use '->'"),
    "long_long": ("int main() { long long x = 5; return 0; }", "long long"),
    "bits_demasiado_ancho": ("struct F { char a : 9; }; int main() { return 0; }", "no cabe en char"),
    "bits_direccion": ("struct F { int a : 3; }; int main() { struct F f; int *p = &f.a; return 0; }", "dirección del campo de bits"),
    "asignar_arreglo": ("int main() { int a[3], b[3]; a = b; return 0; }", "no se puede asignar a un arreglo completo"),
    "funcion_no_declarada": ("int main() { return inventada(3); }", "no ha sido declarada"),
    "tipo_incompleto": ("struct X; int main() { struct X x; return 0; }", "tipo incompleto"),
    "macro_argumentos": ("#define F(a, b) a + b\nint main() { return F(1); }", "espera 2 argumento"),
    "if_sin_endif": ("#ifdef X\nint main() { return 0; }", "sin su #endif"),
    "break_fuera": ("int main() { break; return 0; }", "'break' fuera de un bucle o switch"),
    "printf_long_long": ("int main() { printf(\"%lld\", 1); return 0; }", "long long"),
    "scanf_sin_amp": ("int main() { int x; scanf(\"%d\", x); return x; }", "falta '&'"),
    "variadic_propia": ("int f(int a, ...) { return a; } int main() { return f(1); }", "número variable de argumentos"),
    "float_sin_extension": ("int main() { float f = 1.5; return (int)f; }", "extensiones F y D", "rv32im"),
}

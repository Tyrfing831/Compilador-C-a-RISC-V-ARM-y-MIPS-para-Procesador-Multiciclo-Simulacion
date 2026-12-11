int g = 3;
int h = g + 1;              // inicializador global no constante

int suma(int a, int b) {
    return a + b;
}

void saludar() {
    return 5;               // void no devuelve valor
}

int main() {
    int x = 10;
    int x = 3;              // redeclaración
    int arr[4];
    int arr2[2] = {1, 2, 3};// demasiados inicializadores
    y = 4;                  // 'y' no declarada
    arr = 5;                // no se puede asignar a un arreglo
    x = arr + 1;            // arreglo usado como valor
    5 = x;                  // lado izquierdo no asignable
    x = suma(1);            // faltan argumentos
    x = resta(4, 2);        // función no declarada
    printf("%d %d\n", x);   // faltan valores para printf
    break;                  // break fuera de un bucle
    x = saludar() + 1;      // void usado como valor
    return x;
}

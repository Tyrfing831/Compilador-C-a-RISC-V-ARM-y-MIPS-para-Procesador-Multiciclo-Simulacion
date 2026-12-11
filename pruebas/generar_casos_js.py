"""
Genera web/js/casos_prueba.js con todos los casos de prueba para la página
web/pruebas.html:
  - los 100 programas de pruebas/programas/ con sus salidas (pruebas/casos.py)
  - los ejemplos de ejemplos/*.c
  - las pruebas adicionales y de errores (pruebas/casos_extra.py)

Uso:  python pruebas/generar_casos_js.py
"""
import glob
import json
import os
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
sys.path.insert(0, AQUI)
from casos import CASOS            # noqa: E402
from casos_extra import EXTRA, ERRORES  # noqa: E402

fact = "".join(f"{i}! = {v}\n" for i, v in enumerate([1, 1, 2, 6, 24, 120, 720, 5040, 40320, 362880, 3628800]))


def menu(v):
    return (f"\n=== MENU DEL CONTADOR ===\nValor actual: {v}\n1. Incrementar (+1)\n2. Decrementar (-1)\n"
            "3. Reiniciar a 0\n4. Salir\nElige una opcion: ")


EJEMPLOS = {
    "factorial": {"salida": fact + "Ambas versiones coinciden\n"},
    "ordenamiento": {"salida": "Original: [29, -3, 15, 8, 42, 0, 17, -11, 4, 23]\nOrdenado: [-11, -3, 0, 4, 8, 15, 17, 23, 29, 42]\n"
                               "Posicion de 17: 6\nPosicion de 5: -1\n"},
    "completo": {"codigo_salida": 5, "salida": "2 + 3 * 4 = 14\n(2 + 3) * 4 = 20\n-17 / 5 = -3, -17 % 5 = -2\n"
                 "0xF0 | 0x0F = 255, 6 & 3 = 2, 6 ^ 3 = 5\n1 << 10 = 1024, -64 >> 2 = -16, ~0 = -1\n"
                 "Suma de cuadrados pares: 56\ncontador = 5\nmcd(84, 36) = 12\nfibonacci(15) = 610\n"
                 "Primos < 30: 2 3 5 7 11 13 17 19 23 29\nmensaje = RISC-V (longitud 6)\nminusculas = risc-v\n"
                 "letra = C, codigo = 67\nCondicion compuesta verdadera\n"},
    "switch": {"salida": "Dias del anio: 365\n17 + 5 = 22\n17 - 5 = 12\n17 * 5 = 85\n17 / 5 = 3\n"
                         "operador desconocido: ?\n17 ? 5 = 0\ndespegue\n1 despegue\n2 1 despegue\n3 2 1 despegue\n"
                         "[1 uno] [2 dos] [4 uno] [5 dos] \n"},
    "menu_contador": {"entrada": "1\n1\nabc\n2\n7\n3\n4\n", "salida":
                      menu(0) + "1\nContador incrementado.\n" + menu(1) + "1\nContador incrementado.\n" +
                      menu(2) + "abc\nEntrada invalida. Por favor ingresa un numero.\n" +
                      menu(2) + "2\nContador decrementado.\n" + menu(1) + "7\nOpcion no valida. Intenta de nuevo.\n" +
                      menu(1) + "3\nContador reiniciado.\n" + menu(0) + "4\nSaliendo del programa...\n"},
    "entrada": {"entrada": "Ana\n3\n4 17 9\nxyz\n", "salida":
                "¿Cómo te llamas? Ana\nHola, Ana. ¿Cuántos números (1-5)? 3\nNúmero 1: 4 17 9\n"
                "Número 2: Número 3: El mayor es 17 (mayor que 10)\nEscribe una letra: xyz\n"
                "Letra 'x' = código 120, minúscula\n"},
    "error_lexico": {"error": "carácter no reconocido '@'"},
    "error_sintactico": {"error": "se esperaba ')'"},
    "error_semantico": {"error": "inicializador de 'h' debe ser constante"},
}


def main():
    casos = []
    for ruta in sorted(glob.glob(os.path.join(AQUI, "programas", "*.c"))):
        nombre = os.path.basename(ruta)[:-2]
        num = int(nombre[:3])
        c = dict(CASOS[num])
        caso = {"id": f"p{num:03d}", "grupo": "100 programas", "nombre": nombre,
                "codigo": open(ruta, encoding="utf-8").read()}
        if c.pop("fs", False):
            caso["fs"] = True
        caso.update(c)
        casos.append(caso)
    for nombre, c in EJEMPLOS.items():
        ruta = os.path.join(RAIZ, "ejemplos", nombre + ".c")
        casos.append({"id": "e_" + nombre, "grupo": "Ejemplos", "nombre": nombre + ".c",
                      "codigo": open(ruta, encoding="utf-8").read(), **c})
    for nombre, c in EXTRA.items():
        casos.append({"id": "x_" + nombre, "grupo": "Pruebas extra", "nombre": nombre, **c})
    for nombre, t in ERRORES.items():
        caso = {"id": "err_" + nombre, "grupo": "Errores esperados", "nombre": nombre, "codigo": t[0], "error": t[1]}
        if len(t) > 2:
            caso["isa"] = t[2]
        casos.append(caso)
    destino = os.path.join(RAIZ, "web", "js", "casos_prueba.js")
    with open(destino, "w", encoding="utf-8", newline="\n") as f:
        f.write('"use strict";\n/* Generado por pruebas/generar_casos_js.py — no editar a mano */\n')
        f.write("const CASOS_PRUEBA = " + json.dumps(casos, ensure_ascii=False, indent=1) + ";\n")
    print(f"{len(casos)} casos escritos en {destino}")


if __name__ == "__main__":
    main()

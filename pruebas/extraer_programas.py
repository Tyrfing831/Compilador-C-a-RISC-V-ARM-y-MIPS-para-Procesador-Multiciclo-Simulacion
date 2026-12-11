"""
Extrae los programas de la colección "100 programas en C" (Markdown) a
pruebas/programas/NNN_titulo.c para usarlos como casos de prueba.

Uso:  python pruebas/extraer_programas.py ruta/al/archivo.md
"""
import os
import re
import sys
import unicodedata

AQUI = os.path.dirname(os.path.abspath(__file__))


def nombre_archivo(num, titulo):
    t = unicodedata.normalize("NFKD", titulo).encode("ascii", "ignore").decode()
    t = re.sub(r"[^A-Za-z0-9]+", "_", t).strip("_").lower()[:40]
    return f"{num:03d}_{t}.c"


def main():
    texto = open(sys.argv[1], encoding="utf-8").read()
    patron = re.compile(r"^### (\d+)\. (.+?)\n```c\n(.*?)```", re.S | re.M)
    destino = os.path.join(AQUI, "programas")
    os.makedirs(destino, exist_ok=True)
    n = 0
    for m in patron.finditer(texto):
        num, titulo, codigo = int(m.group(1)), m.group(2).strip(), m.group(3)
        with open(os.path.join(destino, nombre_archivo(num, titulo)), "w", encoding="utf-8", newline="\n") as f:
            f.write(f"/* {num}. {titulo} */\n" + codigo)
        n += 1
    print(f"{n} programas extraídos en {destino}")


if __name__ == "__main__":
    main()

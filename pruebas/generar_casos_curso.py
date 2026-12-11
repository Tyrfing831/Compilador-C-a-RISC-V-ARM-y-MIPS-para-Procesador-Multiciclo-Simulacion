"""Genera web/js/casos_curso.js con los ejemplos del procesador del curso.

Lee ejemplos/curso/ej_*.c. De cada archivo toma:
  - el título: primera línea del comentario inicial ("/* Ejemplo 01: ...")
  - el valor esperado: la línea "Resultado esperado: main devuelve N"
Uso:  python pruebas/generar_casos_curso.py
"""
import json
import re
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
GRUPOS = [("curso", "ej")]


def leer(ruta: Path, grupo: str, prefijo: str) -> dict:
    codigo = ruta.read_text(encoding="utf-8")
    titulo = re.search(r"/\*\s*(.+)", codigo).group(1).strip()
    titulo = re.sub(r"^(Ejemplo|Monociclo|Multiciclo)\s+\d+:\s*", "", titulo)
    esperado = re.search(r"main devuelve (-?\d+)", codigo)
    if not esperado:
        raise SystemExit(f"{ruta.name}: falta 'Resultado esperado: main devuelve N'")
    numero = re.match(r"\w+?_(\d+)_", ruta.stem).group(1)
    return {
        "id": f"{prefijo}_{numero}",
        "grupo": grupo,
        "archivo": f"ejemplos/{grupo}/{ruta.name}",
        "titulo": titulo,
        "codigo_salida": int(esperado.group(1)),
        "codigo": codigo,
    }


def main() -> None:
    casos = []
    for grupo, prefijo in GRUPOS:
        for ruta in sorted((RAIZ / "ejemplos" / grupo).glob(f"{prefijo}_*.c")):
            casos.append(leer(ruta, grupo, prefijo))
    destino = RAIZ / "web" / "js" / "casos_curso.js"
    destino.write_text(
        '"use strict";\n'
        "/* Ejemplos del procesador del curso (monociclo y multiciclo).\n"
        "   Archivo generado por pruebas/generar_casos_curso.py: no editar a mano. */\n"
        f"const CASOS_CURSO = {json.dumps(casos, ensure_ascii=False, indent=1)};\n",
        encoding="utf-8",
    )
    print(f"{len(casos)} ejemplos -> {destino.relative_to(RAIZ)}")


if __name__ == "__main__":
    main()

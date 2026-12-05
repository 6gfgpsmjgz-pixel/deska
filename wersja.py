"""Wpisuje do index.html wersje plików gry (skrót ich zawartości).

GitHub Pages każe przeglądarce trzymać pliki w pamięci przez 10 minut,
więc po aktualizacji Xbox mógłby dalej uruchamiać stary kod.
Każdy zmieniony plik dostaje nowy adres (np. src/player.js?v=1a2b3c4d),
a niezmienione pliki zostają w pamięci przeglądarki i ładują się szybko.

Uruchom po każdej zmianie kodu, przed wysłaniem na GitHub:   py wersja.py
"""

import hashlib
import json
import pathlib
import re

FOLDER = pathlib.Path(__file__).resolve().parent
INDEX = FOLDER / "index.html"


def skrot(plik: pathlib.Path) -> str:
    return hashlib.sha1(plik.read_bytes()).hexdigest()[:8]


def main():
    html = INDEX.read_text(encoding="utf-8")

    # Mapa importów: każdy moduł gry dostaje adres z wersją.
    # Klucze to zwykłe ścieżki, więc "import ... from './input.js'" też trafia w wersję.
    pliki = sorted([*FOLDER.glob("src/**/*.js"), *FOLDER.glob("lib/*.js")])
    mapa = {}
    for plik in pliki:
        sciezka = "./" + plik.relative_to(FOLDER).as_posix()
        mapa[sciezka] = f"{sciezka}?v={skrot(plik)}"
    mapa = {"three": mapa["./lib/three.module.js"], **mapa}

    blok = json.dumps({"imports": mapa}, indent=2, ensure_ascii=False)
    blok = "\n".join("    " + linia for linia in blok.splitlines())
    html, ile = re.subn(
        r'(<script type="importmap">)\s*.*?\s*(</script>)',
        lambda m: f"{m.group(1)}\n{blok}\n  {m.group(2)}",
        html,
        count=1,
        flags=re.S,
    )
    if ile != 1:
        raise SystemExit("Nie znaleziono <script type=\"importmap\"> w index.html")

    # Główny skrypt i arkusz stylów
    html, ile_js = re.subn(r'src="(?:\./)?src/main\.js(?:\?v=[0-9a-f]+)?"', f'src="{mapa["./src/main.js"]}"', html)
    html, ile_css = re.subn(
        r'href="(?:\./)?style\.css(?:\?v=[0-9a-f]+)?"',
        f'href="./style.css?v={skrot(FOLDER / "style.css")}"',
        html,
    )
    if ile_js != 1 or ile_css != 1:
        raise SystemExit("Nie znaleziono main.js albo style.css w index.html")

    INDEX.write_text(html, encoding="utf-8", newline="\n")
    print(f"Zaktualizowano wersje {len(mapa) - 1} modułów + style.css w index.html")


if __name__ == "__main__":
    main()

"""Lokalny serwer do testowania gry na laptopie.

Uruchom:  py serwer.py   (albo kliknij dwa razy URUCHOM_GRE.bat)
Potem otwórz w przeglądarce:  http://localhost:8000

Pady w przeglądarce działają tylko na https albo na "localhost",
dlatego na Xboxie gra musi być otwierana z GitHub Pages, a nie z tego serwera.
"""

import http.server
import os
import sys
import threading
import webbrowser

PORT = 8000
FOLDER = os.path.dirname(os.path.abspath(__file__))


class Obsluga(http.server.SimpleHTTPRequestHandler):
    # HTTP/1.1 (połączenie zostaje otwarte). W trybie HTTP/1.0 Windows potrafił
    # zerwać połączenie tuż przed końcem dużego pliku (three.core.js)
    # i gra się nie wczytywała.
    protocol_version = "HTTP/1.1"

    # Windows potrafi podawać zły typ dla .js, a wtedy moduły się nie wczytają
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".html": "text/html; charset=utf-8",
        ".js": "text/javascript; charset=utf-8",
        ".mjs": "text/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".json": "application/json",
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".svg": "image/svg+xml",
        ".wav": "audio/wav",
        ".mp3": "audio/mpeg",
        ".ogg": "audio/ogg",
        ".txt": "text/plain; charset=utf-8",
        ".md": "text/plain; charset=utf-8",
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=FOLDER, **kwargs)

    def end_headers(self):
        # Bez pamięci podręcznej: po każdej zmianie wystarczy odświeżyć stronę
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, format, *args):
        if "--log" in sys.argv:  # py serwer.py --log  → wypisuje każde zapytanie
            print(format % args, flush=True)


class Serwer(http.server.ThreadingHTTPServer):
    # Przeglądarka pobiera kilkanaście plików gry naraz. Domyślna kolejka (5)
    # jest na Windowsie za krótka i część plików dostawała odmowę połączenia.
    request_queue_size = 128
    daemon_threads = True


def main():
    otworz = "--bez-przegladarki" not in sys.argv
    serwer = Serwer(("127.0.0.1", PORT), Obsluga)
    adres = f"http://localhost:{PORT}/"
    print(f"Gra działa pod adresem {adres}", flush=True)
    print("Zamknij to okno (albo Ctrl+C), żeby wyłączyć serwer.", flush=True)
    if otworz:
        threading.Timer(0.8, lambda: webbrowser.open(adres)).start()
    try:
        serwer.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()

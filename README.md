# Bracia na Desce

Gra o deskorolce dla dwóch graczy na podzielonym ekranie. Działa w przeglądarce
Microsoft Edge na Xbox One (dwa pady), a do testów także na laptopie.

Obecny stan: **etap 1**, czyli test padów i podzielonego ekranu (dwie kostki na deskach).
Plan całej gry jest w pliku [PROJEKT_GRY.md](PROJEKT_GRY.md).

## Sterowanie (etap 1)

| Pad Xbox | Co robi |
|---|---|
| Lewa gałka | góra = jazda, dół = hamowanie (trzymanie na postoju = do tyłu), boki = skręt |
| A | skok; w menu: dołącz / gotowy |
| B | w menu: cofnij |
| Y | w menu: test padów; w pauzie: wyjście do menu |
| Menu albo przytrzymanie LB+RB | pauza |

Na laptopie: gracz 1 to **WASD + J** (skok), gracz 2 to **strzałki + Enter** (skok).

## Uruchomienie na laptopie

Kliknij dwa razy `URUCHOM_GRE.bat`. Gra otworzy się pod adresem http://localhost:8000.

## Uruchomienie na Xboxie

Gra musi być w internecie pod adresem `https://...`, bo przeglądarka daje dostęp
do padów tylko na bezpiecznych stronach. Używamy darmowego GitHub Pages:
otwórz adres gry w Microsoft Edge na Xboxie i dodaj go do ulubionych.

## Przydatne adresy do testów

- `?ekran=test`: od razu ekran testu padów
- `?jakosc=wysoka`: pełna rozdzielczość (jeśli Xbox da radę)
- `?autotest=1`: dwóch "sztucznych" graczy jeździ samo

## Licencje

Silnik 3D: [Three.js](https://threejs.org) (licencja MIT, plik `lib/THREE_LICENSE.txt`).

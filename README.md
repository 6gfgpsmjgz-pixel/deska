# Deska

Gra o deskorolce dla dwóch graczy na podzielonym ekranie. Działa w przeglądarce
Microsoft Edge na Xbox One (dwa pady), a do testów także na laptopie.

Obecny stan: **etap 3**: skaterzy jeżdżą po placu z rampami (kickery, funbox, halfpipe,
duży quarter pipe, bank), skaczą, obracają się w locie i mogą się wywrócić.
Plan całej gry jest w pliku [PROJEKT_GRY.md](PROJEKT_GRY.md).

## Sterowanie (etap 3)

| Pad Xbox | Co robi |
|---|---|
| Lewa gałka | góra = jazda, dół = hamowanie (trzymanie na postoju = do tyłu), boki = skręt; w locie = obrót skatera |
| A | przytrzymaj = kucnięcie, puść = skok (dłużej = wyżej; puść na krawędzi rampy = wyższy lot); w menu: dołącz / gotowy |
| B | w menu: cofnij |
| Y | w menu: test padów; w pauzie: wyjście do menu |
| Menu albo przytrzymanie LB+RB | pauza |

Na laptopie: gracz 1 to **WASD + J** (skok), gracz 2 to **strzałki + Enter** (skok).

## Uruchomienie na laptopie

Kliknij dwa razy `URUCHOM_GRE.bat`. Gra otworzy się pod adresem http://localhost:8000.

## Uruchomienie na Xboxie

Gra musi być w internecie pod adresem `https://...`, bo przeglądarka daje dostęp
do padów tylko na bezpiecznych stronach. Używamy darmowego GitHub Pages.

1. Otwórz w Microsoft Edge na Xboxie adres **https://6gfgpsmjgz-pixel.github.io/deska/**
   i dodaj go do ulubionych.
2. Edge na Xboxie zaczyna w trybie **przeglądania**: pad steruje kursorem i gra nie dostaje przycisków.
   **Przytrzymaj przycisk Menu (☰)** na padzie, aż pojawi się menu przeglądarki,
   i wybierz **„Use game controls”** (sterowanie w grze). Kursor zniknie.
   Ikona pada na pasku przeglądarki powinna zrobić się niebieska, bez czerwonego X.
3. Żeby wrócić do kursora, znowu przytrzymaj Menu.

Po aktualizacji gry odśwież stronę w Edge. Pliki mają w adresie wersję (skrypt `wersja.py`),
więc przeglądarka pobierze nowy kod, a nie stary z pamięci.

## Dla twórcy: przed wysłaniem zmian

Uruchom `py wersja.py`. Skrypt wpisuje do `index.html` wersje zmienionych plików.

## Przydatne adresy do testów

- `?ekran=test`: od razu ekran testu padów
- `?jakosc=wysoka`: pełna rozdzielczość (jeśli Xbox da radę)
- `?autotest=1`: dwóch "sztucznych" graczy jeździ samo

## Licencje

Silnik 3D: [Three.js](https://threejs.org) (licencja MIT, plik `lib/THREE_LICENSE.txt`).

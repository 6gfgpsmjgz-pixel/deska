# Deska

Gra o deskorolce dla dwóch graczy na podzielonym ekranie. Działa w przeglądarce
Microsoft Edge na Xbox One (dwa pady), a do testów także na laptopie.

Obecny stan: **etap 6** (z etapu 5 są już grindy): skatepark „Betonowy Ogród” (300 × 300 m) z rampami i przeszkodami
(kickery, funbox, piramida, dwa halfpipe'y, mini-halfpipe, basen, Kocioł, schody z poręczami, linia skoków,
Skocznia przez przerwę, duży quarter pipe, najwyższa rampa Ściana, Okrągła Misa, Rondo i duży asfaltowy
pumptrack na trawie). Park stoi w środku miasta (świat 400 × 400 m): przez cztery bramy wyjeżdża się na ulice
z czterema rondami, autami, drzewami, spotami (schody, bank pod ścianę, murki, megarampa 14 m na rusztowaniu)
i kamienicami z graffiti. Skaterzy skaczą, robią triki w locie (flipy, graby, obroty), grindują po barierkach,
ławkach i murkach, zbierają punkty w combo, mają speed (RT) i zbierają napoje (SKOK: wyższe skoki przez minutę,
TURBO: speed bez końca przez 30 s). W berku mała strzałka pokazuje, gdzie jest drugi gracz.
Za kamienicami na południu (przejście w kamienicy na wprost bramy parku) stoi ogromny drewniany **tor wyścigowy**
(ok. 1,8 km na stalowych rusztowaniach: wieża startowa 18 m, 9 skoczni z przerwami, garby, podjazdy, zjazdy
i bandy w zakrętach). W żółtym kole za przejściem X = start: dwóch graczy ściga się, kto pierwszy na mecie,
a jeden gracz trenuje na czas (rekord zapisuje się w przeglądarce). Kto wpadnie w przerwę, wraca na punkt kontrolny. Plan całej gry jest w pliku [PROJEKT_GRY.md](PROJEKT_GRY.md).

## Sterowanie (etap 4)

| Pad Xbox | Co robi |
|---|---|
| Lewa gałka | góra = jazda, dół = hamowanie (trzymanie na postoju = do tyłu), boki = skręt; w locie = obrót skatera |
| A | przytrzymaj = kucnięcie, puść = skok (dłużej = wyżej; puść na krawędzi rampy = wyższy lot); w menu: dołącz / gotowy |
| RT | speed: szybsza jazda, zużywa pasek SPEED (pasek sam się odnawia, udane triki go dopełniają) |
| X + kierunek | w locie: flip (9 różnych: bez kierunku i 8 kierunków gałki albo krzyżaka) |
| B + kierunek | w locie: grab, trzymaj B = więcej punktów, puść przed lądowaniem; w menu: cofnij |
| LB / RB | w locie: szybki obrót o 180° w lewo / w prawo |
| wylądowanie wzdłuż barierki, ławki, murku | grind (Szlif, Poręcz, Ślizg); Y trzymane pomaga trafić, A = zeskok |
| Y | w menu: test padów; w pauzie: wyjście do menu |
| X w pauzie | **berek** dla dwóch graczy: włącz / wyłącz (dotknięcie = zamiana ról, runda 2 min, wygrywa ten, kto krócej był berkiem) |
| X w żółtym kole za przejściem (południe) | **wyścig** na drewnianym torze: obaj w kole = wyścig, sam = trening na czas; B w pauzie przerywa |
| Menu albo przytrzymanie LB+RB | pauza (z listą przycisków) |

**Punkty:** combo = suma punktów trików z jednego skoku × liczba trików. Obrót mnoży punkty
(180° = ×1,5, 360° = ×2), ten sam trik drugi raz daje mniej (75%, 50%, 25%).
Krzywe lądowanie = −20%, wywrotka = combo przepada. Flip musi się skończyć przed lądowaniem.

Na laptopie: gracz 1 to **WASD**, J = skok, L = flip, K = grab, Q / E = obrót, lewy Shift = speed.
Gracz 2 to **strzałki**, Enter = skok, Num3 = flip, Num2 = grab, Num7 / Num9 = obrót, Num0 = speed.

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

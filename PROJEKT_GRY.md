# DESKA — projekt gry

Własna, oryginalna gra o deskorolce dla 2 graczy na jednym ekranie (podzielony ekran),
inspirowana gatunkiem arcade-skate (triki, combo, grindy), ale z własnymi planszami,
postaciami, nazwami i wyglądem. Uruchamiana w przeglądarce Microsoft Edge na Xbox One
z dwoma padami. Da się też grać na laptopie z padem.

---

## 1. Technologia

| Co | Wybór | Dlaczego |
|---|---|---|
| Silnik 3D | **Three.js** (pobrany lokalnie do folderu, bez CDN) | Działa w Edge na Xboxie, lekki |
| Język | JavaScript (moduły ES), bez kroku budowania | Prosto: wrzucasz pliki i działa |
| Sterowanie | **Gamepad API** (standardowe mapowanie pada Xbox) | Edge na Xboxie obsługuje pady |
| Fizyka | **własna, prosta** (bez ciężkiej biblioteki) | Szybciej na Xbox One i łatwiej zrobić „arcade feel” |
| Dźwięki | generowane przez Web Audio API | Bez plików z cudzymi prawami |
| Hosting | **GitHub Pages** (darmowy, HTTPS) | Pady w przeglądarce działają tylko na stronach `https://` |

Wydajność na Xbox One (słaby sprzęt):
- grafika low-poly, płaskie kolory, bez tekstur wysokiej rozdzielczości,
- renderowanie w niższej rozdzielczości (np. 1280×720) i skalowanie na ekran,
- max 1 tani cień (albo cień-plama pod skaterem), mało świateł,
- łączenie statycznej geometrii plansz w kilka dużych siatek (mało draw calli),
- cel: stabilne 30+ FPS przy podzielonym ekranie, w menu ustawienie jakości „Niska/Wysoka”.

Pułapki Edge na Xboxie, które gra musi obsłużyć:
- **tryb przeglądania** (sprawdzone na konsoli): domyślnie pad steruje kursorem i strona
  nie dostaje żadnych przycisków. Gracz musi przytrzymać **Menu** i wybrać
  „Use game controls”. Gra wykrywa ruch kursora bez sygnału z pada, pokazuje
  wtedy żółtą podpowiedź, a w trakcie meczu sama włącza pauzę,
- GitHub Pages każe trzymać pliki w pamięci 10 minut, więc `wersja.py` dopisuje
  do adresów plików skrót ich zawartości (mapa importów w `index.html`),
- przycisk **B** może cofać stronę, więc po cichu blokujemy cofanie
  (`history.pushState` + obsługa `popstate`). Nie pokazujemy żadnego pytania,
  bo B jest zwykłym przyciskiem w grze (grab),
- przycisków **Xbox / View / Menu** strona może nie dostać, więc gra na nich nie polega
  (pauza = przycisk Menu, ale z zapasowym sposobem: przytrzymanie LB+RB),
- tryb pełnoekranowy uruchamiany przyciskiem A na ekranie startowym,
- pady mogą się podłączyć po załadowaniu strony, więc ekran „Naciśnij A, aby dołączyć”.

---

## 2. Struktura folderów

```
Gra_na_XBOX/
├── index.html            ← wejście do gry
├── style.css
├── lib/three.module.js   ← Three.js lokalnie
├── src/
│   ├── main.js           ← start, pętla gry, przełączanie ekranów
│   ├── input.js          ← pady (Gamepad API) + klawiatura do testów na laptopie
│   ├── splitscreen.js    ← 2 kamery, 2 obszary ekranu (góra/dół)
│   ├── player.js         ← skater: stan, ruch, fizyka deski
│   ├── tricks.js         ← lista trików, wykrywanie, animacje
│   ├── score.js          ← punkty, combo, mnożnik, kary za powtórki
│   ├── balance.js        ← pasek równowagi (grind / manual)
│   ├── physics.js        ← kolizje z ziemią, rampami, poręczami
│   ├── levels/
│   │   ├── skatepark.js  ← plansza 1
│   │   └── port.js       ← plansza 2 (z trasą wyścigu)
│   ├── modes/
│   │   ├── freeskate.js
│   │   ├── trickduel.js  ← kto więcej punktów w 2 min
│   │   ├── race.js       ← wyścig z checkpointami
│   │   └── territory.js  ← przejmowanie obiektów trikami
│   ├── ui/               ← menu, HUD, ekran wyników, test pada
│   └── audio.js          ← efekty dźwiękowe (Web Audio)
└── PROJEKT_GRY.md        ← ten plik
```

---

## 3. Sterowanie (pad Xbox)

| Przycisk | Na ziemi | W powietrzu | Na poręczy |
|---|---|---|---|
| Lewa gałka | skręt; góra = odpych (na zjazdach z garbów: pompowanie), dół = hamowanie | obrót ciała (spin) | balans lewo/prawo |
| **A** | przytrzymaj = kucnięcie, puść = skok (ollie); dłużej trzymasz = wyżej | — | zeskok (ollie z poręczy) |
| **X** + kierunek gałki | — | flip trick (8 kierunków + bez kierunku = 9 flipów) | — |
| **B** + kierunek gałki | — | grab trick (9 grabów, trzymanie deski, punkty za czas) | — |
| **Y** | manual (jazda na 2 kółkach, balans gałką góra/dół) | blisko poręczy/krawędzi = grind | zmiana rodzaju grinda |
| LB / RB | — | szybki obrót w lewo / prawo | — |
| RT | speed: szybsza jazda (do ~72 km/h), pełny pasek SPEED starcza na ~9 s; udane combo go dopełnia | — | — |
| Menu (lub LB+RB) | pauza | pauza | pauza |

Na laptopie (do testów): gracz 1 to WASD + J/K/L/I, gracz 2 to strzałki + 1/2/3/4 na numpadzie.

---

## 4. Mechaniki

**Jazda:** deska przyspiesza, ma tarcie i limit prędkości, wjeżdża na rampy i bowle.
Na rampie (quarter-pipe) skater leci pionowo w górę i wraca na tę samą rampę.

**Skok i lądowanie:** w powietrzu działa grawitacja. Przy lądowaniu sprawdzamy kąt deski
względem kierunku jazdy i podłoża:
- dobrze = czyste lądowanie (punkty z combo dopisane),
- krzywo, ale w normie = „chwiejne” lądowanie (−20%),
- za krzywo albo w trakcie flipa/grabu = **wywrotka**: ragdoll-lite (prosta animacja upadku),
  combo przepada, 1,5 s na podniesienie się.

**Triki:** około 12 flipów, 8 grabów, 6 grindów, 2 manuale, wszystkie z **własnymi nazwami**
(np. „Wiatrak”, „Kanapka”, „Śruba”, „Pizza 360”). Każdy trik ma punkty bazowe i czas trwania.

**Punkty i combo:**
- wynik combo = (suma punktów trików) × (liczba trików w combo),
- spin daje bonus: 180 = ×1,5, 360 = ×2, 540 = ×2,5 itd.,
- powtórzenie tego samego triku w combo daje coraz mniej punktów (100%, 75%, 50%, 25%),
- manual i grind łączą triki w jedno combo, a combo kończy się przy lądowaniu bez manuala,
- **pasek mocy:** napełnia się za triki; gdy pełny, odblokowuje 3 „super triki” za podwójne punkty.

**Równowaga (grind / manual):** wskaźnik przesuwa się sam coraz szybciej, gracz koryguje
gałką. Wyjście poza skalę = wywrotka.

**Kamera:** za plecami skatera, płynnie podąża i odsuwa się przy dużej prędkości.
Każdy gracz ma swoją kamerę.

---

## 5. Tryby gry (dla 2 graczy)

1. **Jazda wolna:** bez czasu, do nauki trików.
2. **Pojedynek trików:** 2 minuty, wygrywa ten z większą liczbą punktów.
3. **Wyścig:** trasa z checkpointami (bramki), 3 okrążenia. Triki napełniają pasek
   **turbo**, więc opłaca się trikować po drodze. Strzałka wskazuje następną bramkę.
4. **Terytorium:** obiekty na planszy (rampy, poręcze) przejmujesz trikiem na nich;
   pomalują się na twój kolor. Przeciwnik odbija je trikiem za więcej punktów.
   Po 2 minutach wygrywa ten, kto ma więcej obiektów.

Ekran wyników po każdej rundzie: wynik, najlepsze combo, najdłuższy grind,
licznik zwycięstw braci w tej sesji.

---

## 6. Plansze (własne projekty)

1. **Skatepark „Betonowy Ogród”:** bowl, 4 quarter-pipe'y, funbox na środku,
   poręcze przy schodach, długa krawędź do grindowania, ukryta rampa na dachu.
2. **„Stary Port”:** kontenery jako przeszkody, dźwig z poręczą, rampy z palet, nabrzeże.
   Zawiera **trasę wyścigu** wokół portu.

Styl: low-poly, żywe kolory, każdy z braci ma swój kolor (np. pomarańczowy i niebieski),
który widać na postaci, desce i przejętych obiektach.

---

## 7. Etapy budowy

Każdy etap kończy się czymś, co można uruchomić i sprawdzić z padem.

| Etap | Co powstaje | Test |
|---|---|---|
| **1** ✅ | Szkielet strony, Three.js, **ekran testu padów** (pokazuje wciśnięte przyciski obu padów), podzielony ekran z dwoma kostkami jeżdżącymi po płaskim terenie, wrzucenie na GitHub Pages | **Od razu sprawdzić na Xboxie**, czy oba pady działają w Edge |
| **2** ✅ | Fizyka jazdy: przyspieszanie, skręty, hamowanie, rampy (kickery, funbox, halfpipe, quarter pipe, bank), kamera za plecami. Liczby do strojenia: `JAZDA` w `src/player.js` | Czy jazda „czuje się” dobrze? |
| **3** ✅ | Ollie, lot, lądowanie, wywrotki, prosty model skatera z animacjami (`src/skater.js`) | Skoki z ramp |
| **4** ✅ | Flipy, graby, spiny, punkty, combo, HUD z nazwą triku (`src/triki.js`), do tego speed na RT z paskiem SPEED | Czy łatwo robić triki? |
| 5 (częściowo) | Grindy ✅ (Szlif, Poręcz, Ślizg, `src/poreczy.js`; Y pomaga trafić, A = zeskok), manuale, pasek równowagi, pasek mocy | Długie combo |
| **6** ✅ | Plansza 1 (Skatepark „Betonowy Ogród”, `src/world.js`): Skocznia przez przerwę, basen, schody, piramida, mini-halfpipe, Ściana (~4,5 m), Okrągła Misa, Rondo, Pumptrack (asfaltowa pętla ~190 m na trawie, garby i bandy) i Fale; w pasie przy murku halfpipe, Kocioł, linia skoków, schody z poręczą i ledge'e; w mieście megarampa 14 m. Napoje do zbierania (`src/bonusy.js`): SKOK i TURBO. Dookoła miasto (`src/miasto.js`): ulice, 4 ronda z pomnikami, auta, kamienice, graffiti (tekstury rysowane w kodzie: `src/tekstury.js`) | Jazda po całym parku i mieście |
| 7 | Tryby: Pojedynek trików + Jazda wolna, ekran wyników | Pierwsza prawdziwa rozgrywka z bratem |
| 8 | Plansza 2 (Port) + tryb Wyścig (Wyścig ✅ już jest: drewniany tor ~1,8 km za kamienicami, `src/trasa.js`, `src/wyscig.js`) | Wyścig |
| 9 | Tryb Terytorium, menu wyboru koloru i deski, dźwięki | Pełna gra |
| 10 | Optymalizacja pod Xbox One, ustawienia jakości, poprawki z testów | Płynność na konsoli |

---

## 8. Jak uruchomić na Xboxie

1. Gra jest na GitHub Pages pod adresem `https://<twoja-nazwa>.github.io/<repo>/`.
2. Na Xboxie: Microsoft Edge, wpisujesz adres, dodajesz do ulubionych.
3. Włączasz oba pady, naciskasz A na ekranie startowym (pełny ekran), każdy gracz naciska A,
   żeby dołączyć.
4. Po każdej aktualizacji gry: odświeżasz stronę w Edge.

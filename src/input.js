// ============================================================
//  STEROWANIE: pady Xbox (Gamepad API) + klawiatura do testów
// ============================================================
//  Każde urządzenie (pad albo "połówka" klawiatury) ma ten sam
//  zestaw przycisków co pad Xbox, więc reszta gry nie musi wiedzieć,
//  czym gracz steruje.

// Numery przycisków w standardowym układzie pada (tak samo w Edge na Xboxie)
export const P = {
  A: 0, B: 1, X: 2, Y: 3,
  LB: 4, RB: 5, LT: 6, RT: 7,
  VIEW: 8, MENU: 9, LS: 10, RS: 11,
  GORA: 12, DOL: 13, LEWO: 14, PRAWO: 15,
  XBOX: 16,
};

export const NAZWY_PRZYCISKOW = [
  'A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT',
  'View', 'Menu', 'LS', 'RS', '↑', '↓', '←', '→', 'Xbox',
];

const LICZBA_PRZYCISKOW = 17;
const MARTWA_STREFA = 0.18;

// Klawiatura dzielona na dwóch graczy (tylko do testów na laptopie)
const UKLADY_KLAWIATURY = {
  kb1: {
    nazwa: 'Klawiatura (WASD)',
    lewo: ['KeyA'], prawo: ['KeyD'], gora: ['KeyW'], dol: ['KeyS'],
    przyciski: {
      [P.A]: ['KeyJ', 'Space'], [P.B]: ['KeyK'], [P.X]: ['KeyL'], [P.Y]: ['KeyI'],
      [P.LB]: ['KeyQ'], [P.RB]: ['KeyE'], [P.RT]: ['ShiftLeft'], [P.LT]: ['ControlLeft'],
      [P.MENU]: ['Escape'],
    },
  },
  kb2: {
    nazwa: 'Klawiatura (strzałki)',
    lewo: ['ArrowLeft'], prawo: ['ArrowRight'], gora: ['ArrowUp'], dol: ['ArrowDown'],
    przyciski: {
      [P.A]: ['Enter', 'Numpad1', 'NumpadEnter'], [P.B]: ['ShiftRight', 'Numpad2'],
      [P.X]: ['Numpad3', 'ControlRight'], [P.Y]: ['Numpad4'],
      [P.LB]: ['Numpad7'], [P.RB]: ['Numpad9'], [P.RT]: ['Numpad0'],
      [P.MENU]: ['Backspace', 'NumpadAdd'],
    },
  },
};

// Klawisze, którym blokujemy domyślne działanie przeglądarki (przewijanie itp.)
export const KLAWISZE_GRY = new Set(
  Object.values(UKLADY_KLAWIATURY).flatMap((u) => [
    ...u.lewo, ...u.prawo, ...u.gora, ...u.dol, ...Object.values(u.przyciski).flat(),
  ]),
);

function martwaStrefa(x, y) {
  const dl = Math.hypot(x, y);
  if (dl < MARTWA_STREFA) return [0, 0];
  const k = Math.min(1, (dl - MARTWA_STREFA) / (1 - MARTWA_STREFA)) / dl;
  return [x * k, y * k];
}

// ------------------------------------------------------------
//  Jedno urządzenie sterujące
// ------------------------------------------------------------
export class Urzadzenie {
  constructor(id, nazwa, typ) {
    this.id = id;           // 'pad0'..'pad3', 'kb1', 'kb2', 'auto1'...
    this.nazwa = nazwa;     // do wyświetlenia
    this.typ = typ;         // 'pad' | 'klawiatura' | 'auto'
    this.indeks = -1;       // indeks w navigator.getGamepads()
    this.podlaczony = false;
    this.przyciski = new Float32Array(LICZBA_PRZYCISKOW);
    this.poprzednie = new Float32Array(LICZBA_PRZYCISKOW);
    this.czasTrzymania = new Float32Array(LICZBA_PRZYCISKOW);
    this.lx = 0; this.ly = 0;   // lewa gałka (ly < 0 = do przodu, jak w padzie)
    this.rx = 0; this.ry = 0;   // prawa gałka
    this.ostatniPrzycisk = -1;
    this.aktywnyOd = 0;         // kiedy ostatnio coś wciśnięto (ms)
  }

  wcisniety(b) { return this.przyciski[b] > 0.5; }
  wlasnieWcisniety(b) { return this.przyciski[b] > 0.5 && this.poprzednie[b] <= 0.5; }
  wlasniePuszczony(b) { return this.przyciski[b] <= 0.5 && this.poprzednie[b] > 0.5; }
  wartosc(b) { return this.przyciski[b]; }
  trzymany(b) { return this.czasTrzymania[b]; }

  // Wywoływane po wczytaniu nowego stanu przycisków
  _policzTrzymanie(dt) {
    for (let b = 0; b < LICZBA_PRZYCISKOW; b++) {
      if (this.przyciski[b] > 0.5) {
        this.czasTrzymania[b] += dt;
        if (this.poprzednie[b] <= 0.5) {
          this.ostatniPrzycisk = b;
          this.aktywnyOd = performance.now();
        }
      } else {
        this.czasTrzymania[b] = 0;
      }
    }
  }
}

// ------------------------------------------------------------
//  Menedżer wszystkich urządzeń
// ------------------------------------------------------------
export class Sterowanie {
  constructor() {
    this.urzadzenia = new Map();
    this.wcisnieteKlawisze = new Set();
    this.surowePady = [];          // do ekranu testu
    this.bladPadow = '';           // ostatni błąd przy czytaniu padów (do diagnostyki)
    this.sluchacze = { podlaczono: [], odlaczono: [] };
    this.obslugaPadow = typeof navigator.getGamepads === 'function';

    for (const [id, uklad] of Object.entries(UKLADY_KLAWIATURY)) {
      const u = new Urzadzenie(id, uklad.nazwa, 'klawiatura');
      u.podlaczony = true;
      this.urzadzenia.set(id, u);
    }

    // Klawisze wciśnięte od ostatniej klatki: nawet bardzo krótkie
    // naciśnięcie (krótsze niż jedna klatka) zostanie zauważone
    this.klawiszeOdOstatniejKlatki = new Set();

    // Do wykrywania trybu "przeglądania" w Edge na Xboxie: pad steruje wtedy
    // kursorem (zdarzenia myszy), a gra nie dostaje z niego żadnych przycisków
    this.ostatniKursor = 0;        // kiedy ruszył się kursor / było kliknięcie (ms)
    this.ostatniPad = 0;           // kiedy gra dostała przycisk albo ruch gałki z pada (ms)
    this.uzytoKlawiatury = false;  // ktoś gra na klawiaturze (czyli to komputer)
    const kursor = () => { this.ostatniKursor = performance.now(); };
    window.addEventListener('pointermove', kursor);
    window.addEventListener('pointerdown', kursor);

    window.addEventListener('keydown', (e) => {
      this.wcisnieteKlawisze.add(e.code);
      this.klawiszeOdOstatniejKlatki.add(e.code);
      if (KLAWISZE_GRY.has(e.code)) {
        e.preventDefault();
        this.uzytoKlawiatury = true;
      }
    });
    window.addEventListener('keyup', (e) => this.wcisnieteKlawisze.delete(e.code));
    // Gdy okno straci fokus, puszczamy wszystkie klawisze (żeby nic się nie "zacięło")
    window.addEventListener('blur', () => this.wcisnieteKlawisze.clear());
  }

  // Ostatnio używano kursora, a nie pada: na Xboxie znaczy to, że Edge
  // jest w trybie przeglądania i pad nie trafia do gry
  kursorZamiastPada() {
    return !this.uzytoKlawiatury && this.ostatniKursor > this.ostatniPad;
  }

  on(zdarzenie, fn) { this.sluchacze[zdarzenie].push(fn); }
  _emituj(zdarzenie, u) { for (const fn of this.sluchacze[zdarzenie]) fn(u); }

  pobierz(id) { return this.urzadzenia.get(id); }

  // Wszystkie podłączone urządzenia (pady najpierw)
  podlaczone() {
    const lista = [...this.urzadzenia.values()].filter((u) => u.podlaczony);
    return lista.sort((a, b) => (a.typ === 'pad' ? 0 : 1) - (b.typ === 'pad' ? 0 : 1));
  }

  // Sztuczne urządzenie do automatycznego testu (?autotest=1)
  dodajSztuczne(id, nazwa) {
    const u = new Urzadzenie(id, nazwa, 'auto');
    u.podlaczony = true;
    u.sztuczneWejscie = { lx: 0, ly: 0, przyciski: {} };
    this.urzadzenia.set(id, u);
    return u;
  }

  aktualizuj(dt) {
    this._czytajPady(dt);
    this._czytajKlawiature(dt);
    this._czytajSztuczne(dt);
  }

  _czytajPady(dt) {
    if (!this.obslugaPadow) return;
    let pady;
    try {
      pady = navigator.getGamepads() || [];
      this.bladPadow = '';
    } catch (e) {
      // Np. Edge na Xboxie w trybie kursora albo strona bez https.
      // Nie wyłączamy padów na stałe: w następnej klatce próbujemy znowu.
      this.bladPadow = `${e.name}: ${e.message}`;
      return;
    }
    this.surowePady = pady;

    const widziane = new Set();
    for (let i = 0; i < pady.length; i++) {
      const pad = pady[i];
      // connected === false to pad odłączony; brak tego pola traktujemy jak podłączony
      if (!pad || pad.connected === false || !pad.buttons) continue;
      const id = 'pad' + i;
      widziane.add(id);

      let u = this.urzadzenia.get(id);
      if (!u) {
        u = new Urzadzenie(id, 'Pad ' + (i + 1), 'pad');
        this.urzadzenia.set(id, u);
      }
      if (!u.podlaczony) {
        u.podlaczony = true;
        this._emituj('podlaczono', u);
      }
      u.indeks = i;
      u.poprzednie.set(u.przyciski);
      for (let b = 0; b < LICZBA_PRZYCISKOW; b++) {
        const przycisk = pad.buttons[b];
        u.przyciski[b] = przycisk ? Math.max(przycisk.value || 0, przycisk.pressed ? 1 : 0) : 0;
      }
      const osie = pad.axes || [];
      [u.lx, u.ly] = martwaStrefa(osie[0] || 0, osie[1] || 0);
      [u.rx, u.ry] = martwaStrefa(osie[2] || 0, osie[3] || 0);
      u._policzTrzymanie(dt);
      if (u.przyciski.some((v) => v > 0.5) || Math.max(Math.abs(u.lx), Math.abs(u.ly), Math.abs(u.rx), Math.abs(u.ry)) > 0.5) {
        this.ostatniPad = performance.now();
      }
    }

    // Pady, które zniknęły
    for (const u of this.urzadzenia.values()) {
      if (u.typ === 'pad' && u.podlaczony && !widziane.has(u.id)) {
        u.podlaczony = false;
        u.przyciski.fill(0);
        u.poprzednie.fill(0);
        u.czasTrzymania.fill(0);
        u.lx = u.ly = u.rx = u.ry = 0;
        this._emituj('odlaczono', u);
      }
    }
  }

  _czytajKlawiature(dt) {
    const k = this.wcisnieteKlawisze;
    const krotkie = this.klawiszeOdOstatniejKlatki;
    const jest = (lista) => lista.some((kod) => k.has(kod) || krotkie.has(kod));
    for (const [id, uklad] of Object.entries(UKLADY_KLAWIATURY)) {
      const u = this.urzadzenia.get(id);
      u.poprzednie.set(u.przyciski);
      u.przyciski.fill(0);
      for (const [b, kody] of Object.entries(uklad.przyciski)) {
        if (jest(kody)) u.przyciski[b] = 1;
      }
      u.lx = (jest(uklad.prawo) ? 1 : 0) - (jest(uklad.lewo) ? 1 : 0);
      u.ly = (jest(uklad.dol) ? 1 : 0) - (jest(uklad.gora) ? 1 : 0);
      u._policzTrzymanie(dt);
    }
    krotkie.clear();
  }

  _czytajSztuczne(dt) {
    for (const u of this.urzadzenia.values()) {
      if (u.typ !== 'auto') continue;
      const w = u.sztuczneWejscie;
      u.poprzednie.set(u.przyciski);
      u.przyciski.fill(0);
      for (const [b, v] of Object.entries(w.przyciski)) u.przyciski[b] = v ? 1 : 0;
      u.lx = w.lx;
      u.ly = w.ly;
      u._policzTrzymanie(dt);
    }
  }

  // Krótka wibracja pada (jeśli przeglądarka i pad na to pozwalają)
  wibruj(u, sila = 0.6, czasMs = 180) {
    if (!u || u.typ !== 'pad' || !this.obslugaPadow) return false;
    try {
      const pad = navigator.getGamepads()[u.indeks];
      const silnik = pad && pad.vibrationActuator;
      if (silnik && typeof silnik.playEffect === 'function') {
        silnik.playEffect('dual-rumble', {
          startDelay: 0,
          duration: czasMs,
          strongMagnitude: sila,
          weakMagnitude: sila,
        }).catch(() => {});
        return true;
      }
    } catch (e) { /* brak wibracji to nie błąd */ }
    return false;
  }
}

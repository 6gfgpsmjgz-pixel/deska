// ============================================================
//  WYŚCIG na drewnianym torze za kamienicami
// ============================================================
//  Wejście: przejście w kamienicy na południu (napis TOR WYŚCIGOWY). Za nim
//  żółte koło startu: kto w nim stoi i naciśnie X, zaczyna wyścig. Ścigają się
//  wszyscy gracze, którzy są w kole: dwóch = kto pierwszy na mecie,
//  jeden = trening na czas (najlepszy czas zapisuje się w przeglądarce).
//  Spadnięcie z toru (w przerwę skoczni) = powrót na ostatni punkt kontrolny.

import { P } from './input.js';
import { META, PUNKTY_KONTROLNE } from './trasa.js';

export const STREFA = { x: 0, z: -244, r: 6 };   // żółte koło startu (zaraz za przejściem)
const ODLICZANIE = 3;     // s
const CZEKANIE = 45;      // s: tyle czekamy na resztę po pierwszym na mecie
const WYNIKI = 5;         // s pokazywania wyników, potem powrót do koła
const KLUCZ = 'deska-rekord-wyscigu';

export function czasNaTekst(t) {
  const d = Math.floor(t * 10);
  const m = Math.floor(d / 600);
  const s = Math.floor((d % 600) / 10);
  return `${m}:${String(s).padStart(2, '0')},${d % 10}`;
}

function wczytajRekord() {
  try {
    const v = parseFloat(localStorage.getItem(KLUCZ));
    return v > 0 ? v : 0;
  } catch {
    return 0;
  }
}

export class Wyscig {
  // numery: numery graczy (1, 2) w kolejności gracze[]
  constructor(trasa, numery) {
    this.trasa = trasa;
    this.numery = numery;
    this.stan = 'wolny';   // wolny | odliczanie | jazda | wyniki
    this.zawodnicy = [];   // { i, postep, poza, meta, czas, miejsce }
    this.czas = 0;
    this.licznik = 0;
    this.naMecie = 0;
    this.solo = false;
    this.wStrefie = numery.map(() => false);
    this.rekord = wczytajRekord();
    this.zdarzenia = [];   // { typ: 'napis' | 'wibruj' | 'kamera', i, ... }
  }

  trwa() {
    return this.stan !== 'wolny';
  }

  aktualizuj(dt, gracze, urzadzenia) {
    if (!this.trasa) return;
    this.wStrefie = gracze.map((g) => (g.pozycja.x - STREFA.x) ** 2 + (g.pozycja.z - STREFA.z) ** 2 < STREFA.r ** 2 && g.pozycja.y < 1);

    if (this.stan === 'wolny') {
      for (let i = 0; i < gracze.length; i++) {
        if (this.wStrefie[i] && urzadzenia[i] && urzadzenia[i].wlasnieWcisniety(P.X)) {
          this._start(gracze);
          break;
        }
      }
    } else if (this.stan === 'odliczanie') {
      const przed = Math.ceil(this.licznik);
      this.licznik -= dt;
      this._ustawNaStarcie(gracze);
      if (this.licznik <= 0) {
        this.stan = 'jazda';
        this.czas = 0;
        for (const z of this.zawodnicy) {
          gracze[z.i].predkosc = 5;
          this._napis(z.i, 'START!', '', this.solo ? 'Jedź na czas!' : 'Kto pierwszy na mecie?');
          this._wibruj(z.i, 0.8, 300);
        }
      } else if (Math.ceil(this.licznik) !== przed) {
        for (const z of this.zawodnicy) {
          this._napis(z.i, String(Math.ceil(this.licznik)), 'sredni');
          this._wibruj(z.i, 0.3, 120);
        }
      }
    } else if (this.stan === 'jazda') {
      this.czas += dt;
      for (const z of this.zawodnicy) if (!z.meta) this._sledz(z, gracze[z.i], dt);
      const meta = this.zawodnicy.filter((z) => z.meta);
      if (meta.length === this.zawodnicy.length || (meta.length > 0 && this.czas - meta[0].czas > CZEKANIE)) this._koniec();
    } else if (this.stan === 'wyniki') {
      this.licznik -= dt;
      if (this.licznik <= 0) this._doKola(gracze);
    }
  }

  // Przerwanie z pauzy (B): wszyscy zawodnicy wracają do koła startu
  przerwij(gracze) {
    if (!this.trwa()) return;
    for (const z of this.zawodnicy) this._napis(z.i, 'WYŚCIG PRZERWANY', 'sredni');
    this._doKola(gracze);
  }

  // Tekst paska wyścigu dla gracza i ('' = schowany)
  opis(i) {
    const z = this.zawodnicy.find((q) => q.i === i);
    if (!z) {
      if (!this.wStrefie[i]) return '';
      if (this.trwa()) return 'WYŚCIG TRWA · poczekaj na koniec';
      const rekord = this.rekord ? ` · rekord ${czasNaTekst(this.rekord)}` : '';
      if (this.numery.length === 1) return `WYŚCIG · naciśnij X: start${rekord}`;
      if (this.wStrefie.every(Boolean)) return 'WYŚCIG · X = start dla was obu!';
      return 'WYŚCIG · X = trening sam · w dwójkę: obaj wjedźcie w koło';
    }
    if (this.stan === 'odliczanie') return this.solo ? 'TRENING · uwaga…' : 'WYŚCIG · uwaga…';
    const zegar = czasNaTekst(z.meta ? z.czas : this.czas);
    const proc = Math.min(100, Math.floor((z.postep / META) * 100));
    if (this.solo) return `TRENING ${zegar} · ${proc}%` + (this.rekord ? ` · rekord ${czasNaTekst(this.rekord)}` : '');
    if (z.meta) return `META ${zegar} · ${z.miejsce}. miejsce` + (this.stan === 'jazda' ? ' · czekamy na resztę' : '');
    return `WYŚCIG ${zegar} · ${this._miejsce(z)}. miejsce · ${proc}%`;
  }

  _start(gracze) {
    this.zawodnicy = [];
    gracze.forEach((g, i) => {
      if (this.wStrefie[i]) this.zawodnicy.push({ i, postep: 0, poza: 0, meta: false, czas: 0, miejsce: 0 });
    });
    this.solo = this.zawodnicy.length === 1;
    this.stan = 'odliczanie';
    this.licznik = ODLICZANIE;
    this.naMecie = 0;
    this._ustawNaStarcie(gracze);
    for (const z of this.zawodnicy) {
      const g = gracze[z.i];
      g.energia = 1;
      g.zmeczony = false;
      this._napis(z.i, String(ODLICZANIE), 'sredni', this.solo ? 'Trening na czas' : 'Wyścig: kto pierwszy na mecie');
      this.zdarzenia.push({ typ: 'kamera', i: z.i });
    }
  }

  // Zawodnicy stoją na wieży startowej, obok siebie
  _ustawNaStarcie(gracze) {
    const ile = this.zawodnicy.length;
    this.zawodnicy.forEach((z, k) => {
      const p = this.trasa.punkt(PUNKTY_KONTROLNE[0], ile === 1 ? 0 : (k === 0 ? 1.8 : -1.8));
      gracze[z.i].ustawStart(p.x, p.z, p.kat);
    });
  }

  _sledz(z, g, dt) {
    const s = this.trasa.postep(g.pozycja);
    if (s < 0) {
      z.poza += dt;
      if (z.poza > 0.4) this._odrodz(z, g);
      return;
    }
    z.poza = 0;
    if (s > z.postep && s < z.postep + 25) z.postep = s;
    if (z.postep < META) return;
    z.meta = true;
    z.czas = this.czas;
    z.miejsce = ++this.naMecie;
    this._wibruj(z.i, 0.9, 450);
    if (this.solo) {
      const nowy = !this.rekord || z.czas < this.rekord;
      if (nowy) {
        this.rekord = z.czas;
        try { localStorage.setItem(KLUCZ, String(z.czas)); } catch { /* bez zapisu */ }
      }
      this._napis(z.i, nowy ? 'NOWY REKORD!' : 'META!', '', `Czas: ${czasNaTekst(z.czas)}` +
        (nowy ? '' : ` · rekord ${czasNaTekst(this.rekord)}`));
    } else {
      this._napis(z.i, z.miejsce === 1 ? 'WYGRANA!' : `META! ${z.miejsce}. MIEJSCE`, z.miejsce === 1 ? '' : 'sredni',
        `Czas: ${czasNaTekst(z.czas)}`);
    }
  }

  // Spadł z toru: wraca na ostatni punkt kontrolny, z rozpędem
  _odrodz(z, g) {
    let s = PUNKTY_KONTROLNE[0];
    for (const p of PUNKTY_KONTROLNE) if (p <= z.postep) s = p;
    const u = this.zawodnicy.length > 1 ? (z === this.zawodnicy[0] ? 1.5 : -1.5) : 0;
    const p = this.trasa.punkt(s, u);
    g.ustawStart(p.x, p.z, p.kat);
    g.predkosc = 11;
    z.poza = 0;
    this._napis(z.i, 'POZA TOREM', 'zly', 'Powrót na punkt kontrolny');
    this._wibruj(z.i, 0.5, 200);
    this.zdarzenia.push({ typ: 'kamera', i: z.i });
  }

  _miejsce(z) {
    let m = 1;
    for (const q of this.zawodnicy) if (q !== z && (q.meta || q.postep > z.postep)) m++;
    return m;
  }

  _koniec() {
    this.stan = 'wyniki';
    this.licznik = WYNIKI;
    if (this.solo) return;
    const lista = [...this.zawodnicy].sort((a, b) => (a.meta && b.meta ? a.miejsce - b.miejsce : a.meta ? -1 : b.meta ? 1 : b.postep - a.postep));
    const tekst = lista.map((z, k) => `${k + 1}. Gracz ${this.numery[z.i]} ${z.meta ? czasNaTekst(z.czas) : '(bez mety)'}`).join(' · ');
    for (const z of this.zawodnicy) this._napis(z.i, `WYGRYWA GRACZ ${this.numery[lista[0].i]}!`, 'sredni', tekst);
  }

  // Koniec wyścigu: zawodnicy wracają do koła startu
  _doKola(gracze) {
    this.zawodnicy.forEach((z, k) => {
      gracze[z.i].ustawStart(STREFA.x + (k === 0 ? -2 : 2), STREFA.z + 1, Math.PI);
      this.zdarzenia.push({ typ: 'kamera', i: z.i });
    });
    this.zawodnicy = [];
    this.stan = 'wolny';
  }

  _napis(i, tekst, klasa = '', maly = '') {
    this.zdarzenia.push({ typ: 'napis', i, tekst, klasa, maly });
  }

  _wibruj(i, sila, ms) {
    this.zdarzenia.push({ typ: 'wibruj', i, sila, ms });
  }
}

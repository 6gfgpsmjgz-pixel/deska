// ============================================================
//  TRIKI: lista flipów i grabów, liczenie punktów i combo
// ============================================================
//  W locie:
//    X + kierunek gałki (albo krzyżaka) = flip (deska kręci się pod nogami)
//    B + kierunek = grab (skater łapie deskę; punkty rosną, póki trzymasz B)
//    LB / RB      = szybki obrót o 180° w lewo / w prawo
//    gałka w bok  = obrót skatera
//
//  Combo = (suma punktów trików) × (liczba trików).
//  Obrót mnoży punkty trików z tego samego skoku: 180° = ×1,5, 360° = ×2, 540° = ×2,5...
//  Ten sam trik powtórzony w jednym combo daje coraz mniej: 100%, 75%, 50%, 25%.
//  Lądowanie czyste = punkty dopisane, chwiejne = −20%, wywrotka = combo przepada.

import { P } from './input.js';

// Kierunki: 0 = bez kierunku, 1..8 = góra, góra-prawo, prawo, dół-prawo, dół, dół-lewo, lewo, góra-lewo
export const NAZWY_KIERUNKOW = ['·', '↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];

// Flipy: obroty deski w pełnych obrotach (roll = wokół długiej osi, yaw = płasko, pitch = przez nos)
export const FLIPY = [
  { nazwa: 'Kopnięcie', punkty: 100, czas: 0.36, roll: 1, yaw: 0, pitch: 0 },
  { nazwa: 'Śruba', punkty: 220, czas: 0.5, roll: 2, yaw: 0, pitch: 0 },
  { nazwa: 'Tornado', punkty: 260, czas: 0.5, roll: 0, yaw: 0.5, pitch: 1 },
  { nazwa: 'Młynek', punkty: 180, czas: 0.42, roll: 1, yaw: 0.5, pitch: 0 },
  { nazwa: 'Pizza', punkty: 280, czas: 0.55, roll: 1, yaw: 1, pitch: 0 },
  { nazwa: 'Wiatrak', punkty: 150, czas: 0.4, roll: 0, yaw: 1, pitch: 0 },
  { nazwa: 'Naleśnik', punkty: 200, czas: 0.45, roll: 0, yaw: 0, pitch: 1 },
  { nazwa: 'Piętka', punkty: 110, czas: 0.36, roll: -1, yaw: 0, pitch: 0 },
  { nazwa: 'Korkociąg', punkty: 250, czas: 0.52, roll: -1, yaw: -1, pitch: 0 },
];

// Graby: która ręka łapie który punkt deski, jak deska się przechyla, co robi wolna ręka.
// Punkty chwytu: nos, ogon, palce (bok deski od strony palców), palcePrzod, palceTyl.
export const GRABY = [
  { nazwa: 'Kanapka', punkty: 150, rece: { przednia: 'palcePrzod', tylna: 'palceTyl' }, roll: -0.4 },
  { nazwa: 'Za nos', punkty: 120, rece: { przednia: 'nos' }, pitch: -0.45, wolna: 'gora' },
  { nazwa: 'Sowa', punkty: 170, rece: { przednia: 'palcePrzod' }, roll: -0.35, pitch: -0.15, wolna: 'przod' },
  { nazwa: 'Jaskółka', punkty: 160, rece: { przednia: 'palce' }, roll: -0.4, wolna: 'bok' },
  { nazwa: 'Żaba', punkty: 200, rece: { przednia: 'palcePrzod', tylna: 'palceTyl' }, roll: -0.45, kuc: 1.6 },
  { nazwa: 'Za ogon', punkty: 120, rece: { tylna: 'ogon' }, pitch: 0.45, wolna: 'gora' },
  { nazwa: 'Kangur', punkty: 180, rece: { tylna: 'ogon' }, pitch: 0.45, wolna: 'przod' },
  { nazwa: 'Rakieta', punkty: 160, rece: { tylna: 'palce' }, roll: -0.4, wolna: 'gora' },
  { nazwa: 'Żyrafa', punkty: 180, rece: { przednia: 'nos' }, pitch: -0.45, wolna: 'bok', kuc: 1.3 },
];
export const GRAB_NA_SEKUNDE = 250;   // punkty za każdą sekundę trzymania grabu
export const GRAB_MAKS_CZAS = 3;      // dłużej już nie przybywa

export const PUNKTY_OBROTU = 100;

// Grindy (jazda po barierce albo krawędzi murku): punkty bazowe + za każdą sekundę
export const GRINDY = {
  rura: { nazwa: 'Szlif', punkty: 150, naSekunde: 200 },
  porecz: { nazwa: 'Poręcz', punkty: 250, naSekunde: 250 },
  krawedz: { nazwa: 'Ślizg', punkty: 120, naSekunde: 180 },
};
export const GRIND_MAKS_CZAS = 4;      // dłużej już nie przybywa     // sam obrót bez triku: "Obrót 180" itd.

// Kierunek z gałki albo krzyżaka (krzyżak ma pierwszeństwo)
export function kierunek(wejscie) {
  let x = 0;
  let y = 0;
  if (wejscie.wcisniety(P.GORA) || wejscie.wcisniety(P.DOL) || wejscie.wcisniety(P.LEWO) || wejscie.wcisniety(P.PRAWO)) {
    x = (wejscie.wcisniety(P.PRAWO) ? 1 : 0) - (wejscie.wcisniety(P.LEWO) ? 1 : 0);
    y = (wejscie.wcisniety(P.GORA) ? 1 : 0) - (wejscie.wcisniety(P.DOL) ? 1 : 0);
  } else {
    x = wejscie.lx;
    y = -wejscie.ly;
  }
  if (Math.hypot(x, y) < 0.5) return 0;
  const sektor = Math.round(Math.atan2(x, y) / (Math.PI / 4));
  return (((sektor % 8) + 8) % 8) + 1;
}

// Obrót w stopniach zaliczany do punktów (z małą tolerancją: 145° liczy się jak 180°)
export function zaliczonyObrot(radiany) {
  const stopnie = (Math.abs(radiany) * 180) / Math.PI;
  return Math.floor((stopnie + 35) / 180) * 180;
}

const POWTORZENIA = [1, 0.75, 0.5, 0.25];

export class Combo {
  constructor() {
    this.wyczysc();
  }

  wyczysc() {
    this.wpisy = [];            // { nazwa, punkty, idLotu, powtorzenie }
    this.obroty = new Map();    // idLotu → zaliczony obrót w stopniach
    this.loty = [];             // kolejność skoków w combo
  }

  get aktywne() {
    if (this.wpisy.length > 0) return true;
    for (const s of this.obroty.values()) if (s >= 180) return true;
    return false;
  }

  _lot(id) {
    if (!this.loty.includes(id)) this.loty.push(id);
  }

  dodaj(nazwa, punkty, idLotu) {
    this._lot(idLotu);
    const ile = this.wpisy.filter((w) => w.nazwa === nazwa).length;
    const wpis = { nazwa, punkty, idLotu, powtorzenie: POWTORZENIA[Math.min(ile, POWTORZENIA.length - 1)] };
    this.wpisy.push(wpis);
    return wpis;
  }

  ustawObrot(idLotu, stopnie) {
    if (stopnie >= 180) this._lot(idLotu);
    this.obroty.set(idLotu, stopnie);
  }

  // { suma, liczba, wynik, tekst }
  policz() {
    let suma = 0;
    let liczba = 0;
    const czesci = [];
    for (const id of this.loty) {
      const obrot = this.obroty.get(id) || 0;
      const mnoznik = obrot >= 180 ? 1 + 0.5 * Math.floor(obrot / 180) : 1;
      const wLocie = this.wpisy.filter((w) => w.idLotu === id);
      if (wLocie.length === 0) {
        if (obrot >= 180) {
          suma += PUNKTY_OBROTU * mnoznik;
          liczba += 1;
          czesci.push(`Obrót ${obrot}`);
        }
        continue;
      }
      wLocie.forEach((w, i) => {
        suma += w.punkty * w.powtorzenie * mnoznik;
        liczba += 1;
        czesci.push(i === 0 && obrot >= 180 ? `${w.nazwa} ${obrot}` : w.nazwa);
      });
    }
    suma = Math.round(suma);
    return { suma, liczba, wynik: suma * liczba, tekst: czesci.join(' + ') };
  }
}

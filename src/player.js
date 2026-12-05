// ============================================================
//  GRACZ: skater na desce (etap 4: triki, punkty i combo)
// ============================================================
//  Na ziemi deska jedzie wzdłuż powierzchni: pod górę zwalnia,
//  w dół przyspiesza, a gdy teren ucieka spod kół (koniec kickera,
//  krawędź quarter pipe'a), wylatuje w powietrze. Na stromym quarter
//  pipe'ie leci pionowo w górę i sama obraca się do zjazdu.
//
//  Ollie: trzymasz A = kucasz (dłużej = wyżej), puszczasz = skok.
//  W locie gałka obraca skatera. Przy lądowaniu liczy się kąt deski
//  względem kierunku lotu: prosto = czysto, trochę krzywo = chwiejnie,
//  za krzywo = wywrotka. Wywrotka także po uderzeniu w ścianę z pędem.
//
//  Triki w locie (lista i punkty w triki.js): X + kierunek = flip,
//  B + kierunek = grab (trzymasz B), LB/RB = szybki obrót o 180°.
//  Lądowanie w trakcie flipa albo z wciśniętym B = wywrotka.
//
//  Speed (RT): mocne odpychanie do większej prędkości. Zużywa pasek
//  energii, który sam się odnawia, a udane combo go dopełnia.

import * as THREE from 'three';
import { P } from './input.js';
import { pobierzTeksturaCienia } from './world.js';
import { ModelSkatera } from './skater.js';
import { FLIPY, GRABY, GRAB_NA_SEKUNDE, GRAB_MAKS_CZAS, GRINDY, GRIND_MAKS_CZAS, Combo, kierunek, zaliczonyObrot } from './triki.js';
import { zlapPorecz } from './poreczy.js';

// Wszystkie liczby jazdy w jednym miejscu: łatwo stroić po testach z padem
export const JAZDA = {
  maksPchanie: 13,       // m/s (~47 km/h): do tej prędkości można się odpychać nogą
  maksPredkosc: 22,      // m/s: limit przy zjazdach z ramp
  maksWstecz: 3,         // m/s
  zwlokaWstecz: 0.5,     // s: tyle trzeba trzymać gałkę w dół na postoju, żeby jechać do tyłu
  przyspieszenie: 11,    // m/s² przy gałce do końca
  hamowanie: 16,         // m/s²
  tarcie: 0.5,           // m/s² zwalnianie bez gazu
  opor: 0.003,           // opór powietrza (razy prędkość do kwadratu)
  skret: 2.6,            // rad/s
  skokMin: 5.5,          // m/s w górę: krótkie stuknięcie A (~0,7 m)
  skokMaks: 8.5,         // m/s w górę: A trzymane do pełna (~1,6 m)
  czasLadowaniaSkoku: 0.35, // s trzymania A do pełnej siły skoku
  spoznionyOllie: 0.15,  // s po wyjeździe z krawędzi, kiedy A jeszcze dobija wybicie
  obrotWPowietrzu: 4.2,  // rad/s: obrót skatera gałką w locie
  katChwiejny: 0.52,     // rad (~30°): od tego kąta lądowanie jest chwiejne
  katWywrotki: 1.13,     // rad (~65°): od tego kąta lądowanie kończy się wywrotką
  uderzenieWywrotka: 8,  // m/s: uderzenie w ścianę szybciej = wywrotka
  ladowanieWywrotka: 20, // m/s: uderzenie o ziemię szybciej (upadek z ~9 m) = wywrotka; skok ze speedem z kickera (~6 m) jest jeszcze OK
  czasWywrotki: 1.5,     // s leżenia i wstawania
  obrotSzybki: 9,        // rad/s: obrót o 180° po naciśnięciu LB/RB (~0,35 s)
  flipGotowy: 0.85,      // flip skończony w tylu procentach przy lądowaniu = liczy się bez kary
  flipChwiejny: 0.6,     // mniej = wywrotka, pomiędzy = chwiejnie
  grabBezKary: 0.12,     // s: grab złapany tuż przed lądowaniem nie powoduje wywrotki
  grawitacja: 22,        // m/s² w locie (więcej niż na Ziemi: skoki są szybsze i bardziej "zręcznościowe")
  grawitacjaRampa: 15,   // m/s² na pochyłości (słabsza: rampy nie zjadają tyle prędkości)
  promien: 0.6,          // m, do rozpychania graczy
  stopien: 0.3,          // m: najwyższy uskok, na który deska wjedzie sama
  stopienWPowietrzu: 0.5,
  katVert: 1.4,          // nachylenie (tangens ~55°), od którego wybicie z rampy leci pionowo
  cofniecieVert: 0.35,   // m/s: o tyle lot z quarter pipe'a jest cofany nad rampę
  zakretRampa: 1.5,      // jak mocno pochyłość w bok skręca deskę w dół
  sprintPrzyspieszenie: 22, // m/s² ze speedem (RT)
  maksSprint: 20,        // m/s (~72 km/h): do tej prędkości rozpędza speed
  energiaZuzycie: 0.11,  // pasek SPEED na sekundę speedu (pełny wystarcza na ~9 s)
  energiaOdnowa: 0.14,   // na sekundę bez speedu (od zera do pełna ~7 s)
  energiaPoZmeczeniu: 0.25, // po opróżnieniu paska speed działa znowu od tylu
  pompowanie: 7,         // m/s²: gałka do przodu na zjeździe (np. z garbu pumptracku) dodaje prędkości
  maksPompowanie: 15,    // m/s: do tej prędkości działa pompowanie
  tarcieGrinda: 0.8,     // m/s²: zwalnianie na barierce
  bonusSkok: 1.3,        // napój SKOK: tyle razy mocniejsze wybicie (skok ~1,7 raza wyżej)
  energiaZaCombo: 2000,  // combo za tyle punktów dopełnia cały pasek (najwyżej pół paska naraz)
};

const KROK = 1 / 120;     // fizyka liczona w stałych małych krokach (stabilnie przy każdym FPS)
const PI = Math.PI;

const _wektor = new THREE.Vector3();
const _grad = [0, 0];
const _gradTyl = [0, 0];
const _gGr = [0, 0];
const _pkt = [0, 0, 0];
const _n = new THREE.Vector3();
const _f = new THREE.Vector3();
const _x = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _qCel = new THREE.Quaternion();
const _qPow = new THREE.Quaternion();
const GORA = new THREE.Vector3(0, 1, 0);

function zawin(a) {
  while (a > PI) a -= 2 * PI;
  while (a < -PI) a += 2 * PI;
  return a;
}

export class Gracz {
  constructor(nr, kolor, swiat) {
    this.nr = nr;
    this.kolor = kolor;
    this.swiat = swiat;
    this.pozycja = new THREE.Vector3();
    this.kat = 0;              // kierunek deski (0 = oś +Z)
    this.predkosc = 0;         // na ziemi: m/s wzdłuż deski (ujemna = do tyłu); w powietrzu: prędkość pozioma
    this.v = new THREE.Vector3(); // prędkość w powietrzu
    this.naZiemi = true;
    this.podloze = 0;          // wysokość powierzchni pod graczem
    this.czasPostoju = 0;      // jak długo hamujemy na postoju
    this.chlodzenieUderzenia = 0;
    this.obrotPozostaly = 0;   // automatyczny obrót w locie z quarter pipe'a (rad)
    this.obrotTempo = 0;
    this.lotVert = false;      // lot pionowy z quarter pipe'a (ląduje miękko)
    this.ladujeSkok = false;   // A wciśnięte, skater kuca
    this.trzymanieA = 0;
    this.zOllie = false;       // obecny lot zaczął się od ollie
    this.czasWPowietrzu = 0;
    this.tempoObrotu = 0;      // obrót gałką w locie (rad/s, wygładzony)
    this.wywrotka = 0;         // s do końca wywrotki (0 = jedzie)
    this.czasOdOllie = 9;
    this.czasOdLadowania = 9;
    this.pcha = false;         // do animacji
    this.hamuje = false;
    this.skret = 0;
    this.galka = 0;            // wychylenie gałki (0..1)
    // Triki
    this.flip = null;          // { def, czas }
    this.grab = null;          // { def, czas, wpis }
    this.zatrzaskGalki = false; // gałka wychylona do wyboru triku: nie obraca, dopóki nie wróci na środek
    this.obrotZadany = 0;      // pozostały obrót z LB/RB (rad)
    this.obrotGracza = 0;      // obrót wykonany przez gracza w tym skoku (rad), do punktów
    this.idLotu = 0;
    this.combo = new Combo();
    this.punkty = 0;
    // Grind: { porecz, s, kier, v, czas, def, wpis } albo null
    this.grind = null;
    this.poGrindzie = 0;       // s, przez które nie łapie znowu barierki
    this.magnes = false;       // Y trzymane: łatwiej trafić na barierkę
    this.bonusy = { skok: 0, speed: 0 };   // ile sekund jeszcze działa napój
    // Speed (RT)
    this.energia = 1;          // pasek SPEED (0..1)
    this.zmeczony = false;     // pasek opróżniony: speed nie działa, aż trochę się odnowi
    this.chceSprint = false;
    this.sprint = false;       // speed właśnie działa (do HUD i animacji)
    this.zdarzenia = [];       // { typ: 'uderzenie' | 'ladowanie' | 'chwiejnie' | 'wywrotka' | 'combo', ... }
    this.model = this._zbudujModel();
    swiat.scena.add(this.model);
  }

  get kierunek() {
    return _wektor.set(Math.sin(this.kat), 0, Math.cos(this.kat));
  }

  // Prędkość do licznika km/h (w locie razem z pionową)
  get predkoscCalkowita() {
    return this.naZiemi ? Math.abs(this.predkosc) : this.v.length();
  }

  get vy() {
    return this.naZiemi ? 0 : this.v.y;
  }

  ustawStart(x, z, kat) {
    this.pozycja.set(x, this.swiat.wysokosc(x, z), z);
    this.kat = kat;
    this.predkosc = 0;
    this.v.set(0, 0, 0);
    this.naZiemi = true;
    this.obrotPozostaly = 0;
    this.wywrotka = 0;
    this.ladujeSkok = false;
    this.tempoObrotu = 0;
    this.flip = null;
    this.grab = null;
    this.grind = null;
    this.bonusy.skok = 0;
    this.bonusy.speed = 0;
    this.obrotZadany = 0;
    this.zatrzaskGalki = false;
    this.combo.wyczysc();
    this.energia = 1;
    this.zmeczony = false;
    this.sprint = false;
    this._odswiezModel(0, true);
  }

  usun(swiat) {
    swiat.scena.remove(this.model);
  }

  // wejscie = Urzadzenie albo null (np. gdy pad odłączony)
  aktualizuj(dt, wejscie, swiat = this.swiat) {
    const J = JAZDA;
    let lx = wejscie ? wejscie.lx : 0;
    let ly = wejscie ? wejscie.ly : 0;
    this.chlodzenieUderzenia = Math.max(0, this.chlodzenieUderzenia - dt);
    this.czasOdOllie += dt;
    this.czasOdLadowania += dt;
    this.poGrindzie = Math.max(0, this.poGrindzie - dt);
    this.bonusy.skok = Math.max(0, this.bonusy.skok - dt);
    this.bonusy.speed = Math.max(0, this.bonusy.speed - dt);
    this.magnes = !!(wejscie && this.wywrotka <= 0 && wejscie.wcisniety(P.Y));

    if (this.wywrotka > 0) {
      // Leży: sterowanie nie działa
      lx = 0;
      ly = 0;
      this.ladujeSkok = false;
      this.wywrotka -= dt;
      if (this.wywrotka <= 0) {
        if (this.naZiemi) this._wstan();
        else this.wywrotka = 0.01;   // wstaje dopiero na ziemi
      }
    } else if (wejscie) {
      // Ollie: A wciśnięte = kucanie, puszczone = skok
      if (wejscie.wlasnieWcisniety(P.A)) {
        this.ladujeSkok = true;
        this.trzymanieA = 0;
      }
      if (this.ladujeSkok) {
        if (wejscie.wcisniety(P.A)) {
          this.trzymanieA += dt;
        } else {
          this.ladujeSkok = false;
          const sila = Math.min(1, this.trzymanieA / J.czasLadowaniaSkoku);
          const skok = (J.skokMin + (J.skokMaks - J.skokMin) * sila) * (this.bonusy.skok > 0 ? J.bonusSkok : 1);
          if (this.grind) {
            this._zeskok(skok);
          } else if (this.naZiemi) {
            this._ollie(swiat, skok);
          } else if (!this.zOllie && this.czasWPowietrzu < J.spoznionyOllie) {
            // Puszczone tuż za krawędzią rampy: dobicie wybicia
            this.v.y += skok * 0.85;
            this.zOllie = true;
            this.czasOdOllie = 0;
          }
        }
      }

      // Triki w locie
      if (!this.naZiemi && !this.grind) {
        const wolne = !this.flip && !this.grab;
        if (wolne && wejscie.wlasnieWcisniety(P.X)) this._zacznijFlip(kierunek(wejscie));
        else if (wolne && wejscie.wlasnieWcisniety(P.B)) this._zacznijGrab(kierunek(wejscie));
        if (wejscie.wlasnieWcisniety(P.LB)) this.obrotZadany += PI;
        if (wejscie.wlasnieWcisniety(P.RB)) this.obrotZadany -= PI;
      }
      if (this.grab && !wejscie.wcisniety(P.B)) this._zakonczGrab();
    }

    // Postęp trików
    if (this.flip) {
      this.flip.czas += dt;
      if (this.flip.czas >= this.flip.def.czas) this.flip = null;
    }
    if (this.grab) {
      this.grab.czas += dt;
      this.grab.wpis.punkty = this._punktyGrabu(this.grab);
    }
    this.galka = Math.hypot(lx, ly);
    const gaz = Math.max(0, -ly);
    const hamulec = Math.max(0, ly);
    this.skret = lx;
    this.pcha = false;
    this.hamuje = this.naZiemi && hamulec > 0.2 && this.predkosc > 0.5;

    // Speed (RT): działa w krokach jazdy po ziemi (tam zużywa energię)
    const rt = wejscie && this.wywrotka <= 0 ? wejscie.wartosc(P.RT) : 0;
    this.chceSprint = rt > 0.3 && !this.zmeczony && !this.ladujeSkok && hamulec < 0.2;
    this.sprint = false;

    const kroki = Math.max(1, Math.ceil(dt / KROK - 1e-6));
    const h = dt / kroki;
    for (let i = 0; i < kroki; i++) {
      if (this.grind) this._krokGrind(h);
      else if (this.naZiemi) this._krokZiemia(h, lx, gaz, hamulec, swiat);
      else this._krokPowietrze(h, lx, swiat);
      if (swiat && swiat.ogranicz) swiat.ogranicz(this);
    }

    if (!this.sprint) this.energia = Math.min(1, this.energia + J.energiaOdnowa * dt);
    if (this.zmeczony && this.energia >= J.energiaPoZmeczeniu) this.zmeczony = false;

    this._odswiezModel(dt);
  }

  _wstan() {
    this.wywrotka = 0;
    this.predkosc = 0;
    this.czasOdLadowania = 0;
  }

  // powod: 'sciana' | 'krzywo' | 'twardo' | 'flip' | 'grab'
  _wywroc(powod = '') {
    if (this.wywrotka > 0) return;
    this.wywrotka = JAZDA.czasWywrotki;
    this.ladujeSkok = false;
    this.tempoObrotu = 0;
    this.obrotPozostaly = 0;
    this.obrotZadany = 0;
    this.flip = null;
    this.grab = null;
    this.grind = null;
    // Combo przepada
    const c = this.combo.aktywne ? this.combo.policz() : null;
    this.combo.wyczysc();
    this.zdarzenia.push({ typ: 'wywrotka', sila: 1, powod, stracone: c ? c.wynik : 0, tekst: c ? c.tekst : '' });
  }

  // ---------- Triki ----------
  _zacznijFlip(k) {
    const def = FLIPY[k];
    this.flip = { def, czas: 0 };
    this.combo.dodaj(def.nazwa, def.punkty, this.idLotu);
    if (k !== 0) this.zatrzaskGalki = true;
  }

  _zacznijGrab(k) {
    const def = GRABY[k];
    this.grab = { def, czas: 0, wpis: this.combo.dodaj(def.nazwa, def.punkty, this.idLotu) };
    if (k !== 0) this.zatrzaskGalki = true;
  }

  _punktyGrabu(g) {
    return Math.round(g.def.punkty + GRAB_NA_SEKUNDE * Math.min(GRAB_MAKS_CZAS, g.czas));
  }

  _zakonczGrab() {
    if (!this.grab) return;
    this.grab.wpis.punkty = this._punktyGrabu(this.grab);
    this.grab = null;
  }

  // Udane lądowanie: punkty z combo trafiają na konto (chwiejne = −20%)
  _zakonczCombo(ocena) {
    if (!this.combo.aktywne) return;
    const { wynik, tekst } = this.combo.policz();
    const zdobyte = ocena === 'chwiejnie' ? Math.round(wynik * 0.8) : wynik;
    this.punkty += zdobyte;
    // Udane triki dopełniają pasek SPEED
    this.energia = Math.min(1, this.energia + Math.min(0.5, zdobyte / JAZDA.energiaZaCombo));
    this.zdarzenia.push({ typ: 'combo', ocena, punkty: zdobyte, tekst });
    this.combo.wyczysc();
  }

  // ---------- Jazda po powierzchni ----------
  _krokZiemia(h, lx, gaz, hamulec, swiat) {
    const J = JAZDA;
    const p = this.pozycja;
    const g = swiat.nachylenie(p.x, p.z, _grad);
    let s = this.predkosc;

    // Nachylenie wzdłuż deski (gh > 0 = pod górę)
    let fx = Math.sin(this.kat);
    let fz = Math.cos(this.kat);
    let gh = g[0] * fx + g[1] * fz;
    let cosT = 1 / Math.sqrt(1 + gh * gh);
    let sinT = gh * cosT;

    // Grawitacja: pod górę zwalnia, w dół przyspiesza
    s -= J.grawitacjaRampa * sinT * h;

    if (this.chceSprint && Math.abs(gh) < 0.6) {
      // Speed: szybkie odpychanie do większej prędkości, kosztem paska energii
      this.sprint = true;
      if (this.bonusy.speed <= 0) this.energia -= J.energiaZuzycie * h;
      if (this.energia <= 0) {
        this.energia = 0;
        this.zmeczony = true;
        this.chceSprint = false;
      }
      if (s < J.maksSprint) {
        s = Math.min(J.maksSprint, s + J.sprintPrzyspieszenie * h);
        if (s < J.maksSprint - 0.2) this.pcha = true;
      }
    } else if (gaz > 0 && Math.abs(gh) < 0.3 && s < J.maksPchanie) {
      // Odpychanie nogą: tylko na płaskim albo łagodnej pochyłości
      s = Math.min(J.maksPchanie, s + J.przyspieszenie * gaz * h);
      if (gaz > 0.2 && s < J.maksPchanie - 0.2 && !this.ladujeSkok) this.pcha = true;
    }

    // Pompowanie: gałka do przodu na zjeździe (z garbu, z bandy) dodaje prędkości
    if (gaz > 0 && gh < -0.05 && s > 0 && s < J.maksPompowanie) {
      s = Math.min(J.maksPompowanie, s + J.pompowanie * gaz * Math.min(1, -gh * 3) * h);
    }

    // Hamowanie i jazda do tyłu
    if (hamulec > 0) {
      if (s > 0.3) {
        s = Math.max(0, s - J.hamowanie * hamulec * h);
        this.czasPostoju = 0;
      } else if (s < -J.maksWstecz - 0.3) {
        s = Math.min(0, s + J.hamowanie * hamulec * h);
      } else if (Math.abs(gh) < 0.1) {
        // Deska najpierw staje. Do tyłu rusza dopiero, gdy gałka
        // jest dalej trzymana w dół (przydaje się, żeby odjechać od ściany)
        this.czasPostoju += h;
        if (this.czasPostoju > J.zwlokaWstecz && s > -J.maksWstecz) {
          s = Math.max(-J.maksWstecz, s - 4 * hamulec * h);
        }
      }
    } else {
      this.czasPostoju = 0;
    }

    // Tarcie kółek i opór powietrza
    const tarcie = (J.tarcie + (this.wywrotka > 0 ? 7 : 0) + J.opor * s * s) * h;
    if (Math.abs(s) <= tarcie) {
      if (gaz === 0 && hamulec === 0) s = 0;
    } else {
      s -= Math.sign(s) * tarcie;
    }
    s = Math.max(-J.maksPredkosc, Math.min(J.maksPredkosc, s));

    // Skręt gałką
    const silaSkretu = 0.35 + 0.65 * Math.min(1, Math.abs(s) / 5);
    this.kat -= lx * J.skret * silaSkretu * h;

    // Jadąc w poprzek pochyłości, deska sama skręca w dół (tym słabiej, im szybciej)
    const wBok = -(g[0] * Math.cos(this.kat) - g[1] * Math.sin(this.kat));
    if (Math.abs(wBok) > 0.05) {
      const tempo = (J.zakretRampa * Math.max(-3, Math.min(3, wBok))) / (1 + Math.abs(s) * 0.15);
      this.kat += (s >= 0 ? tempo : -tempo) * h;
    }

    // Toczenie się tyłem z rampy: deska obraca się przodem do kierunku jazdy
    fx = Math.sin(this.kat);
    fz = Math.cos(this.kat);
    gh = g[0] * fx + g[1] * fz;
    if (s < -0.5 && (Math.abs(gh) > 0.15 || s < -J.maksWstecz - 0.5)) {
      this.kat = zawin(this.kat + PI);
      s = -s;
      fx = -fx;
      fz = -fz;
      gh = -gh;
    }
    cosT = 1 / Math.sqrt(1 + gh * gh);
    sinT = gh * cosT;

    // Ruch poziomy
    const krok = s * cosT * h;
    let nx = p.x + fx * krok;
    let nz = p.z + fz * krok;
    let hn = swiat.wysokosc(nx, nz);

    if (hn > p.y + J.stopien && Math.abs(krok) > 1e-6) {
      // Ściana (skrzynia, tył kickera, murek): ślizgamy się wzdłuż niej albo odbijamy
      const mx = fx * krok;
      const mz = fz * krok;
      const dl = Math.abs(krok);
      const okX = swiat.wysokosc(nx, p.z) <= p.y + J.stopien;
      const okZ = swiat.wysokosc(p.x, nz) <= p.y + J.stopien;
      let zablokowane;
      if (okX && (!okZ || Math.abs(mx) >= Math.abs(mz))) {
        nz = p.z;
        zablokowane = Math.abs(mz) / dl;
      } else if (okZ) {
        nx = p.x;
        zablokowane = Math.abs(mx) / dl;
      } else {
        nx = p.x;
        nz = p.z;
        zablokowane = 1;
      }
      hn = swiat.wysokosc(nx, nz);
      if (zablokowane > 0.8) {
        // Prosto w ścianę: mocne zatrzymanie i lekkie odbicie, a z dużym pędem wywrotka
        this._uderzenie(Math.abs(s));
        if (Math.abs(s) > J.uderzenieWywrotka) this._wywroc('sciana');
        s *= -0.15;
      } else {
        // Po skosie: deska ustawia się wzdłuż ściany i traci część prędkości
        const rx = nx - p.x;
        const rz = nz - p.z;
        if (Math.abs(rx) + Math.abs(rz) > 1e-7) {
          this.kat = s >= 0 ? Math.atan2(rx, rz) : Math.atan2(-rx, -rz);
          fx = Math.sin(this.kat);
          fz = Math.cos(this.kat);
        }
        s *= 1 - zablokowane * 0.6;
        if (zablokowane > 0.45) this._uderzenie(Math.abs(s) * zablokowane);
      }
    }

    // Czy teren nie ucieka spod kół szybciej, niż deska by spadała? Jeśli tak: lot.
    const vy = s * sinT;
    const balistycznie = p.y + vy * h - 0.5 * J.grawitacja * h * h;
    p.x = nx;
    p.z = nz;
    this.predkosc = s;
    if (hn < balistycznie - 0.012) {
      // Kąt wybicia bierzemy z odcinka tuż przed krawędzią: na samej krawędzi
      // (np. koniec łuku quarter pipe'a) średnie nachylenie jest zaniżone
      const kier = s >= 0 ? 1 : -1;
      const gt = swiat.nachylenie(p.x - fx * kier * 0.15, p.z - fz * kier * 0.15, _gradTyl);
      const ght = gt[0] * fx + gt[1] * fz;
      const ghL = Math.abs(ght) > Math.abs(gh) ? ght : gh;
      const cosL = 1 / Math.sqrt(1 + ghL * ghL);
      p.y = balistycznie;
      this.v.set(fx * s * cosL, s * ghL * cosL, fz * s * cosL);
      this._wybicie(Math.hypot(gt[0], gt[1]) > Math.hypot(g[0], g[1]) ? gt : g);
    } else {
      p.y = hn;
    }
  }

  // Ollie (A): skok z powierzchni, z zachowaniem pędu
  _ollie(swiat, skok) {
    const p = this.pozycja;
    const g = swiat.nachylenie(p.x, p.z, _grad);
    const fx = Math.sin(this.kat);
    const fz = Math.cos(this.kat);
    const gh = g[0] * fx + g[1] * fz;
    const cosT = 1 / Math.sqrt(1 + gh * gh);
    const s = this.predkosc;
    this.v.set(fx * s * cosT, s * gh * cosT + skok, fz * s * cosT);
    p.y += 0.01;
    this._wybicie(g);
    this.zOllie = true;
    this.czasOdOllie = 0;
  }

  // Start lotu. Ze stromego quarter pipe'a lecimy pionowo w górę i wracamy na rampę.
  _wybicie(g) {
    const J = JAZDA;
    this.naZiemi = false;
    this.obrotPozostaly = 0;
    this.lotVert = false;
    this.zOllie = false;
    this.czasWPowietrzu = 0;
    this.tempoObrotu = 0;
    this.obrotGracza = 0;
    this.obrotZadany = 0;
    this.zatrzaskGalki = false;
    this.idLotu++;
    const k = Math.hypot(g[0], g[1]);
    if (k > J.katVert) {
      const ux = g[0] / k;   // kierunek "pod górę" rampy
      const uz = g[1] / k;
      const wGore = this.v.x * ux + this.v.z * uz;
      if (wGore > 0) {
        this.v.x -= ux * (wGore + J.cofniecieVert);
        this.v.z -= uz * (wGore + J.cofniecieVert);
        this.lotVert = true;
        // W locie deska obraca się o 180°, żeby wylądować przodem do zjazdu
        const czasLotu = Math.max(0.3, (2 * Math.max(0, this.v.y)) / J.grawitacja);
        const cel = Math.atan2(-ux, -uz);
        let roznica = zawin(cel - this.kat);
        if (Math.abs(Math.abs(roznica) - PI) < 0.05) roznica = PI; // dokładnie pod górę: obrót w jedną stronę
        this.obrotPozostaly = roznica;
        this.obrotTempo = Math.abs(roznica) / (czasLotu * 0.75);
      }
    }
    this.predkosc = Math.hypot(this.v.x, this.v.z);
  }

  // ---------- Lot ----------
  _krokPowietrze(h, lx, swiat) {
    const J = JAZDA;
    const p = this.pozycja;
    const v = this.v;
    v.y -= J.grawitacja * h;

    this.czasWPowietrzu += h;

    // Gałka obraca skatera w locie (kierunek lotu się nie zmienia).
    // Po wybraniu triku gałką obrót czeka, aż gałka wróci na środek.
    if (this.zatrzaskGalki && this.galka < 0.3) this.zatrzaskGalki = false;
    const celObrotu = this.zatrzaskGalki ? 0 : -lx * J.obrotWPowietrzu;
    this.tempoObrotu += (celObrotu - this.tempoObrotu) * Math.min(1, h * 12);
    let obrot = this.tempoObrotu * h;
    // Szybki obrót z LB/RB
    if (this.obrotZadany !== 0) {
      const d = Math.sign(this.obrotZadany) * Math.min(Math.abs(this.obrotZadany), J.obrotSzybki * h);
      this.obrotZadany -= d;
      obrot += d;
    }
    this.kat += obrot;
    this.obrotGracza += obrot;
    if (this.wywrotka <= 0) this.combo.ustawObrot(this.idLotu, zaliczonyObrot(this.obrotGracza));

    // Automatyczny obrót nad quarter pipe'em
    if (this.obrotPozostaly !== 0) {
      const d = Math.sign(this.obrotPozostaly) * Math.min(Math.abs(this.obrotPozostaly), this.obrotTempo * h);
      this.kat += d;
      this.obrotPozostaly -= d;
    }

    let nx = p.x + v.x * h;
    let nz = p.z + v.z * h;
    const ny = p.y + v.y * h;
    let hn = swiat.wysokosc(nx, nz);

    if (hn > p.y + J.stopienWPowietrzu) {
      // Ściana w locie: zatrzymujemy ruch w jej stronę
      const predkoscPrzed = Math.hypot(v.x, v.z);
      const okX = swiat.wysokosc(nx, p.z) <= p.y + J.stopienWPowietrzu;
      const okZ = swiat.wysokosc(p.x, nz) <= p.y + J.stopienWPowietrzu;
      if (!okX) { nx = p.x; v.x *= -0.2; }
      if (!okZ) { nz = p.z; v.z *= -0.2; }
      if (okX && okZ) { nx = p.x; nz = p.z; v.x *= -0.2; v.z *= -0.2; }
      hn = swiat.wysokosc(nx, nz);
      this._uderzenie(predkoscPrzed);
      if (predkoscPrzed > J.uderzenieWywrotka) this._wywroc('sciana');
    }

    // Barierka albo krawędź murku pod deską: grind
    if (v.y <= 0 && this.wywrotka <= 0 && this.poGrindzie <= 0 && swiat.poreczy && !this.grab &&
        (!this.flip || this.flip.czas >= this.flip.def.czas * J.flipGotowy)) {
      const z = zlapPorecz(swiat.poreczy, p.y, nx, ny, nz, v.x, v.z, this.kat, this.magnes);
      if (z) {
        this._zacznijGrind(z);
        return;
      }
    }

    p.set(nx, ny, nz);
    this.predkosc = Math.hypot(v.x, v.z);
    if (ny <= hn) this._ladowanie(hn, swiat);
  }

  // Zebrany napój (bonusy.js): rodzaj 'skok' albo 'speed', czas w sekundach
  dajBonus(rodzaj, czas) {
    this.bonusy[rodzaj] = czas;
    if (rodzaj === 'speed') {
      this.energia = 1;
      this.zmeczony = false;
    }
    this.zdarzenia.push({ typ: 'bonus', rodzaj });
  }

  // ---------- Grind (jazda po barierce) ----------
  _zacznijGrind({ porecz, s, kier }) {
    const o = porecz.odcinek(s);
    const wzdluz = (this.v.x * o.dx + this.v.z * o.dz) * kier;
    const def = porecz.rodzaj === 'krawedz' ? GRINDY.krawedz : porecz.nachylona ? GRINDY.porecz : GRINDY.rura;
    this.flip = null;
    this.obrotZadany = 0;
    this.obrotPozostaly = 0;
    this.tempoObrotu = 0;
    this.zatrzaskGalki = false;
    this.grind = { porecz, s, kier, v: Math.max(2.5, wzdluz), czas: 0, def, wpis: this.combo.dodaj(def.nazwa, def.punkty, this.idLotu) };
    this.zdarzenia.push({ typ: 'ladowanie', sila: 0.3 });
    this._krokGrind(0);
  }

  _krokGrind(h) {
    const J = JAZDA;
    const g = this.grind;
    const r = g.porecz;
    // Na barierce w dół przyspiesza, pod górę zwalnia, do tego tarcie
    const nach = r.odcinek(g.s).nach * g.kier;
    g.v -= (J.grawitacjaRampa * nach / Math.sqrt(1 + nach * nach) + J.tarcieGrinda) * h;
    g.czas += h;
    g.wpis.punkty = Math.round(g.def.punkty + g.def.naSekunde * Math.min(GRIND_MAKS_CZAS, g.czas));
    g.s += g.v * g.kier * h;
    const koniec = g.s < 0 || g.s > r.dlugosc;
    const o = r.punkt(Math.max(0, Math.min(r.dlugosc, g.s)), _pkt);
    const dx = o.dx * g.kier;
    const dz = o.dz * g.kier;
    this.pozycja.set(_pkt[0], _pkt[1] + 0.02, _pkt[2]);
    this.kat = Math.atan2(dx, dz);
    this.v.set(dx * g.v, o.nach * g.kier * g.v, dz * g.v);
    this.predkosc = g.v;
    if (koniec || g.v < 0.8) this._zakonczGrind();
  }

  // Koniec barierki (albo za wolno): dalej lot, nowy skok w combo
  _zakonczGrind() {
    if (!this.grind) return;
    this.grind = null;
    this.poGrindzie = 0.3;
    this.pozycja.y += 0.03;
    _gGr[0] = 0;
    _gGr[1] = 0;
    this._wybicie(_gGr);
  }

  // A na barierce: zeskok (ollie z barierki)
  _zeskok(skok) {
    this.v.y = Math.max(0, this.v.y) + skok * 0.8;
    this._zakonczGrind();
    this.zOllie = true;
    this.czasOdOllie = 0;
  }

  // Lądowanie: prędkość lotu "rzutowana" na powierzchnię (łagodne lądowanie na rampie nic nie traci).
  // Ocena: deska prosto względem kierunku lotu = czysto, trochę krzywo = chwiejnie, bardzo krzywo = wywrotka.
  _ladowanie(hn, swiat) {
    const J = JAZDA;
    const p = this.pozycja;
    const v = this.v;
    p.y = hn;
    const g = swiat.nachylenie(p.x, p.z, _grad);

    // Siła uderzenia = prędkość w stronę powierzchni (prostopadle do niej)
    const n = _n.set(-g[0], 1, -g[1]).normalize();
    const wPowierzchnie = -(v.x * n.x + v.y * n.y + v.z * n.z);

    let ocena = 'czysto';
    let powod = '';
    if (this.wywrotka <= 0) {
      // Kierunek odniesienia: kierunek lotu, a po locie pionowym z rampy: w dół rampy
      let katOdn = null;
      const vPoziomo = Math.hypot(v.x, v.z);
      if (this.lotVert) {
        if (Math.hypot(g[0], g[1]) > 0.3) katOdn = Math.atan2(-g[0], -g[1]);
      } else if (vPoziomo > 2.5) {
        katOdn = Math.atan2(v.x, v.z);
      }
      if (katOdn !== null) {
        let odchylenie = Math.abs(zawin(this.kat - katOdn));
        if (odchylenie > PI / 2) {
          // Ląduje tyłem do kierunku jazdy: deska obraca się przodem (jak po obrocie o 180°)
          this.kat = zawin(this.kat + PI);
          odchylenie = PI - odchylenie;
        }
        if (odchylenie > J.katWywrotki) {
          ocena = 'wywrotka';
          powod = 'krzywo';
        } else {
          if (odchylenie > J.katChwiejny) ocena = 'chwiejnie';
          this.kat = katOdn;   // deska prostuje się wzdłuż jazdy
        }
      }
      if (wPowierzchnie > J.ladowanieWywrotka && !this.lotVert) {
        ocena = 'wywrotka';
        powod = 'twardo';
      }
      // Flip musi się skończyć przed lądowaniem (prawie skończony = chwiejnie)
      if (this.flip) {
        const postep = this.flip.czas / this.flip.def.czas;
        if (postep < J.flipChwiejny) {
          ocena = 'wywrotka';
          powod = 'flip';
        } else if (postep < J.flipGotowy && ocena === 'czysto') {
          ocena = 'chwiejnie';
        }
      }
      // Z grabem (wciśnięte B) nie da się wylądować
      if (this.grab && this.grab.czas >= J.grabBezKary) {
        ocena = 'wywrotka';
        powod = 'grab';
      }
    }
    this.flip = null;
    this._zakonczGrab();
    this.obrotZadany = 0;
    this.zatrzaskGalki = false;

    const fx = Math.sin(this.kat);
    const fz = Math.cos(this.kat);
    const gh = g[0] * fx + g[1] * fz;
    const dl = Math.sqrt(1 + gh * gh);
    let s = (v.x * fx + v.y * gh + v.z * fz) / dl;
    // Powrót z lotu nad quarter pipe'em na stromą rampę: deska wchodzi w nią gładko,
    // bez utraty prędkości (ściana ma tylko 72°, więc "fizycznie" traciłaby jej sporo)
    if (this.lotVert && s > 0 && gh < -0.8) s = Math.max(s, v.length() * 0.97);
    s = Math.max(-J.maksPredkosc, Math.min(J.maksPredkosc, s));

    if (ocena === 'wywrotka') {
      this._wywroc(powod);
      s *= 0.6;
    } else {
      if (ocena === 'chwiejnie') {
        s *= 0.8;
        this.zdarzenia.push({ typ: 'chwiejnie', sila: 0.5 });
      } else if (wPowierzchnie > 6 && !this.lotVert) {
        this.zdarzenia.push({ typ: 'ladowanie', sila: Math.min(1, wPowierzchnie / 14) });
      }
      if (this.wywrotka <= 0) this._zakonczCombo(ocena);
    }

    this.predkosc = s;
    this.naZiemi = true;
    this.obrotPozostaly = 0;
    this.lotVert = false;
    this.tempoObrotu = 0;
    if (this.wywrotka <= 0) this.czasOdLadowania = 0;
    v.set(0, 0, 0);
  }

  _uderzenie(predkosc) {
    if (predkosc > 2 && this.chlodzenieUderzenia <= 0) {
      this.chlodzenieUderzenia = 0.4;
      this.zdarzenia.push({ typ: 'uderzenie', sila: Math.min(1, predkosc / JAZDA.maksPchanie) });
    }
  }

  // Rozpychanie dwóch graczy, gdy na siebie najadą (nie wpycha w ściany)
  static rozepchnij(a, b, swiat) {
    if (Math.abs(a.pozycja.y - b.pozycja.y) > 1.2) return;
    const dx = b.pozycja.x - a.pozycja.x;
    const dz = b.pozycja.z - a.pozycja.z;
    const odl = Math.hypot(dx, dz);
    const min = JAZDA.promien * 2;
    if (odl >= min) return;
    const nx = odl > 0.0001 ? dx / odl : 1;
    const nz = odl > 0.0001 ? dz / odl : 0;
    const polowa = (min - odl) / 2;
    const przesun = (g, kier) => {
      const x = g.pozycja.x + kier * nx * polowa;
      const z = g.pozycja.z + kier * nz * polowa;
      if (swiat && swiat.wysokosc(x, z) > g.pozycja.y + JAZDA.stopien) return;
      g.pozycja.x = x;
      g.pozycja.z = z;
    };
    przesun(a, -1);
    przesun(b, 1);
  }

  // ---------- Wygląd ----------
  _zbudujModel() {
    const korzen = new THREE.Group();     // w scenie: zawiera skatera i cień
    const obrot = new THREE.Group();      // pozycja i ustawienie wzdłuż powierzchni
    korzen.add(obrot);

    this.skater = new ModelSkatera(this.kolor);
    obrot.add(this.skater.grupa);

    // Numer gracza nad głową
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(64, 64, 60, 0, Math.PI * 2); g.fill();
    g.fillStyle = this.kolor;
    g.beginPath(); g.arc(64, 64, 50, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff';
    g.font = 'bold 80px "Segoe UI", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(this.nr), 64, 70);
    const teksturaNumeru = new THREE.CanvasTexture(c);
    teksturaNumeru.colorSpace = THREE.SRGBColorSpace;
    const numer = new THREE.Sprite(new THREE.SpriteMaterial({ map: teksturaNumeru }));
    numer.scale.set(0.7, 0.7, 1);
    numer.position.y = 2.35;
    obrot.add(numer);

    // Cień-plama na powierzchni pod graczem (leży też na rampach)
    const geoCienia = new THREE.PlaneGeometry(1.3, 2.0);
    geoCienia.rotateX(-Math.PI / 2);
    const cien = new THREE.Mesh(
      geoCienia,
      new THREE.MeshBasicMaterial({
        map: pobierzTeksturaCienia(),
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    cien.renderOrder = 1;
    korzen.add(cien);

    this.obrot = obrot;
    this.cien = cien;
    return korzen;
  }

  // Ustawienie (kwaternion) deski stojącej na powierzchni o nachyleniu g, przodem w stronę kat
  _ustawienieNaPowierzchni(g, kat, wyn) {
    const n = _n.set(-g[0], 1, -g[1]).normalize();
    const f = _f.set(Math.sin(kat), 0, Math.cos(kat));
    f.addScaledVector(n, -f.dot(n)).normalize();
    const x = _x.crossVectors(n, f).normalize();
    _m.makeBasis(x, n, f);
    return wyn.setFromRotationMatrix(_m);
  }

  _odswiezModel(dt, natychmiast = false) {
    const p = this.pozycja;
    const swiat = this.swiat;
    const g = swiat.nachylenie(p.x, p.z, _grad);
    const podloze = Math.min(swiat.wysokosc(p.x, p.z), p.y);
    this.podloze = podloze;

    // Ustawienie powierzchni pod graczem (dla cienia i deski na ziemi)
    this._ustawienieNaPowierzchni(g, this.kat, _qPow);
    if (this.grind) {
      // Deska wzdłuż barierki, pochylona jak ona
      const n2 = this.grind.porecz.odcinek(this.grind.s).nach * this.grind.kier;
      _gGr[0] = Math.sin(this.kat) * n2;
      _gGr[1] = Math.cos(this.kat) * n2;
      this._ustawienieNaPowierzchni(_gGr, this.kat, _qCel);
    } else if (this.naZiemi) {
      _qCel.copy(_qPow);
    } else {
      _qCel.setFromAxisAngle(GORA, this.kat);
    }
    this.obrot.position.copy(p);
    if (natychmiast) {
      this.obrot.quaternion.copy(_qCel);
    } else {
      this.obrot.quaternion.slerp(_qCel, Math.min(1, dt * (this.naZiemi || this.grind ? 18 : 10)));
    }

    // Animacja skatera
    this.skater.aktualizuj(natychmiast ? 1 : dt, {
      naZiemi: this.naZiemi || !!this.grind,
      predkosc: this.predkosc,
      ladowanie: this.grind ? 0.55 : this.ladujeSkok ? Math.min(1, this.trzymanieA / JAZDA.czasLadowaniaSkoku) : 0,
      pcha: this.pcha && this.naZiemi,
      sprint: this.sprint,
      hamuje: this.hamuje,
      skret: this.naZiemi ? this.skret : 0,
      czasOdOllie: this.czasOdOllie,
      czasOdLadowania: this.czasOdLadowania,
      wywrotka: this.wywrotka > 0 ? JAZDA.czasWywrotki - this.wywrotka : -1,
      flip: this.flip ? this.flip.def : null,
      postepFlipa: this.flip ? Math.min(1, this.flip.czas / this.flip.def.czas) : 0,
      grab: this.grab ? this.grab.def : null,
    });

    // Cień leży na powierzchni pod graczem i maleje z wysokością
    this.cien.position.set(p.x, podloze + 0.03, p.z);
    this.cien.quaternion.copy(_qPow);
    const wysokosc = p.y - podloze;
    const s = Math.max(0.4, 1 - wysokosc * 0.15);
    this.cien.scale.set(s, 1, s);
  }
}

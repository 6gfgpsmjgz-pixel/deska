// ============================================================
//  ROZGRYWKA: jazda na podzielonym ekranie + pauza
// ============================================================

import { P } from './input.js';
import { Gracz } from './player.js';
import { Hud } from './ui/hud.js';
import { Berek } from './berek.js';
import { RODZAJE } from './bonusy.js';
import { Wyscig } from './wyscig.js';
import { ochronaPrzedWyjsciem, nieUsypiajEkranu } from './platform.js';

// Miejsca startowe: obok siebie przed żółtą linią, przodem w stronę +Z
const STARTY = { 1: [-3, -12], 2: [3, -12] };

export class Rozgrywka {
  constructor(aplikacja) {
    this.app = aplikacja;
    this.hud = new Hud();
    this.elPauza = document.getElementById('ekran-pauza');
    this.elPauzaInfo = document.getElementById('pauza-info');
    this.uczestnicy = [];  // { nr, kolor, urzadzenie }
    this.gracze = [];      // Gracz (w tej samej kolejności)
    this.pauza = false;
    this.zatrzaskLBRB = false;
    this.berek = new Berek();
    this.wyscig = null;
  }

  pokaz({ uczestnicy }) {
    const swiat = this.app.swiat;
    this.uczestnicy = uczestnicy;
    this.gracze = uczestnicy.map((u) => {
      const g = new Gracz(u.nr, u.kolor, swiat);
      const [x, z] = STARTY[u.nr] || [0, -12];
      g.ustawStart(uczestnicy.length === 1 ? 0 : x, z, 0);
      return g;
    });

    const ekran = this.app.ekran;
    ekran.ustawLiczbeGraczy(this.gracze.length);
    this.gracze.forEach((g, i) => ekran.sledz(i, g, 0, swiat, true));

    this.hud.zbuduj(uczestnicy);
    this.berek.wlaczony = false;
    this.wyscig = new Wyscig(swiat.trasa, uczestnicy.map((u) => u.nr));
    this._ustawPauze(false);
    document.body.classList.add('w-grze');
    ochronaPrzedWyjsciem(true);
    nieUsypiajEkranu();
  }

  ukryj() {
    for (const g of this.gracze) g.usun(this.app.swiat);
    this.gracze = [];
    this.hud.ukryj();
    this.elPauza.classList.add('ukryty');
    document.body.classList.remove('w-grze');
    ochronaPrzedWyjsciem(false);
  }

  aktualizuj(dt) {
    const odlaczeni = this.uczestnicy.filter((u) => !u.urzadzenie.podlaczony);

    if (!this.pauza) {
      if (odlaczeni.length > 0 || this._ktosChcePauzy()) {
        this._ustawPauze(true);
      } else {
        this._jedz(dt);
      }
    } else {
      this._obsluzPauze(odlaczeni);
    }

    this.hud.aktualizuj(dt, this.gracze);
    this.hud.berek(this.berek, this.gracze, this.app.ekran.katy);
    this.hud.wyscig(this.gracze.map((g, i) => this.wyscig.opis(i)));
    // Kamery śledzą graczy także w pauzie (stoją w miejscu)
    this.gracze.forEach((g, i) => this.app.ekran.sledz(i, g, this.pauza ? 0 : dt, this.app.swiat));
  }

  _jedz(dt) {
    const swiat = this.app.swiat;
    this.gracze.forEach((g, i) => g.aktualizuj(dt, this.uczestnicy[i].urzadzenie, swiat));
    if (this.gracze.length === 2) Gracz.rozepchnij(this.gracze[0], this.gracze[1], swiat);
    this.wyscig.aktualizuj(dt, this.gracze, this.uczestnicy.map((u) => u.urzadzenie));
    this._obsluzWyscig();
    if (swiat.bonusy) swiat.bonusy.aktualizuj(dt, this.gracze);
    if (this.berek.wlaczony && this.gracze.length === 2) this._obsluzBerka(this.berek.aktualizuj(dt, this.gracze));

    // Wibracje i napisy: uderzenia, twarde lądowania, wywrotki
    this.gracze.forEach((g, i) => {
      const pad = this.uczestnicy[i].urzadzenie;
      for (const z of g.zdarzenia) {
        if (z.typ === 'wywrotka') {
          this.app.sterowanie.wibruj(pad, 1, 380);
          this.hud.wywrotka(i, z.powod);
          if (z.stracone > 0) this.hud.comboStracone(i, z.tekst);
        } else if (z.typ === 'chwiejnie') {
          this.app.sterowanie.wibruj(pad, 0.35, 140);
          this.hud.napis(i, 'Chwiejnie…', 'sredni');
        } else if (z.typ === 'combo') {
          this.hud.wynikCombo(i, z.ocena, z.punkty, z.tekst);
          if (z.ocena === 'czysto') this.app.sterowanie.wibruj(pad, 0.25, 90);
        } else if (z.typ === 'bonus') {
          const d = RODZAJE[z.rodzaj];
          this.hud.napis(i, d.nazwa + '!', 'sredni', d.opis);
          this.app.sterowanie.wibruj(pad, 0.5, 200);
        } else if (z.typ === 'uderzenie') {
          this.app.sterowanie.wibruj(pad, 0.3 + z.sila * 0.6, 160);
        } else {
          this.app.sterowanie.wibruj(pad, 0.2 + z.sila * 0.4, 110);
        }
      }
      g.zdarzenia.length = 0;
    });
  }

  // Napisy, wibracje i kamera z wyścigu (wyscig.js)
  _obsluzWyscig() {
    for (const z of this.wyscig.zdarzenia) {
      if (z.typ === 'napis') this.hud.napis(z.i, z.tekst, z.klasa, z.maly);
      else if (z.typ === 'wibruj') this.app.sterowanie.wibruj(this.uczestnicy[z.i].urzadzenie, z.sila, z.ms);
      else if (z.typ === 'kamera') this.app.ekran.sledz(z.i, this.gracze[z.i], 0, this.app.swiat, true);
    }
    this.wyscig.zdarzenia.length = 0;
  }

  _obsluzBerka(z) {
    if (!z) return;
    const b = this.berek;
    const st = this.app.sterowanie;
    this.uczestnicy.forEach((u, i) => {
      if (z.typ === 'zlapany') {
        st.wibruj(u.urzadzenie, 0.8, 250);
        if (i === b.goni) this.hud.napis(i, 'ZŁAPANY!', 'zly', 'Teraz Ty gonisz');
        else this.hud.napis(i, 'MASZ GO!', '', 'Teraz uciekaj');
      } else if (z.typ === 'koniec') {
        st.wibruj(u.urzadzenie, 0.6, 400);
        this.hud.napis(i, z.wygrany === i ? 'WYGRANA!' : 'KONIEC RUNDY', z.wygrany === i ? '' : 'sredni',
          `Wygrywa Gracz ${this.uczestnicy[z.wygrany].nr} (krócej był berkiem)`);
      } else if (z.typ === 'start') {
        this.hud.napis(i, 'BEREK!', '', i === b.goni ? 'Ty gonisz' : 'Uciekaj!');
      }
    });
  }

  // Menu albo przytrzymanie LB+RB (na wypadek, gdyby Xbox nie przekazywał przycisku Menu)
  _ktosChcePauzy() {
    let lbrb = false;
    let chce = false;
    for (const u of this.uczestnicy) {
      const d = u.urzadzenie;
      if (d.wlasnieWcisniety(P.MENU)) chce = true;
      if (d.trzymany(P.LB) > 0.4 && d.trzymany(P.RB) > 0.4) lbrb = true;
    }
    if (lbrb && !this.zatrzaskLBRB) chce = true;
    this.zatrzaskLBRB = lbrb;
    return chce;
  }

  _obsluzPauze(odlaczeni) {
    const st = this.app.sterowanie;

    // Gracz z odłączonym padem może przejąć inne urządzenie, naciskając na nim A
    if (odlaczeni.length > 0) {
      const zajete = new Set(this.uczestnicy.map((u) => u.urzadzenie));
      for (const d of st.podlaczone()) {
        if (!zajete.has(d) && d.wlasnieWcisniety(P.A)) {
          odlaczeni[0].urzadzenie = d;
          this.hud.zbuduj(this.uczestnicy);
          this.app.komunikat(`Gracz ${odlaczeni[0].nr} steruje teraz: ${d.nazwa}`);
          break;
        }
      }
    }
    this._opiszPauze();

    let wroc = false;
    let wyjdz = false;
    let lbrb = false;
    for (const u of this.uczestnicy) {
      const d = u.urzadzenie;
      if (!d.podlaczony) continue;
      if (d.wlasnieWcisniety(P.A) || d.wlasnieWcisniety(P.MENU)) wroc = true;
      if (d.wlasnieWcisniety(P.Y)) wyjdz = true;
      if (d.wlasnieWcisniety(P.B) && this.wyscig.trwa()) {
        this.wyscig.przerwij(this.gracze);
        this._obsluzWyscig();
        this.app.komunikat('Wyścig przerwany: wracacie do żółtego koła startu.');
      }
      if (d.wlasnieWcisniety(P.X) && this.gracze.length === 2) {
        this.berek.przelacz();
        this.app.komunikat(this.berek.wlaczony
          ? `Berek włączony! Gonisz: Gracz ${this.uczestnicy[this.berek.goni].nr}. Naciśnij A, żeby grać.`
          : 'Berek wyłączony: wolna jazda.');
        if (this.berek.wlaczony) this._obsluzBerka({ typ: 'start' });
      }
      if (d.trzymany(P.LB) > 0.4 && d.trzymany(P.RB) > 0.4) lbrb = true;
    }
    if (lbrb && !this.zatrzaskLBRB) wroc = true;
    this.zatrzaskLBRB = lbrb;

    if (wyjdz) {
      this.app.przejdz('lobby');
      return;
    }
    const nadalOdlaczeni = this.uczestnicy.some((u) => !u.urzadzenie.podlaczony);
    if (wroc && !nadalOdlaczeni) this._ustawPauze(false);
  }

  // Pauza wymuszona z zewnątrz (np. gdy Edge na Xboxie przejął pad jako kursor)
  wstrzymaj() {
    if (!this.pauza) this._ustawPauze(true);
  }

  _ustawPauze(wlacz) {
    this.pauza = wlacz;
    this.elPauza.classList.toggle('ukryty', !wlacz);
    if (wlacz) this._opiszPauze();
  }

  _opiszPauze() {
    const odl = this.uczestnicy.filter((u) => !u.urzadzenie.podlaczony);
    let tekst = odl.length
      ? odl.map((u) => `Pad gracza ${u.nr} jest odłączony. Podłącz go albo naciśnij A na innym padzie.`).join(' ')
      : '';
    if (this.wyscig && this.wyscig.trwa()) tekst += (tekst ? ' ' : '') + 'B = przerwij wyścig.';
    if (this.elPauzaInfo.textContent !== tekst) this.elPauzaInfo.textContent = tekst;
  }

  renderuj() {
    this.app.ekran.renderuj(this.app.swiat.scena);
  }
}

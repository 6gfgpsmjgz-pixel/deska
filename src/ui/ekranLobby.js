// ============================================================
//  LOBBY: dołączanie graczy
// ============================================================
//  A = dołącz, potem A = gotowy. B = cofnij. Y = test padów.
//  Gdy wszyscy dołączeni są gotowi, startuje odliczanie 3 s.
//  W tym czasie drugi gracz może jeszcze dołączyć (wtedy odliczanie staje).

import { P } from '../input.js';

export const KOLORY_GRACZY = ['#ff8a1f', '#2f8bff'];
const ODLICZANIE = 3;

export class EkranLobby {
  constructor(aplikacja) {
    this.app = aplikacja;
    this.el = document.getElementById('ekran-lobby');
    this.elSloty = [document.getElementById('slot-1'), document.getElementById('slot-2')];
    this.elOdliczanie = document.getElementById('lobby-odliczanie');
    this.sloty = [null, null];      // { urzadzenie, gotowy }
    this.odliczanie = -1;
    this.ostatniOpis = '';
  }

  pokaz(dane = {}) {
    this.el.classList.remove('ukryty');
    for (const s of this.sloty) if (s) s.gotowy = false;
    this.odliczanie = -1;
    if (dane.dolacz) this._dolacz(dane.dolacz);
    this._rysuj(true);
  }

  ukryj() {
    this.el.classList.add('ukryty');
  }

  _slotUrzadzenia(u) {
    return this.sloty.findIndex((s) => s && s.urzadzenie === u);
  }

  _dolacz(u) {
    if (this._slotUrzadzenia(u) >= 0) return;
    const wolny = this.sloty.indexOf(null);
    if (wolny < 0) {
      this.app.komunikat('Jest już dwóch graczy');
      return;
    }
    this.sloty[wolny] = { urzadzenie: u, gotowy: false };
    this.app.sterowanie.wibruj(u, 0.5, 150);
  }

  aktualizuj(dt) {
    const st = this.app.sterowanie;

    // Odłączony pad zwalnia miejsce
    for (let i = 0; i < 2; i++) {
      if (this.sloty[i] && !this.sloty[i].urzadzenie.podlaczony) this.sloty[i] = null;
    }

    for (const u of st.podlaczone()) {
      const nr = this._slotUrzadzenia(u);
      if (u.wlasnieWcisniety(P.Y)) {
        this.app.przejdz('test');
        return;
      }
      if (nr < 0) {
        if (u.wlasnieWcisniety(P.A)) this._dolacz(u);
        continue;
      }
      const slot = this.sloty[nr];
      if (u.wlasnieWcisniety(P.A) && !slot.gotowy) {
        slot.gotowy = true;
        st.wibruj(u, 0.3, 100);
      } else if (u.wlasnieWcisniety(P.B)) {
        if (slot.gotowy) slot.gotowy = false;
        else this.sloty[nr] = null;
      }
    }

    // Odliczanie do startu
    const zajete = this.sloty.filter(Boolean);
    const wszyscyGotowi = zajete.length > 0 && zajete.every((s) => s.gotowy);
    if (wszyscyGotowi) {
      this.odliczanie = this.odliczanie < 0 ? ODLICZANIE : this.odliczanie - dt;
      if (this.odliczanie <= 0) {
        this._startuj();
        return;
      }
    } else {
      this.odliczanie = -1;
    }

    this._rysuj(false);
  }

  _startuj() {
    const uczestnicy = [];
    this.sloty.forEach((s, i) => {
      if (s) uczestnicy.push({ nr: i + 1, kolor: KOLORY_GRACZY[i], urzadzenie: s.urzadzenie });
    });
    this.app.przejdz('gra', { uczestnicy });
  }

  // Przebudowujemy HTML tylko wtedy, gdy coś się zmieniło
  _rysuj(wymus) {
    const opisSlotow = this.sloty.map((s) => (s ? s.urzadzenie.id + (s.gotowy ? '+' : '-') : '_')).join('|');
    const sek = this.odliczanie >= 0 ? Math.ceil(this.odliczanie) : -1;
    const opis = opisSlotow + '#' + sek;
    if (!wymus && opis === this.ostatniOpis) return;
    this.ostatniOpis = opis;

    this.sloty.forEach((s, i) => {
      const el = this.elSloty[i];
      const kolor = KOLORY_GRACZY[i];
      if (!s) {
        el.className = 'slot pusty';
        el.style.borderColor = '';
        el.innerHTML = `<div class="nazwa" style="color:${kolor};opacity:.5">GRACZ ${i + 1}</div>
          <div>Naciśnij <span class="btn-a">A</span>, aby dołączyć</div>`;
        return;
      }
      el.className = 'slot zajety' + (s.gotowy ? ' gotowy' : '');
      el.style.borderColor = kolor;
      el.innerHTML = `<div class="nazwa" style="color:${kolor}">GRACZ ${i + 1}</div>
        <div class="urzadzenie">${s.urzadzenie.nazwa}</div>
        <div class="status">${s.gotowy ? 'GOTOWY ✔' : 'Naciśnij <span class="btn-a">A</span>, gdy gotowy'}</div>`;
    });
    if (sek > 0) {
      const ktos = this.sloty.includes(null) ? ' (drugi gracz może jeszcze dołączyć)' : '';
      this.elOdliczanie.textContent = `Start za ${sek}…${ktos}`;
    } else {
      this.elOdliczanie.textContent = '';
    }
  }
}

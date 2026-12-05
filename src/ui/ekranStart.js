// ============================================================
//  EKRAN STARTOWY
// ============================================================

import { P } from '../input.js';

export class EkranStart {
  constructor(aplikacja) {
    this.app = aplikacja;
    this.el = document.getElementById('ekran-start');
    this.elUwagi = document.getElementById('start-uwagi');
    // Kliknięcie (na Xboxie: A, gdy kursor jest nad przyciskiem) pozwala włączyć pełny ekran
    document.getElementById('przycisk-start').addEventListener('click', () => this._start(null));
  }

  pokaz() {
    this.el.classList.remove('ukryty');
    const uwagi = [];
    if (!window.isSecureContext) uwagi.push('Uwaga: strona nie jest otwarta przez https, więc pady mogą nie działać.');
    if (!this.app.sterowanie.obslugaPadow) uwagi.push('Ta przeglądarka nie obsługuje padów.');
    if (!this.app.webgl2) uwagi.push('Brak WebGL2: grafika 3D nie zadziała. Test padów działa (Y w następnym ekranie).');
    this.elUwagi.textContent = uwagi.join(' ');
  }

  ukryj() {
    this.el.classList.add('ukryty');
  }

  aktualizuj() {
    for (const u of this.app.sterowanie.podlaczone()) {
      if (u.wlasnieWcisniety(P.A)) {
        this._start(u);
        return;
      }
    }
  }

  _start(urzadzenie) {
    if (this.app.aktualnaNazwa !== 'start') return; // klik + klawisz naraz
    this.app.pierwszaInterakcja();
    this.app.przejdz('lobby', { dolacz: urzadzenie });
  }
}

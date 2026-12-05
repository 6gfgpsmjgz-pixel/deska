// ============================================================
//  HUD: napisy na ekranie w trakcie jazdy
// ============================================================

const CZAS_POMOCY = 8; // sekundy

export class Hud {
  constructor() {
    this.el = document.getElementById('hud');
    this.wiersze = [];
    this.pomoc = null;
    this.czasPomocy = 0;
  }

  // uczestnicy: [{ nr, kolor, urzadzenie }]
  zbuduj(uczestnicy) {
    this.el.innerHTML = '';
    this.wiersze = [];
    const n = uczestnicy.length;
    uczestnicy.forEach((u, i) => {
      const w = document.createElement('div');
      w.className = 'hud-gracz';
      w.style.top = (i * 100) / n + '%';
      w.style.color = u.kolor;
      w.innerHTML = `
        <div class="nazwa">GRACZ ${u.nr}<br><span class="urzadzenie">${u.urzadzenie.nazwa}</span></div>
        <div class="predkosc"><span>0</span> <small>km/h</small></div>`;
      this.el.appendChild(w);
      this.wiersze.push({ el: w, predkosc: w.querySelector('.predkosc span'), ostatnia: -1 });
    });

    if (n === 2) {
      const linia = document.createElement('div');
      linia.className = 'hud-linia';
      this.el.appendChild(linia);
    }

    this.pomoc = document.createElement('div');
    this.pomoc.className = 'hud-pomoc';
    this.pomoc.innerHTML = 'Lewa gałka: jazda · <span class="btn-a">A</span> skok · Menu albo LB+RB: pauza';
    this.el.appendChild(this.pomoc);
    this.czasPomocy = CZAS_POMOCY;

    this.el.classList.remove('ukryty');
  }

  aktualizuj(dt, gracze) {
    gracze.forEach((g, i) => {
      const w = this.wiersze[i];
      const kmh = Math.round(g.predkoscCalkowita * 3.6);
      if (w && kmh !== w.ostatnia) {
        w.ostatnia = kmh;
        w.predkosc.textContent = kmh;
      }
    });
    if (this.czasPomocy > 0) {
      this.czasPomocy -= dt;
      if (this.czasPomocy <= 0) this.pomoc.style.opacity = '0';
    }
  }

  ukryj() {
    this.el.classList.add('ukryty');
  }
}

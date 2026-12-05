// ============================================================
//  HUD: napisy na ekranie w trakcie jazdy
// ============================================================
//  Każdy gracz ma w swojej połówce ekranu:
//    - u góry: nazwę, punkty, prędkość i pasek SPEED (RT),
//    - na środku: duże napisy (WYWROTKA!, Chwiejnie…),
//    - na dole: trwające combo (nazwy trików i "punkty × liczba"),
//      a po lądowaniu zdobyte punkty.

const CZAS_POMOCY = 12;    // sekundy
const CZAS_WYNIKU = 1.8;   // jak długo widać wynik combo po lądowaniu

const POWODY_WYWROTKI = {
  sciana: 'Uderzenie w ścianę',
  krzywo: 'Krzywe lądowanie',
  twardo: 'Za twarde lądowanie',
  flip: 'Flip nie zdążył się skończyć',
  grab: 'Puść B przed lądowaniem',
};

const liczba = (n) => n.toLocaleString('pl-PL');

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
        <div class="nazwa">GRACZ ${u.nr}<br><span class="urzadzenie"></span></div>
        <div class="prawa">
          <div class="punkty"><span>0</span> <small>pkt</small></div>
          <div class="predkosc"><span>0</span> <small>km/h</small></div>
          <div class="speed"><small>SPEED</small><div class="pasek"><div class="wypelnienie"></div></div></div>
          <div class="bonus"></div>
        </div>`;
      w.querySelector('.urzadzenie').textContent = u.urzadzenie.nazwa;
      this.el.appendChild(w);

      // Duży napis na środku połówki ekranu gracza (np. "WYWROTKA!")
      const napis = document.createElement('div');
      napis.className = 'hud-napis';
      napis.style.top = ((i + 0.5) * 100) / n + '%';
      napis.innerHTML = '<div class="glowny"></div><div class="maly"></div>';
      this.el.appendChild(napis);

      // Combo na dole połówki ekranu
      const combo = document.createElement('div');
      combo.className = 'hud-combo';
      combo.style.top = `calc(${((i + 1) * 100) / n}% - ${n === 1 ? 20 : 15}vh)`;
      combo.innerHTML = '<div class="triki"></div><div class="wartosc"></div>';
      this.el.appendChild(combo);

      // Berek (minigra): kto goni, czas rundy i odległość do drugiego gracza
      const berek = document.createElement('div');
      berek.className = 'hud-berek';
      berek.style.top = `calc(${(i * 100) / n}% + 12vh)`;
      this.el.appendChild(berek);
      // Mała strzałka: w którą stronę jest drugi gracz
      const strzalka = document.createElement('div');
      strzalka.className = 'hud-strzalka';
      strzalka.style.top = `calc(${(i * 100) / n}% + 5.8vh)`;
      strzalka.innerHTML = '<svg viewBox="0 0 40 40"><path d="M20 3 L35 35 L20 26 L5 35 Z"/></svg>';
      this.el.appendChild(strzalka);
      // Wyścig: czas, miejsce i postęp albo zaproszenie w kole startu
      const wyscig = document.createElement('div');
      wyscig.className = 'hud-wyscig';
      wyscig.style.top = `calc(${(i * 100) / n}% + 1.2vh)`;
      this.el.appendChild(wyscig);

      this.wiersze.push({
        wyscig,
        ostatniWyscig: '',
        berek,
        ostatniBerek: '',
        strzalka,
        katStrzalki: null,
        klasaStrzalki: '',
        el: w,
        predkosc: w.querySelector('.predkosc span'),
        punkty: w.querySelector('.punkty span'),
        ostatniaPredkosc: -1,
        ostatniePunkty: -1,
        speed: w.querySelector('.speed'),
        wypelnienie: w.querySelector('.speed .wypelnienie'),
        bonus: w.querySelector('.bonus'),
        ostatniBonus: '',
        ostatniaEnergia: -1,
        stanSpeed: null,
        napis,
        napisGlowny: napis.querySelector('.glowny'),
        napisMaly: napis.querySelector('.maly'),
        czasNapisu: 0,
        combo,
        triki: combo.querySelector('.triki'),
        wartosc: combo.querySelector('.wartosc'),
        stanCombo: '',
        czasWyniku: 0,
      });
    });

    if (n === 2) {
      const linia = document.createElement('div');
      linia.className = 'hud-linia';
      this.el.appendChild(linia);
    }

    this.pomoc = document.createElement('div');
    this.pomoc.className = 'hud-pomoc';
    this.pomoc.innerHTML =
      'Trzymaj i puść <span class="btn-a">A</span>: skok · w locie: <span class="btn-x">X</span> + kierunek = flip, ' +
      '<span class="btn-b">B</span> + kierunek = grab, <b>LB/RB</b> = obrót<br>' +
      '<b>RT</b>: speed · Wyląduj na barierce = grind (<span class="btn-y">Y</span> pomaga trafić) · Menu: pauza';
    this.el.appendChild(this.pomoc);
    this.czasPomocy = CZAS_POMOCY;

    this.el.classList.remove('ukryty');
  }

  aktualizuj(dt, gracze) {
    gracze.forEach((g, i) => {
      const w = this.wiersze[i];
      if (!w) return;
      const kmh = Math.round(g.predkoscCalkowita * 3.6);
      if (kmh !== w.ostatniaPredkosc) {
        w.ostatniaPredkosc = kmh;
        w.predkosc.textContent = kmh;
      }
      if (g.punkty !== w.ostatniePunkty) {
        w.ostatniePunkty = g.punkty;
        w.punkty.textContent = liczba(g.punkty);
      }

      // Pasek SPEED: świeci, gdy speed działa, czerwony po wyczerpaniu
      const energia = Math.round(g.energia * 100) / 100;
      if (energia !== w.ostatniaEnergia) {
        w.ostatniaEnergia = energia;
        w.wypelnienie.style.transform = `scaleX(${energia})`;
      }
      const stanSpeed = g.zmeczony ? 'speed zmeczony' : g.sprint ? 'speed aktywny' : energia >= 1 ? 'speed pelny' : 'speed';
      if (stanSpeed !== w.stanSpeed) {
        w.stanSpeed = stanSpeed;
        w.speed.className = stanSpeed;
      }

      // Napoje: ile sekund jeszcze działają
      let bonus = '';
      if (g.bonusy) {
        for (const [r, nazwa] of [['skok', 'SKOK'], ['speed', 'TURBO']]) {
          const s = Math.ceil(g.bonusy[r]);
          if (s > 0) bonus += `<span class="${r}">${nazwa} ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}</span>`;
        }
      }
      if (bonus !== w.ostatniBonus) {
        w.ostatniBonus = bonus;
        w.bonus.innerHTML = bonus;
      }

      // Trwające combo
      if (g.combo.aktywne) {
        const c = g.combo.policz();
        this._ustawCombo(w, 'trwa', c.tekst, `${liczba(c.suma)} × ${c.liczba}`);
        w.czasWyniku = 0;
      } else if (w.czasWyniku > 0) {
        w.czasWyniku -= dt;
        if (w.czasWyniku <= 0) this._ustawCombo(w, '', '', '');
      } else if (w.stanCombo) {
        this._ustawCombo(w, '', '', '');
      }

      if (w.czasNapisu > 0) {
        w.czasNapisu -= dt;
        if (w.czasNapisu <= 0) w.napis.classList.remove('widoczny');
      }
    });
    if (this.czasPomocy > 0) {
      this.czasPomocy -= dt;
      if (this.czasPomocy <= 0) this.pomoc.style.opacity = '0';
    }
  }

  berek(b, gracze, katy) {
    const aktywny = b.wlaczony && gracze.length === 2;
    this.wiersze.forEach((w, i) => {
      let tekst = '';
      let klasa = 'hud-berek';
      if (aktywny) {
        const zegar = `${Math.floor(b.czas / 60)}:${String(Math.floor(b.czas % 60)).padStart(2, '0')}`;
        const dyst = Math.round(b.odleglosc(gracze));
        if (b.przerwa > 0) tekst = 'BEREK: nowa runda za chwilę';
        else if (b.goni === i) { tekst = `BEREK ${zegar} · GONISZ! (${dyst} m)`; klasa += ' goni'; }
        else tekst = `BEREK ${zegar} · UCIEKAJ! (${dyst} m)`;
        tekst += ` · byłeś berkiem: ${Math.round(b.czasBerka[i])} s`;
        klasa += ' widoczny';
      }
      if (w.ostatniBerek !== tekst) {
        w.ostatniBerek = tekst;
        w.berek.textContent = tekst;
        w.berek.className = klasa;
      }
      // Strzałka do drugiego gracza: w górę = prosto przed kamerą
      let klasaS = 'hud-strzalka';
      if (aktywny && b.przerwa <= 0 && katy) {
        const ja = gracze[i].pozycja;
        const on = gracze[1 - i].pozycja;
        const rel = Math.atan2(on.x - ja.x, on.z - ja.z) - katy[i];
        const st = Math.round((-Math.atan2(Math.sin(rel), Math.cos(rel)) * 180) / Math.PI);
        if (w.katStrzalki !== st) {
          w.katStrzalki = st;
          w.strzalka.style.transform = `translateX(-50%) rotate(${st}deg)`;
        }
        klasaS += b.goni === i ? ' widoczny goni' : ' widoczny';
      }
      if (w.klasaStrzalki !== klasaS) {
        w.klasaStrzalki = klasaS;
        w.strzalka.className = klasaS;
      }
    });
  }

  wyscig(teksty) {
    this.wiersze.forEach((w, i) => {
      const t = teksty[i] || '';
      if (w.ostatniWyscig === t) return;
      w.ostatniWyscig = t;
      w.wyscig.textContent = t;
      w.wyscig.className = t ? 'hud-wyscig widoczny' : 'hud-wyscig';
    });
  }

  _ustawCombo(w, stan, triki, wartosc) {
    if (w.triki.textContent !== triki) w.triki.textContent = triki;
    if (w.wartosc.textContent !== wartosc) w.wartosc.textContent = wartosc;
    if (w.stanCombo !== stan) {
      w.stanCombo = stan;
      w.combo.className = 'hud-combo' + (stan ? ' widoczny ' + stan : '');
    }
  }

  napis(i, tekst, klasa = '', maly = '') {
    const w = this.wiersze[i];
    if (!w) return;
    w.napisGlowny.textContent = tekst;
    w.napisMaly.textContent = maly;
    w.napis.className = 'hud-napis widoczny ' + klasa;
    w.czasNapisu = maly ? 1.8 : 1.4;
  }

  // Wynik combo po lądowaniu (czysto albo chwiejnie)
  wynikCombo(i, ocena, punkty, tekst) {
    const w = this.wiersze[i];
    if (!w) return;
    this._ustawCombo(w, ocena === 'chwiejnie' ? 'chwiejnie' : 'zaliczone', tekst,
      `+${liczba(punkty)}` + (ocena === 'chwiejnie' ? ' (−20%)' : ''));
    w.czasWyniku = CZAS_WYNIKU;
  }

  // Combo przepadło (wywrotka)
  comboStracone(i, tekst) {
    const w = this.wiersze[i];
    if (!w) return;
    this._ustawCombo(w, 'stracone', tekst, 'combo przepadło');
    w.czasWyniku = CZAS_WYNIKU;
  }

  wywrotka(i, powod) {
    this.napis(i, 'WYWROTKA!', 'zly', POWODY_WYWROTKI[powod] || '');
  }

  ukryj() {
    this.el.classList.add('ukryty');
  }
}

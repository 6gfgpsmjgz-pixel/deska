// ============================================================
//  EKRAN TESTU PADÓW
// ============================================================
//  Pokazuje na żywo wszystkie przyciski i gałki do 4 padów
//  oraz informacje o przeglądarce. Działa nawet bez grafiki 3D.

import { P, NAZWY_PRZYCISKOW } from '../input.js';
import { czyXbox } from '../platform.js';

const CZAS_POWROTU = 2; // sekundy trzymania B

export class EkranTestPadow {
  constructor(aplikacja) {
    this.app = aplikacja;
    this.el = document.getElementById('ekran-test');
    this.elPady = document.getElementById('test-pady');
    this.elPowrot = document.querySelector('#test-powrot div');
    this.elDiag = document.getElementById('test-diagnostyka');
    this.karty = [];
    this.ostatnie = ['—', '—', '—', '—'];
    this.licznikDiag = 0;
    this._zbudujKarty();
  }

  _zbudujKarty() {
    this.elPady.innerHTML = '';
    this.karty = [];
    for (let i = 0; i < 4; i++) {
      const karta = document.createElement('div');
      karta.className = 'karta-pada brak';
      karta.innerHTML = `
        <div class="naglowek">Pad ${i + 1}: <span class="stan">nie widać</span></div>
        <div class="id">—</div>
        <div class="ostatni">Ostatnio wciśnięty: <b>—</b></div>
        <div class="uklad">
          <div class="galka"><div class="kropka"></div><div class="podpis">L</div></div>
          <div class="przyciski">${NAZWY_PRZYCISKOW.map((n) =>
            `<div class="przycisk"><div class="wypelnienie"></div><span>${n}</span></div>`).join('')}</div>
          <div class="galka"><div class="kropka"></div><div class="podpis">R</div></div>
        </div>
        <div class="dodatkowe id"></div>`;
      this.elPady.appendChild(karta);
      const galki = karta.querySelectorAll('.galka .kropka');
      this.karty.push({
        karta,
        stan: karta.querySelector('.stan'),
        id: karta.querySelector('.id'),
        ostatni: karta.querySelector('.ostatni b'),
        wypelnienia: [...karta.querySelectorAll('.wypelnienie')],
        galkaL: galki[0],
        galkaR: galki[1],
        dodatkowe: karta.querySelector('.dodatkowe'),
        ostatniaWiadomosc: '',
      });
    }
  }

  pokaz() {
    this.el.classList.remove('ukryty');
    this._diagnostyka();
  }

  ukryj() {
    this.el.classList.add('ukryty');
  }

  aktualizuj(dt) {
    const st = this.app.sterowanie;
    const pady = st.surowePady || [];

    for (let i = 0; i < 4; i++) {
      const k = this.karty[i];
      const pad = pady[i];
      if (!pad || pad.connected === false || !pad.buttons) {
        k.karta.classList.add('brak');
        k.stan.textContent = 'nie widać';
        continue;
      }
      k.karta.classList.remove('brak');
      const standard = pad.mapping === 'standard';
      k.stan.textContent = standard ? 'podłączony ✔' : 'podłączony (nietypowy układ!)';
      k.id.textContent = pad.id;

      // Przyciski: wypełnienie pokazuje siłę wciśnięcia (ważne dla LT/RT)
      for (let b = 0; b < k.wypelnienia.length; b++) {
        const przycisk = pad.buttons[b];
        const v = przycisk ? Math.max(przycisk.value || 0, przycisk.pressed ? 1 : 0) : 0;
        k.wypelnienia[b].style.width = Math.round(v * 100) + '%';
      }
      const ax = pad.axes;
      this._ustawGalke(k.galkaL, ax[0] || 0, ax[1] || 0);
      this._ustawGalke(k.galkaR, ax[2] || 0, ax[3] || 0);

      const u = st.pobierz('pad' + i);
      if (u && u.ostatniPrzycisk >= 0) k.ostatni.textContent = NAZWY_PRZYCISKOW[u.ostatniPrzycisk];

      // Przyciski i osie spoza standardu (jeśli przeglądarka coś dodaje)
      const extra = [];
      for (let b = 17; b < pad.buttons.length; b++) if (pad.buttons[b].pressed) extra.push('przycisk ' + b);
      for (let a = 4; a < ax.length; a++) if (Math.abs(ax[a]) > 0.2) extra.push('oś ' + a + ': ' + ax[a].toFixed(2));
      const tekst = `Osie: L ${fmt(ax[0])}, ${fmt(ax[1])} · R ${fmt(ax[2])}, ${fmt(ax[3])}` +
        (extra.length ? ' · inne: ' + extra.join(', ') : '');
      if (tekst !== k.ostatniaWiadomosc) {
        k.dodatkowe.textContent = tekst;
        k.ostatniaWiadomosc = tekst;
      }
    }

    // Y = test wibracji na tym padzie, który nacisnął Y
    for (const u of st.podlaczone()) {
      if (u.wlasnieWcisniety(P.Y)) {
        const udalo = st.wibruj(u, 0.8, 400);
        this.app.komunikat(udalo ? `${u.nazwa}: wibracja wysłana. Czujesz?` : `${u.nazwa}: wibracje niedostępne`);
      }
    }

    // Powrót: przytrzymanie B przez 2 s (albo Esc na klawiaturze)
    let maksB = 0;
    for (const u of st.podlaczone()) {
      if (u.typ === 'pad') maksB = Math.max(maksB, u.trzymany(P.B));
    }
    this.elPowrot.style.width = Math.min(100, (maksB / CZAS_POWROTU) * 100) + '%';
    const esc = st.pobierz('kb1').wlasnieWcisniety(P.MENU) || st.pobierz('kb1').wlasnieWcisniety(P.B) ||
      st.pobierz('kb2').wlasnieWcisniety(P.B);
    if (maksB >= CZAS_POWROTU || esc) {
      this.app.przejdz('lobby');
      return;
    }

    this.licznikDiag += dt;
    if (this.licznikDiag > 1) {
      this.licznikDiag = 0;
      this._diagnostyka();
    }
  }

  _ustawGalke(el, x, y) {
    el.style.left = (50 + x * 42) + '%';
    el.style.top = (50 + y * 42) + '%';
  }

  _diagnostyka() {
    const d = this.app.diagnostyka();
    const tak = (v) => (v ? '<b class="ok">tak</b>' : '<b class="zle">nie</b>');
    this.elDiag.innerHTML = [
      `Xbox: ${tak(czyXbox)}`,
      `Bezpieczna strona (https): ${tak(window.isSecureContext)}`,
      `Obsługa padów: ${tak(d.obslugaPadow)}`,
      `WebGL2 (grafika 3D): ${tak(d.webgl2)}`,
      `Karta graficzna: <b>${esc(d.gpu)}</b>`,
      `Pełny ekran: ${tak(!!document.fullscreenElement)}`,
      `Ekran: <b>${innerWidth}×${innerHeight} @${devicePixelRatio}</b>`,
      `Renderowanie: <b>${d.rozdzielczosc}</b>`,
      `FPS: <b>${d.fps}</b>`,
      `Przeglądarka: <b>${esc(skrocUA(navigator.userAgent))}</b>`,
    ].map((t) => `<div>${t}</div>`).join('');
  }
}

function fmt(v) {
  return (v || 0).toFixed(2);
}

function esc(t) {
  return String(t).replace(/[&<>"]/g, (z) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[z]));
}

function skrocUA(ua) {
  const edg = ua.match(/Edg\/[\d.]+/);
  const chrome = ua.match(/Chrome\/[\d.]+/);
  const xbox = ua.match(/Xbox[^;)]*/i);
  return [xbox && xbox[0], edg && edg[0], !edg && chrome && chrome[0]].filter(Boolean).join(' · ') || ua.slice(0, 60);
}

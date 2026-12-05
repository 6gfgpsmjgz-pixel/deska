// ============================================================
//  DESKA: start gry i główna pętla
// ============================================================
//  Parametry w adresie (do testów):
//    ?jakosc=wysoka  → pełna rozdzielczość + wygładzanie krawędzi
//    ?ekran=test     → od razu test padów
//    ?ekran=lobby    → od razu wybór graczy
//    ?autotest=1     → dwóch "sztucznych" graczy jeździ samo (sprawdzanie bez padów)

import * as THREE from 'three';
import { Sterowanie, P } from './input.js';
import { przygotujPlatforme, uzbrojPulapkeCofania, pelnyEkran, nieUsypiajEkranu, komunikat, czyXbox } from './platform.js';
import { Swiat } from './world.js';
import { PodzielonyEkran } from './splitscreen.js';
import { Rozgrywka } from './rozgrywka.js';
import { EkranStart } from './ui/ekranStart.js';
import { EkranLobby, KOLORY_GRACZY } from './ui/ekranLobby.js';
import { EkranTestPadow } from './ui/ekranTestPadow.js';

// Edge na Xboxie domyślnie zamienia pad w kursor myszki i wtedy gra nie dostaje
// żadnych przycisków. Przełącza się to na padzie: przytrzymanie Menu → "Use game controls".
const TRESC_PODPOWIEDZI_XBOX = `
  <div class="tytul-podpowiedzi">Pad steruje kursorem zamiast grą?</div>
  <div>Przytrzymaj na padzie przycisk <span class="ikona-menu"></span> <b>Menu</b>, aż pojawi się menu
    przeglądarki, i wybierz sterowanie w grze (<b>„Use game controls”</b>).</div>
  <div class="maly">Gdy się uda, kursor zniknie. Wtedy naciśnij A na padzie.</div>`;

class Aplikacja {
  constructor() {
    przygotujPlatforme();
    this.parametry = new URLSearchParams(location.search);
    this.jakosc = this.parametry.get('jakosc') === 'wysoka' ? 'wysoka' : 'niska';
    this.sterowanie = new Sterowanie();

    this.renderer = null;
    this.webgl2 = false;
    this.gpu = '?';
    this.rozdzielczosc = '?';
    this._utworzGrafike();

    this.ekrany = {
      start: new EkranStart(this),
      lobby: new EkranLobby(this),
      test: new EkranTestPadow(this),
      gra: new Rozgrywka(this),
    };
    this.aktualny = null;
    this.aktualnaNazwa = '';
    this.oczekujace = null;

    // Podpowiedź o trybie pada w Edge na Xboxie (jest na ekranie startowym, w lobby i w pauzie)
    this.elPodpowiedzi = [...document.querySelectorAll('.podpowiedz-xbox')];
    for (const el of this.elPodpowiedzi) el.innerHTML = TRESC_PODPOWIEDZI_XBOX;
    this.podpowiedzWidoczna = false;

    // Licznik klatek
    this.elFps = document.getElementById('fps');
    this.fps = 0;
    this.klatki = 0;
    this.czasFps = 0;

    this.sterowanie.on('podlaczono', (u) => this.komunikat(`${u.nazwa} podłączony`));
    this.sterowanie.on('odlaczono', (u) => this.komunikat(`${u.nazwa} odłączony`));
    window.addEventListener('resize', () => this._dopasuj());
    this._dopasuj();

    this._ekranPoczatkowy();

    this.ostatniCzas = performance.now();
    this.petla = this.petla.bind(this);
    requestAnimationFrame(this.petla);
    window.__graWystartowala = true;

    // Jeśli wczytywanie trwało długo i pojawiło się ostrzeżenie, a gra jednak ruszyła: chowamy je
    const ostrzezenie = document.getElementById('blad-startu');
    if (ostrzezenie) {
      const lista = ostrzezenie.parentNode;
      ostrzezenie.remove();
      if (lista && !lista.childNodes.length) lista.remove();
    }
  }

  // ---------- Grafika ----------
  _utworzGrafike() {
    try {
      const canvas = document.getElementById('plotno');
      this.renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: this.jakosc === 'wysoka',
        powerPreference: 'high-performance',
      });
      this.renderer.setPixelRatio(1);
      this.webgl2 = true;
      this.gpu = this._nazwaKartyGraficznej();
      this.swiat = new Swiat({ anizotropia: Math.min(4, this.renderer.capabilities.getMaxAnisotropy()) });
      this.ekran = new PodzielonyEkran(this.renderer);
      this.kameraMenu = new THREE.PerspectiveCamera(55, 16 / 9, 0.5, 600);
    } catch (e) {
      console.error(e);
      this.renderer = null;
      this.webgl2 = false;
      this.gpu = 'błąd: ' + e.message;
    }
  }

  _nazwaKartyGraficznej() {
    try {
      const gl = this.renderer.getContext();
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      return String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    } catch (e) {
      return '?';
    }
  }

  // Rozdzielczość wewnętrzna: na słabym Xbox One rysujemy max 1280×720
  // i rozciągamy obraz na cały telewizor (dużo szybciej niż 1920×1080)
  _dopasuj() {
    if (!this.renderer) return;
    const dpr = window.devicePixelRatio || 1;
    const fizW = Math.max(1, window.innerWidth * dpr);
    const fizH = Math.max(1, window.innerHeight * dpr);
    const [maxW, maxH] = this.jakosc === 'wysoka' ? [1920, 1080] : [1280, 720];
    const s = Math.min(1, maxW / fizW, maxH / fizH);
    const w = Math.max(1, Math.round(fizW * s));
    const h = Math.max(1, Math.round(fizH * s));
    this.renderer.setSize(w, h, false);
    this.ekran.dopasuj(w, h);
    this.kameraMenu.aspect = w / h;
    this.kameraMenu.updateProjectionMatrix();
    this.rozdzielczosc = `${w}×${h}`;
  }

  // ---------- Ekrany ----------
  _ekranPoczatkowy() {
    if (this.parametry.get('autotest') === '1' && this.renderer) {
      const a1 = this.sterowanie.dodajSztuczne('auto1', 'Autotest 1');
      const a2 = this.sterowanie.dodajSztuczne('auto2', 'Autotest 2');
      this.autotest = [a1, a2];
      this.przejdz('gra', {
        uczestnicy: [
          { nr: 1, kolor: KOLORY_GRACZY[0], urzadzenie: a1 },
          { nr: 2, kolor: KOLORY_GRACZY[1], urzadzenie: a2 },
        ],
      });
      return;
    }
    const ekran = this.parametry.get('ekran');
    this.przejdz(ekran === 'test' || ekran === 'lobby' ? ekran : 'start');
  }

  przejdz(nazwa, dane = {}) {
    if (nazwa === 'gra' && !this.renderer) {
      this.komunikat('Ta przeglądarka nie obsługuje grafiki 3D (WebGL2).', 4000);
      return;
    }
    // Zmiana następuje na początku następnej klatki, żeby to samo
    // naciśnięcie przycisku nie zadziałało od razu na nowym ekranie
    this.oczekujace = { nazwa, dane };
  }

  _zmienEkran() {
    const { nazwa, dane } = this.oczekujace;
    this.oczekujace = null;
    if (this.aktualny) this.aktualny.ukryj();
    this.aktualny = this.ekrany[nazwa];
    this.aktualnaNazwa = nazwa;
    this.aktualny.pokaz(dane);
  }

  // Wywoływane przy pierwszym naciśnięciu na ekranie startowym
  pierwszaInterakcja() {
    uzbrojPulapkeCofania();
    pelnyEkran();
    nieUsypiajEkranu();
  }

  komunikat(tekst, czasMs) {
    komunikat(tekst, czasMs);
  }

  diagnostyka() {
    return {
      obslugaPadow: this.sterowanie.obslugaPadow,
      webgl2: this.webgl2,
      gpu: this.gpu,
      rozdzielczosc: this.rozdzielczosc,
      fps: this.fps,
    };
  }

  // ---------- Pętla gry ----------
  petla(czas) {
    requestAnimationFrame(this.petla);
    let dt = (czas - this.ostatniCzas) / 1000;
    this.ostatniCzas = czas;
    if (!(dt > 0)) dt = 0;
    const dtPrawdziwy = dt;   // do licznika FPS (pokazuje też spadki poniżej 20 klatek)
    dt = Math.min(dt, 0.05); // po zacięciu nie "teleportujemy" graczy

    this.sterowanie.aktualizuj(dt);
    if (this.autotest) this._sterujAutotestem(czas / 1000);

    if (this.oczekujace) {
      this._zmienEkran();
    } else if (this.aktualny) {
      this.aktualny.aktualizuj(dt);
    }
    this._podpowiedzXbox();

    this._renderuj(czas / 1000);
    this._policzFps(Math.min(dtPrawdziwy, 1));
  }

  // Pokazuje podpowiedź, gdy pad działa jak kursor (Edge na Xboxie w trybie przeglądania)
  _podpowiedzXbox() {
    const st = this.sterowanie;
    const xboxBezPada = czyXbox && st.ostatniPad === 0 && !st.uzytoKlawiatury;
    const pokaz = xboxBezPada || st.kursorZamiastPada();
    if (pokaz !== this.podpowiedzWidoczna) {
      this.podpowiedzWidoczna = pokaz;
      for (const el of this.elPodpowiedzi) el.classList.toggle('ukryty', !pokaz);
    }
    // W trakcie meczu na Xboxie pad przełączył się na kursor: zatrzymujemy grę,
    // a w pauzie widać podpowiedź, jak to naprawić
    if (pokaz && czyXbox && this.aktualnaNazwa === 'gra') this.ekrany.gra.wstrzymaj();
  }

  _renderuj(t) {
    if (!this.renderer) return;
    if (this.aktualnaNazwa === 'gra') {
      this.ekran.renderuj(this.swiat.scena);
      return;
    }
    // W menu kamera powoli krąży nad parkiem
    const r = this.renderer;
    const rozmiar = r.getSize(this._rozmiar || (this._rozmiar = new THREE.Vector2()));
    r.setScissorTest(false);
    r.setViewport(0, 0, rozmiar.x, rozmiar.y);
    const kat = t * 0.06;
    this.kameraMenu.position.set(Math.cos(kat) * 115, 42, Math.sin(kat) * 115);
    this.kameraMenu.lookAt(0, 0, 0);
    r.render(this.swiat.scena, this.kameraMenu);
  }

  _policzFps(dt) {
    this.klatki++;
    this.czasFps += dt;
    if (this.czasFps >= 0.5) {
      this.fps = Math.round(this.klatki / this.czasFps);
      this.klatki = 0;
      this.czasFps = 0;
      this.elFps.textContent = `${this.fps} FPS · ${this.rozdzielczosc}`;
    }
  }

  // Sztuczni gracze do automatycznego sprawdzania (bez padów)
  _sterujAutotestem(t) {
    const [a1, a2] = this.autotest;
    a1.sztuczneWejscie.ly = -1;
    a1.sztuczneWejscie.lx = Math.sin(t * 0.7) * 0.6;
    a1.sztuczneWejscie.przyciski[P.A] = t % 2 < 0.1;
    a2.sztuczneWejscie.ly = -0.8;
    a2.sztuczneWejscie.lx = -0.35;
    a2.sztuczneWejscie.przyciski[P.A] = (t + 1) % 3 < 0.1;
  }
}

window.__gra = new Aplikacja();

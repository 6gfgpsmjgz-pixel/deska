// ============================================================
//  PODZIELONY EKRAN: osobna kamera dla każdego gracza
// ============================================================
//  1 gracz  → cały ekran
//  2 graczy → gracz 1 na górze, gracz 2 na dole
//
//  Kamera jedzie za plecami gracza. W locie (np. nad quarter pipe'em)
//  prawie się nie obraca, żeby obraz nie wirował; po lądowaniu
//  spokojnie wraca za plecy. Im szybciej, tym dalej i szerzej.

import * as THREE from 'three';

function zawin(a) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

export class PodzielonyEkran {
  constructor(renderer) {
    this.renderer = renderer;
    this.kamery = [];
    this.cele = [];          // wygładzony punkt, na który patrzy kamera
    this.katy = [];          // wygładzony kierunek kamery (osobno od kierunku deski)
    this.fovBazowy = 62;
    this.szer = 1;
    this.wys = 1;
  }

  ustawLiczbeGraczy(n) {
    this.kamery = [];
    this.cele = [];
    this.katy = [];
    // Połówka ekranu jest bardzo szeroka, więc mniejszy kąt widzenia
    // w pionie, inaczej obraz wyglądałby jak przez rybie oko
    this.fovBazowy = n === 1 ? 62 : 44;
    for (let i = 0; i < n; i++) {
      const kamera = new THREE.PerspectiveCamera(this.fovBazowy, 1, 0.2, 450);
      this.kamery.push(kamera);
      this.cele.push(new THREE.Vector3());
      this.katy.push(0);
    }
    this._ustawProporcje();
  }

  dopasuj(szer, wys) {
    this.szer = szer;
    this.wys = wys;
    this._ustawProporcje();
  }

  _ustawProporcje() {
    const n = this.kamery.length;
    for (const k of this.kamery) {
      k.aspect = this.szer / (this.wys / n);
      k.updateProjectionMatrix();
    }
  }

  sledz(i, gracz, dt, swiat, natychmiast = false) {
    const kamera = this.kamery[i];
    if (!kamera) return;

    // Kierunek kamery dogania kierunek deski: szybko na ziemi, bardzo wolno w locie
    if (natychmiast) {
      this.katy[i] = gracz.kat;
    } else {
      const tempo = gracz.naZiemi || gracz.grind ? 5 : 0.6;
      this.katy[i] += zawin(gracz.kat - this.katy[i]) * (1 - Math.exp(-dt * tempo));
    }
    const kx = Math.sin(this.katy[i]);
    const kz = Math.cos(this.katy[i]);
    const predkosc = Math.abs(gracz.predkosc);
    const odleglosc = 6 + predkosc * 0.12;
    const wysokosc = 2.6 + predkosc * 0.04;

    const celX = gracz.pozycja.x - kx * odleglosc;
    const celY = gracz.pozycja.y + wysokosc;
    const celZ = gracz.pozycja.z - kz * odleglosc;
    const patrzX = gracz.pozycja.x + kx * 3;
    const patrzY = gracz.pozycja.y + 1;
    const patrzZ = gracz.pozycja.z + kz * 3;

    const cel = this.cele[i];
    if (natychmiast) {
      kamera.position.set(celX, celY, celZ);
      cel.set(patrzX, patrzY, patrzZ);
    } else {
      // Wygładzanie niezależne od liczby klatek na sekundę.
      // W pionie wolniej w locie: kamera nie skacze razem z graczem.
      const a = 1 - Math.exp(-dt * 6);
      const ay = 1 - Math.exp(-dt * (gracz.naZiemi ? 6 : 2.5));
      const b = 1 - Math.exp(-dt * 10);
      kamera.position.x += (celX - kamera.position.x) * a;
      kamera.position.y += (celY - kamera.position.y) * ay;
      kamera.position.z += (celZ - kamera.position.z) * a;
      cel.x += (patrzX - cel.x) * b;
      cel.y += (patrzY - cel.y) * b;
      cel.z += (patrzZ - cel.z) * b;
    }

    // Kamera nie wchodzi do kamienic za granicą świata, pod rampy ani pod ziemię
    if (swiat && swiat.ogranKamery) {
      swiat.ogranKamery(kamera.position);
    } else if (swiat && swiat.granica) {
      const g = swiat.granica;
      kamera.position.x = Math.max(-g, Math.min(g, kamera.position.x));
      kamera.position.z = Math.max(-g, Math.min(g, kamera.position.z));
    }
    let teren = swiat ? swiat.wysokosc(kamera.position.x, kamera.position.z) : 0;
    if (teren >= 100) teren = 1.2;   // za murkiem placu
    kamera.position.y = Math.max(teren + 0.6, kamera.position.y);
    kamera.lookAt(cel);

    // Szerszy kąt widzenia przy dużej prędkości (wrażenie pędu)
    const fov = this.fovBazowy + Math.min(10, Math.max(0, predkosc - 6) * 0.6);
    if (natychmiast) {
      kamera.fov = fov;
      kamera.updateProjectionMatrix();
    } else if (Math.abs(kamera.fov - fov) > 0.05) {
      kamera.fov += (fov - kamera.fov) * (1 - Math.exp(-dt * 3));
      kamera.updateProjectionMatrix();
    }
  }

  renderuj(scena) {
    const r = this.renderer;
    const n = this.kamery.length;
    const wysPola = Math.floor(this.wys / n);
    r.setScissorTest(true);
    for (let i = 0; i < n; i++) {
      // W WebGL y liczy się od dołu: gracz 1 (i = 0) dostaje górną połowę
      const y = this.wys - wysPola * (i + 1);
      r.setViewport(0, y, this.szer, wysPola);
      r.setScissor(0, y, this.szer, wysPola);
      r.render(scena, this.kamery[i]);
    }
    r.setScissorTest(false);
  }
}

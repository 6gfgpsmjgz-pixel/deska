// ============================================================
//  PODZIELONY EKRAN: osobna kamera dla każdego gracza
// ============================================================
//  1 gracz  → cały ekran
//  2 graczy → gracz 1 na górze, gracz 2 na dole

import * as THREE from 'three';

export class PodzielonyEkran {
  constructor(renderer) {
    this.renderer = renderer;
    this.kamery = [];
    this.cele = [];          // wygładzony punkt, na który patrzy kamera
    this.szer = 1;
    this.wys = 1;
  }

  ustawLiczbeGraczy(n) {
    this.kamery = [];
    this.cele = [];
    for (let i = 0; i < n; i++) {
      // Połówka ekranu jest bardzo szeroka, więc mniejszy kąt widzenia
      // w pionie, inaczej obraz wyglądałby jak przez rybie oko
      const kamera = new THREE.PerspectiveCamera(n === 1 ? 62 : 44, 1, 0.1, 400);
      this.kamery.push(kamera);
      this.cele.push(new THREE.Vector3());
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

  // Kamera jedzie za plecami gracza; im szybciej, tym dalej
  sledz(i, gracz, dt, natychmiast = false) {
    const kamera = this.kamery[i];
    if (!kamera) return;
    const kx = Math.sin(gracz.kat);
    const kz = Math.cos(gracz.kat);
    const predkosc = Math.abs(gracz.predkosc);
    const odleglosc = 6 + predkosc * 0.15;
    const wysokosc = 2.8 + predkosc * 0.05;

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
      // Wygładzanie niezależne od liczby klatek na sekundę
      const a = 1 - Math.exp(-dt * 6);
      const b = 1 - Math.exp(-dt * 10);
      kamera.position.x += (celX - kamera.position.x) * a;
      kamera.position.y += (celY - kamera.position.y) * a;
      kamera.position.z += (celZ - kamera.position.z) * a;
      cel.x += (patrzX - cel.x) * b;
      cel.y += (patrzY - cel.y) * b;
      cel.z += (patrzZ - cel.z) * b;
    }
    kamera.position.y = Math.max(0.6, kamera.position.y);
    kamera.lookAt(cel);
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

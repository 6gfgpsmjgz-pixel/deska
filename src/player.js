// ============================================================
//  GRACZ: kostka na desce (etap 1)
// ============================================================
//  Prosta jazda: gaz, hamulec, skręt, mały skok na A, kolizje
//  z blokami i murkiem. W etapie 2 dostanie prawdziwą fizykę deski
//  (rampy, pędy), w etapie 3 model skatera.

import * as THREE from 'three';
import { P } from './input.js';
import { ROZMIAR_ARENY, pobierzTeksturaCienia } from './world.js';

// Wszystkie liczby jazdy w jednym miejscu: łatwo stroić po testach z padem
export const JAZDA = {
  maksPredkosc: 14,      // m/s (około 50 km/h)
  maksWstecz: 3,         // m/s
  zwlokaWstecz: 0.5,     // s: tyle trzeba trzymać gałkę w dół na postoju, żeby jechać do tyłu
  przyspieszenie: 9,     // m/s² przy gałce do końca
  hamowanie: 18,         // m/s²
  tarcie: 1.2,           // m/s² zwalnianie bez gazu
  skret: 2.6,            // rad/s
  skretWPowietrzu: 0.5,  // ułamek skrętu w powietrzu
  skok: 7,               // m/s w górę
  grawitacja: 22,        // m/s²
  promien: 0.6,          // m, do kolizji
};

const _wektor = new THREE.Vector3();

export class Gracz {
  constructor(nr, kolor, swiat) {
    this.nr = nr;
    this.kolor = kolor;
    this.pozycja = new THREE.Vector3();
    this.kat = 0;              // kierunek jazdy (0 = oś +Z)
    this.predkosc = 0;         // m/s wzdłuż kierunku (ujemna = do tyłu)
    this.vy = 0;               // prędkość pionowa
    this.naZiemi = true;
    this.podloze = 0;          // wysokość powierzchni pod graczem
    this.przechyl = 0;         // tylko wygląd
    this.czasPostoju = 0;      // jak długo hamujemy na postoju
    this.chlodzenieUderzenia = 0;
    this.zdarzenia = [];       // { typ: 'uderzenie' | 'ladowanie', sila } → wibracje
    this.model = this._zbudujModel();
    swiat.scena.add(this.model);
  }

  get kierunek() {
    return _wektor.set(Math.sin(this.kat), 0, Math.cos(this.kat));
  }

  ustawStart(x, z, kat) {
    this.pozycja.set(x, 0, z);
    this.kat = kat;
    this.predkosc = 0;
    this.vy = 0;
    this.naZiemi = true;
    this.podloze = 0;
    this._odswiezModel(0);
  }

  usun(swiat) {
    swiat.scena.remove(this.model);
  }

  // wejscie = Urzadzenie albo null (np. gdy pad odłączony)
  aktualizuj(dt, wejscie, swiat) {
    const J = JAZDA;
    const lx = wejscie ? wejscie.lx : 0;
    const ly = wejscie ? wejscie.ly : 0;
    const gaz = Math.max(0, -ly);
    const hamulec = Math.max(0, ly);
    this.chlodzenieUderzenia = Math.max(0, this.chlodzenieUderzenia - dt);

    // --- Prędkość ---
    if (this.naZiemi) {
      if (gaz > 0) this.predkosc += J.przyspieszenie * gaz * dt;
      if (hamulec > 0) {
        if (this.predkosc > 0.3) {
          this.predkosc = Math.max(0, this.predkosc - J.hamowanie * hamulec * dt);
          this.czasPostoju = 0;
        } else {
          // Deska najpierw staje. Do tyłu rusza dopiero, gdy gałka
          // jest dalej trzymana w dół (przydaje się, żeby odjechać od ściany)
          this.czasPostoju += dt;
          if (this.czasPostoju > J.zwlokaWstecz) this.predkosc -= 4 * hamulec * dt;
        }
      } else {
        this.czasPostoju = 0;
      }
      const tarcie = J.tarcie * dt;
      if (Math.abs(this.predkosc) <= tarcie) {
        if (gaz === 0 && hamulec === 0) this.predkosc = 0;
      } else {
        this.predkosc -= Math.sign(this.predkosc) * tarcie;
      }
      this.predkosc = Math.min(J.maksPredkosc, Math.max(-J.maksWstecz, this.predkosc));
    }

    // --- Skręt ---
    const silaSkretu = 0.35 + 0.65 * Math.min(1, Math.abs(this.predkosc) / 5);
    this.kat -= lx * J.skret * silaSkretu * dt * (this.naZiemi ? 1 : J.skretWPowietrzu);

    // --- Ruch poziomy ---
    const kx = Math.sin(this.kat);
    const kz = Math.cos(this.kat);
    this.pozycja.x += kx * this.predkosc * dt;
    this.pozycja.z += kz * this.predkosc * dt;

    // --- Kolizje z blokami (albo stanie na nich) ---
    const r = J.promien;
    let podloze = 0;
    for (const b of swiat.bloki) {
      const dx = this.pozycja.x - b.x;
      const dz = this.pozycja.z - b.z;
      if (this.pozycja.y >= b.wys - 0.35) {
        // Jesteśmy na wysokości dachu bloku: można na nim jechać
        if (Math.abs(dx) < b.hx && Math.abs(dz) < b.hz) podloze = Math.max(podloze, b.wys);
        continue;
      }
      const ox = b.hx + r - Math.abs(dx);
      const oz = b.hz + r - Math.abs(dz);
      if (ox > 0 && oz > 0) {
        if (ox < oz) {
          const s = Math.sign(dx) || 1;
          this.pozycja.x += s * ox;
          this._kontakt(s, 0);
        } else {
          const s = Math.sign(dz) || 1;
          this.pozycja.z += s * oz;
          this._kontakt(0, s);
        }
      }
    }

    // --- Murek dookoła placu ---
    const granica = ROZMIAR_ARENY - r;
    if (Math.abs(this.pozycja.x) > granica) {
      const s = Math.sign(this.pozycja.x);
      this.pozycja.x = s * granica;
      this._kontakt(-s, 0);
    }
    if (Math.abs(this.pozycja.z) > granica) {
      const s = Math.sign(this.pozycja.z);
      this.pozycja.z = s * granica;
      this._kontakt(0, -s);
    }

    // --- Skok i grawitacja ---
    if (this.naZiemi && wejscie && wejscie.wlasnieWcisniety(P.A)) {
      this.vy = J.skok;
      this.naZiemi = false;
    }
    if (!this.naZiemi || this.pozycja.y > podloze + 0.001) {
      this.naZiemi = false;
      this.vy -= J.grawitacja * dt;
      this.pozycja.y += this.vy * dt;
      if (this.pozycja.y <= podloze) {
        const sila = -this.vy;
        this.pozycja.y = podloze;
        this.vy = 0;
        this.naZiemi = true;
        if (sila > 6) this.zdarzenia.push({ typ: 'ladowanie', sila: Math.min(1, sila / 14) });
      }
    }
    this.podloze = podloze;

    this._odswiezModel(dt, lx);
  }

  // Zderzenie ze ścianą o normalnej (nx, nz) skierowanej od ściany do gracza
  _kontakt(nx, nz) {
    const kierRuchu = Math.sign(this.predkosc);
    const wSciane = (Math.sin(this.kat) * nx + Math.cos(this.kat) * nz) * kierRuchu;
    if (wSciane < -0.3) {
      // Jedziemy prosto w ścianę: mocno hamujemy
      const bylaPredkosc = Math.abs(this.predkosc);
      this.predkosc *= 0.3;
      if (bylaPredkosc > 2 && this.chlodzenieUderzenia <= 0) {
        this.chlodzenieUderzenia = 0.4;
        this.zdarzenia.push({ typ: 'uderzenie', sila: Math.min(1, bylaPredkosc / JAZDA.maksPredkosc) });
      }
    }
    // Przy uderzeniu "po skosie" gracz po prostu ślizga się wzdłuż ściany
  }

  // Rozpychanie dwóch graczy, gdy na siebie najadą
  static rozepchnij(a, b) {
    if (Math.abs(a.pozycja.y - b.pozycja.y) > 1.2) return;
    const dx = b.pozycja.x - a.pozycja.x;
    const dz = b.pozycja.z - a.pozycja.z;
    const odl = Math.hypot(dx, dz);
    const min = JAZDA.promien * 2;
    if (odl >= min) return;
    const nx = odl > 0.0001 ? dx / odl : 1;
    const nz = odl > 0.0001 ? dz / odl : 0;
    const polowa = (min - odl) / 2;
    a.pozycja.x -= nx * polowa;
    a.pozycja.z -= nz * polowa;
    b.pozycja.x += nx * polowa;
    b.pozycja.z += nz * polowa;
  }

  // ---------- Wygląd ----------
  _zbudujModel() {
    const korzen = new THREE.Group();     // stoi na ziemi, obraca się z kierunkiem
    const cialo = new THREE.Group();      // podskakuje i przechyla się
    korzen.add(cialo);

    const kolor = new THREE.Color(this.kolor);
    const matKolor = new THREE.MeshLambertMaterial({ color: kolor });
    const matDeska = new THREE.MeshLambertMaterial({ color: '#2b2b33' });

    // Deska
    const deska = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.07, 1.7), matDeska);
    deska.position.y = 0.17;
    cialo.add(deska);
    const pasek = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.012, 1.4), matKolor);
    pasek.position.y = 0.21;
    cialo.add(pasek);

    // Kółka: jedno polecenie rysowania na 4 kółka
    const kolka = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.14, 0.14, 0.14),
      new THREE.MeshLambertMaterial({ color: '#f2f2f2' }),
      4,
    );
    const m = new THREE.Matrix4();
    let i = 0;
    for (const x of [-0.24, 0.24]) {
      for (const z of [-0.55, 0.55]) kolka.setMatrixAt(i++, m.makeTranslation(x, 0.07, z));
    }
    cialo.add(kolka);

    // Kostka (na razie zamiast skatera)
    const kostka = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), matKolor);
    kostka.position.y = 0.62;
    cialo.add(kostka);
    // "Gogle" z przodu, żeby było widać, gdzie jest przód
    const gogle = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.16, 0.06),
      new THREE.MeshLambertMaterial({ color: '#1d2233' }),
    );
    gogle.position.set(0, 0.74, 0.42);
    cialo.add(gogle);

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
    numer.scale.set(0.9, 0.9, 1);
    numer.position.y = 1.75;
    cialo.add(numer);

    // Cień-plama na ziemi
    const cien = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 2.0),
      new THREE.MeshBasicMaterial({ map: pobierzTeksturaCienia(), transparent: true, depthWrite: false }),
    );
    cien.rotation.x = -Math.PI / 2;
    cien.renderOrder = 1;
    korzen.add(cien);

    this.cialo = cialo;
    this.cien = cien;
    return korzen;
  }

  _odswiezModel(dt, lx = 0) {
    this.model.position.set(this.pozycja.x, 0, this.pozycja.z);
    this.model.rotation.y = this.kat;
    this.cialo.position.y = this.pozycja.y;

    // Przechył w zakręcie (proporcjonalny do prędkości)
    const cel = lx * Math.min(1, Math.abs(this.predkosc) / 8);
    this.przechyl += (cel - this.przechyl) * Math.min(1, dt * 8);
    this.cialo.rotation.z = this.przechyl * 0.3;
    this.cialo.rotation.x = this.naZiemi ? 0 : Math.max(-0.3, Math.min(0.3, -this.vy * 0.03));

    // Cień leży na powierzchni pod graczem i maleje z wysokością
    this.cien.position.y = this.podloze + 0.02;
    const wysokosc = this.pozycja.y - this.podloze;
    const s = Math.max(0.4, 1 - wysokosc * 0.15);
    this.cien.scale.set(s, s, 1);
  }
}

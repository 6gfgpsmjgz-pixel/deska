// ============================================================
//  ŚWIAT: skatepark „Betonowy Ogród” (etap 6)
// ============================================================
//  Betonowy plac otoczony murkiem. Środek: funbox, kickery i duży
//  quarter pipe. Lewa strona: halfpipe i Skocznia przez przerwę.
//  Prawa: bank, basen (bowl) i schody. Tył: piramida i Ściana,
//  najwyższa rampa w parku (ok. 4,5 m, pionowe loty).

import * as THREE from 'three';
import { kicker, quarterPipe, funbox, bank, skrzynia, skocznia, ladowanie, schody, fale } from './teren.js';

export const ROZMIAR_ARENY = 125; // odległość od środka do murku (metry)

const PI = Math.PI;

// Donice z drzewami: przeszkody, a przy okazji park wygląda bardziej naturalnie
const DONICE = [[-20, 20], [25, 58], [-25, 62], [46, -4], [-55, -19], [-100, 0], [100, 40],
  [60, 98], [-60, 100], [100, -100], [-100, -100], [0, -105], [-90, 75], [90, -45]];

// Układ placu. Okolica startu (x od -30 do 30, z od -30 do 0) zostaje płaska.
function zbudujElementy() {
  return [
    // Funbox na środku: najazd od strony startu, blat, zjazd
    funbox({ x: 0, z: 22, szer: 8, najazd: 3, blat: 8, wysokosc: 1 }),
    // Kickery po bokach
    kicker({ x: -30, z: 10, szer: 3 }),
    kicker({ x: 30, z: 10, szer: 3, dlugosc: 2.8, wysokosc: 1.4 }),
    // Halfpipe po lewej: dwa quarter pipe'y naprzeciw siebie, 12 m płaskiego dna
    quarterPipe({ x: -60, z: 40, kat: -PI / 2, szer: 16, promien: 3 }),
    quarterPipe({ x: -48, z: 40, kat: PI / 2, szer: 16, promien: 3 }),
    // Duży quarter pipe pod tylnym murkiem
    quarterPipe({ x: 0, z: 70, kat: 0, szer: 40, promien: 4.2 }),
    // Bank po prawej
    bank({ x: 62, z: 30, kat: PI / 2, szer: 30 }),
    // Kontenery i filary
    skrzynia({ x: -45, z: -45, szer: 14, dlugosc: 5, wysokosc: 3, kat: PI / 2, kolor: '#d9534f' }),
    skrzynia({ x: 50, z: -40, szer: 5, dlugosc: 14, wysokosc: 3, kolor: '#3a9d5d' }),
    skrzynia({ x: 40, z: -12, szer: 10, dlugosc: 1.2, wysokosc: 0.45, kat: PI / 2, kolor: '#8f949c' }), // niski murek
    skrzynia({ x: -15, z: -62, szer: 3, dlugosc: 3, wysokosc: 5, kolor: '#8e8e99' }),
    skrzynia({ x: 20, z: -62, szer: 3, dlugosc: 3, wysokosc: 5, kolor: '#8e8e99' }),

    // ----- Skocznia (lewa strona): najazd, wybicie, 4 m przerwy i długi zjazd -----
    // Ze zwykłym odpychaniem trzeba ollie na wybiciu, ze speedem (RT) przelatuje się z zapasem
    skocznia({ x: -78, z: -20, szer: 8, najazd: 10, wysokosc: 1.8, podest: 3, wybicie: 1.5, wysWybicia: 0.6, kolor: '#b98a5a' }),
    ladowanie({ x: -78, z: -1.5, szer: 8, wysokosc: 1.6, podest: 1.5, zjazd: 9, kolor: '#b98a5a' }),

    // ----- Basen (prawy tył): cztery quarter pipe'y dookoła płaskiego dna 14 × 14 m -----
    ...basen(62, 68, 14),

    // ----- Schody (prawa strona): najazd na podest 1,5 m i 4 stopnie w dół (deska nad nimi przelatuje) -----
    schody({ x: 56, z: -20, kat: PI / 2, szer: 6, stopnie: 4, glebokoscStopnia: 0.7 }),

    // ----- Piramida (tył): dwa funboxy na krzyż -----
    funbox({ x: 0, z: -57, szer: 6, najazd: 3, blat: 8, wysokosc: 1.2, kolor: '#c9b48a' }),
    funbox({ x: -7, z: -50, kat: PI / 2, szer: 6, najazd: 3, blat: 8, wysokosc: 1.2, kolor: '#c9b48a' }),

    // ----- Ściana: najwyższa rampa w parku, pod tylnym murkiem -----
    quarterPipe({ x: 0, z: -79, kat: PI, szer: 36, promien: 5.5, maksKat: 80, kolor: '#8fa0b3' }),

    // ----- Ławki do przeskakiwania (ollie) -----
    skrzynia({ x: -25, z: -40, szer: 4, dlugosc: 0.8, wysokosc: 0.5, kolor: '#8b6f4e' }),
    skrzynia({ x: 28, z: -55, szer: 4, dlugosc: 0.8, wysokosc: 0.5, kolor: '#8b6f4e' }),

    // ----- Mini-halfpipe (prawa strona środka) i dodatkowe kickery -----
    quarterPipe({ x: 24, z: 38, kat: -PI / 2, szer: 10, promien: 2.2, kolor: '#a9a3b6' }),
    quarterPipe({ x: 40, z: 38, kat: PI / 2, szer: 10, promien: 2.2, kolor: '#a9a3b6' }),
    kicker({ x: -45, z: -15, szer: 3, dlugosc: 2.6, wysokosc: 1.3, kolor: '#b98a5a' }),
    kicker({ x: -20, z: -45, kat: PI / 2, szer: 3, dlugosc: 2.6, wysokosc: 1.3, kolor: '#b98a5a' }),

    // ===== Nowe strefy przy murku (plac powiększony do 250 × 250 m) =====
    // Północ: Rura (duży halfpipe), duże schody, manual pad, quarter pipe pod murkiem
    quarterPipe({ x: -30, z: 108, kat: -PI / 2, szer: 20, promien: 4, maksKat: 85, kolor: '#a9b4c0' }),
    quarterPipe({ x: -14, z: 108, kat: PI / 2, szer: 20, promien: 4, maksKat: 85, kolor: '#a9b4c0' }),
    schody({ x: 12, z: 104, kat: PI / 2, szer: 8, najazd: 8, wysokosc: 2.25, podest: 5, stopnie: 6, glebokoscStopnia: 0.8 }),
    skrzynia({ x: 45, z: 100, kat: PI / 2, szer: 2.5, dlugosc: 10, wysokosc: 0.28, kolor: '#9c9a94' }),
    quarterPipe({ x: 60, z: 112, kat: 0, szer: 30, promien: 3.5, maksKat: 75 }),
    // Wschód: fale (pump track), wielka skocznia przez 7 m przerwy (tylko ze speedem), bank pod murkiem
    fale({ x: 108, z: -70, szer: 8, dlugosc: 40, garby: 4, wysokosc: 1.2 }),
    skocznia({ x: 110, z: -10, szer: 8, najazd: 14, wysokosc: 2.6, podest: 3, wybicie: 1.8, wysWybicia: 0.9, kolor: '#b98a5a' }),
    ladowanie({ x: 110, z: 15.8, szer: 8, wysokosc: 2.4, podest: 2, zjazd: 12, kolor: '#b98a5a' }),
    bank({ x: 112, z: 70, kat: PI / 2, szer: 40, dlugosc: 5, wysokosc: 2 }),
    // Południe: Misa (głęboki basen), Grzbiet (dwa quarter pipe'y plecami), ławki
    ...basen(-40, -108, 18, { promien: 3.5, maksKat: 80 }),
    quarterPipe({ x: 30, z: -115, kat: 0, szer: 16, promien: 3, maksKat: 70, podest: 0.3 }),
    quarterPipe({ x: 30, z: -108.76, kat: PI, szer: 16, promien: 3, maksKat: 70, podest: 0.3 }),
    skrzynia({ x: 60, z: -100, szer: 4, dlugosc: 0.8, wysokosc: 0.5, kolor: '#8b6f4e' }),
    skrzynia({ x: 70, z: -106, szer: 4, dlugosc: 0.8, wysokosc: 0.5, kolor: '#8b6f4e' }),
    skrzynia({ x: 80, z: -100, szer: 4, dlugosc: 0.8, wysokosc: 0.5, kolor: '#8b6f4e' }),
    // Zachód: Wulkan (duża piramida), długi quarter pipe z kickerem przed nim
    funbox({ x: -108, z: 31, szer: 6, najazd: 6, blat: 6, wysokosc: 1.8, kolor: '#c9b48a' }),
    funbox({ x: -117, z: 40, kat: PI / 2, szer: 6, najazd: 6, blat: 6, wysokosc: 1.8, kolor: '#c9b48a' }),
    quarterPipe({ x: -112, z: -40, kat: -PI / 2, szer: 40, promien: 3.5, maksKat: 78 }),
    kicker({ x: -100, z: -40, kat: -PI / 2, szer: 3, kolor: '#b98a5a' }),
    // Donice z drzewami (drzewa dodaje _dekoracje)
    ...DONICE.map(([x, z]) => skrzynia({ x, z, szer: 3, dlugosc: 3, wysokosc: 0.6, kolor: '#9a9a94' })),
  ];
}

// Basen (bowl): cztery quarter pipe'y skierowane do środka. W narożnikach zostaje wyjazd.
function basen(cx, cz, bok, opcje = {}) {
  const p = bok / 2;
  const qp = { szer: bok, promien: 2.6, maksKat: 75, podest: 2, kolor: '#9fb6c2', ...opcje };
  return [
    quarterPipe({ ...qp, x: cx, z: cz + p, kat: 0 }),
    quarterPipe({ ...qp, x: cx, z: cz - p, kat: PI }),
    quarterPipe({ ...qp, x: cx + p, z: cz, kat: PI / 2 }),
    quarterPipe({ ...qp, x: cx - p, z: cz, kat: -PI / 2 }),
  ];
}

// Prosty generator liczb losowych z ziarnem: świat zawsze wygląda tak samo
function losowe(ziarno) {
  let a = ziarno >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Swiat {
  constructor({ anizotropia = 1 } = {}) {
    this.scena = new THREE.Scene();
    const niebo = new THREE.Color('#8fd3ff');
    this.scena.background = niebo;
    this.scena.fog = new THREE.Fog(niebo, 110, 340);

    // Rampy i przeszkody (z nich liczona jest wysokość terenu)
    this.elementy = zbudujElementy();

    this._swiatla();
    this._ziemia(anizotropia);
    this._murek();
    this._elementy();
    this._dekoracje();
    this._drzewa();
  }

  // ---------- Teren dla fizyki ----------

  // Wysokość powierzchni w punkcie (x, z). Za murkiem: "ściana" bardzo wysoko.
  wysokosc(x, z) {
    const g = ROZMIAR_ARENY - 0.6;
    if (x > g || x < -g || z > g || z < -g) return 100;
    let h = 0;
    for (const e of this.elementy) {
      const v = e.wysokosc(x, z);
      if (v > h) h = v;
    }
    return h;
  }

  // Nachylenie [dh/dx, dh/dz]. Pomija pionowe uskoki (ściany skrzyń, tył kickera),
  // żeby jazda obok przeszkody nie dostała "nieskończonej" pochyłości.
  nachylenie(x, z, wyn) {
    const e = 0.06;
    const prog = 0.3;
    const h0 = this.wysokosc(x, z);
    const jeden = (hp, hm) => {
      const okP = Math.abs(hp - h0) < prog;
      const okM = Math.abs(hm - h0) < prog;
      if (okP && okM) return (hp - hm) / (2 * e);
      if (okP) return (hp - h0) / e;
      if (okM) return (h0 - hm) / e;
      return 0;
    };
    wyn[0] = jeden(this.wysokosc(x + e, z), this.wysokosc(x - e, z));
    wyn[1] = jeden(this.wysokosc(x, z + e), this.wysokosc(x, z - e));
    return wyn;
  }

  _swiatla() {
    this.scena.add(new THREE.HemisphereLight('#e4f5ff', '#6b8f4e', 1.7));
    const slonce = new THREE.DirectionalLight('#fff1d6', 2.3);
    slonce.position.set(40, 80, 25);
    this.scena.add(slonce);
  }

  _ziemia(anizotropia) {
    // Tekstura płyt betonowych rysowana w kodzie (zero plików do pobrania)
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#b9bec6';
    g.fillRect(0, 0, 256, 256);
    const los = losowe(7);
    for (let i = 0; i < 1400; i++) {
      const jasnosc = 150 + Math.floor(los() * 70);
      g.fillStyle = `rgba(${jasnosc},${jasnosc},${jasnosc + 6},0.35)`;
      g.fillRect(los() * 256, los() * 256, 2, 2);
    }
    g.fillStyle = '#8d929b';
    g.fillRect(0, 0, 256, 4);
    g.fillRect(0, 0, 4, 256);

    const tekstura = new THREE.CanvasTexture(c);
    tekstura.colorSpace = THREE.SRGBColorSpace;
    tekstura.wrapS = tekstura.wrapT = THREE.RepeatWrapping;
    const bok = ROZMIAR_ARENY * 2;
    tekstura.repeat.set(bok / 4, bok / 4); // jedna płyta = 4 m
    tekstura.anisotropy = anizotropia;

    const beton = new THREE.Mesh(
      new THREE.PlaneGeometry(bok, bok),
      new THREE.MeshLambertMaterial({ map: tekstura }),
    );
    beton.rotation.x = -Math.PI / 2;
    this.scena.add(beton);

    // Trawa dookoła placu, z dziurą na plac: nie leży pod betonem,
    // więc w oddali nie migocze (beton i trawa "walczyłyby" o te same piksele).
    // Krawędź dziury chowa się pod murkiem.
    const zew = 450;
    const wew = ROZMIAR_ARENY + 0.5;
    const ksztalt = new THREE.Shape([
      new THREE.Vector2(-zew, -zew), new THREE.Vector2(zew, -zew),
      new THREE.Vector2(zew, zew), new THREE.Vector2(-zew, zew),
    ]);
    ksztalt.holes.push(new THREE.Path([
      new THREE.Vector2(-wew, -wew), new THREE.Vector2(-wew, wew),
      new THREE.Vector2(wew, wew), new THREE.Vector2(wew, -wew),
    ]));
    const trawa = new THREE.Mesh(
      new THREE.ShapeGeometry(ksztalt),
      new THREE.MeshLambertMaterial({ color: '#6fae4a' }),
    );
    trawa.rotation.x = -Math.PI / 2;
    trawa.position.y = -0.02;
    this.scena.add(trawa);

    // Żółte koło na środku i linia startu
    const farba = new THREE.MeshBasicMaterial({
      color: '#f5c518',
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const kolo = new THREE.Mesh(new THREE.RingGeometry(9, 9.6, 48), farba);
    kolo.rotation.x = -Math.PI / 2;
    kolo.position.y = 0.01;
    this.scena.add(kolo);

    const linia = new THREE.Mesh(new THREE.PlaneGeometry(14, 0.6), farba);
    linia.rotation.x = -Math.PI / 2;
    linia.position.set(0, 0.01, -8);
    this.scena.add(linia);
  }

  _murek() {
    const material = new THREE.MeshLambertMaterial({ color: '#d7d2c8' });
    const dl = ROZMIAR_ARENY * 2 + 2;
    const wys = 1.2;
    const ustawienia = [
      [0, ROZMIAR_ARENY + 0.5, dl, 1],
      [0, -ROZMIAR_ARENY - 0.5, dl, 1],
      [ROZMIAR_ARENY + 0.5, 0, 1, dl],
      [-ROZMIAR_ARENY - 0.5, 0, 1, dl],
    ];
    for (const [x, z, sx, sz] of ustawienia) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, wys, sz), material);
      m.position.set(x, wys / 2, z);
      this.scena.add(m);
    }
  }

  _elementy() {
    const materialy = new Map();
    for (const e of this.elementy) this.scena.add(e.zbudujSiatke(materialy));
  }

  // Kolorowe strefy na betonie pod przeszkodami i latarnie dookoła placu (bez fizyki)
  _dekoracje() {
    const strefy = [
      [-78, -4, 12, 40, '#f2c9a8'],   // skocznia
      [62, 68, 30, 30, '#bfe3ea'],    // basen
      [0, -72, 44, 34, '#c9d8f0'],    // ściana i piramida
      [32, 38, 22, 14, '#ecd0e4'],    // mini-halfpipe
      [-54, 40, 24, 20, '#d9dde3'],   // halfpipe
    ];
    for (const [x, z, w, d, kolor] of strefy) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({
        color: kolor, transparent: true, opacity: 0.35, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
      }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.005, z);
      this.scena.add(m);
    }

    // Latarnie na murku co 30 m (dwa InstancedMesh = dwa polecenia rysowania)
    const miejsca = [];
    const g = ROZMIAR_ARENY + 0.5;
    for (let t = -ROZMIAR_ARENY + 20; t <= ROZMIAR_ARENY - 20; t += 30) miejsca.push([t, g], [t, -g], [g, t], [-g, t]);
    const slupy = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.15, 0.22, 9, 6),
      new THREE.MeshLambertMaterial({ color: '#4a4f57' }), miejsca.length);
    const lampy = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 0.35, 0.7),
      new THREE.MeshBasicMaterial({ color: '#fff4c2' }), miejsca.length);
    const m = new THREE.Matrix4();
    miejsca.forEach(([x, z], i) => {
      m.makeTranslation(x, 4.5, z);
      slupy.setMatrixAt(i, m);
      m.makeTranslation(x * 0.985, 9, z * 0.985);
      lampy.setMatrixAt(i, m);
    });
    this.scena.add(slupy, lampy);

    // Drzewa w donicach
    const pien = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.15, 0.22, 2.2, 6),
      new THREE.MeshLambertMaterial({ color: '#7a5230' }), DONICE.length);
    const korona = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.5, 1),
      new THREE.MeshLambertMaterial({ color: '#4f8a3c', flatShading: true }), DONICE.length);
    DONICE.forEach(([x, z], i) => {
      m.makeTranslation(x, 1.7, z);
      pien.setMatrixAt(i, m);
      m.makeScale(1, 1.15, 1).setPosition(x, 3.6, z);
      korona.setMatrixAt(i, m);
    });
    this.scena.add(pien, korona);
  }

  _drzewa() {
    // InstancedMesh = wszystkie drzewa rysowane jednym poleceniem (szybko na Xboxie)
    const ile = 70;
    const pnie = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.35, 0.5, 3, 6),
      new THREE.MeshLambertMaterial({ color: '#7a5230' }),
      ile,
    );
    const korony = new THREE.InstancedMesh(
      new THREE.ConeGeometry(2.6, 6, 7),
      new THREE.MeshLambertMaterial({ color: '#2f7d3a' }),
      ile,
    );
    const los = losowe(42);
    const m = new THREE.Matrix4();
    const poz = new THREE.Vector3();
    const obrot = new THREE.Quaternion();
    const skala = new THREE.Vector3();
    for (let i = 0; i < ile; i++) {
      const kat = (i / ile) * Math.PI * 2 + los() * 0.08;
      const r = ROZMIAR_ARENY * 1.45 + los() * 50;
      // Plac jest kwadratowy, więc drzewa stawiamy na "kwadratowym" pierścieniu
      const kx = Math.cos(kat);
      const kz = Math.sin(kat);
      const k = r / Math.max(Math.abs(kx), Math.abs(kz)) * 0.8;
      const s = 0.8 + los() * 0.7;
      skala.set(s, s, s);
      poz.set(kx * k, 1.5 * s, kz * k);
      m.compose(poz, obrot, skala);
      pnie.setMatrixAt(i, m);
      poz.y = (3 + 2.6) * s;
      m.compose(poz, obrot, skala);
      korony.setMatrixAt(i, m);
    }
    this.scena.add(pnie, korony);
  }
}

// Tekstura "plamy cienia" pod skaterem (tańsza niż prawdziwe cienie)
let teksturaCienia = null;
export function pobierzTeksturaCienia() {
  if (teksturaCienia) return teksturaCienia;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  grad.addColorStop(0, 'rgba(0,0,0,0.55)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  teksturaCienia = new THREE.CanvasTexture(c);
  return teksturaCienia;
}

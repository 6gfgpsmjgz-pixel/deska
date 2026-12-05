// ============================================================
//  MIASTO dookoła parku: ulice, ronda, kamienice, auta, drzewa
// ============================================================
//  Park (±150 m) otacza niski murek z czterema bramami. Za murkiem
//  chodnik, obwodnica z rondami w czterech narożnikach (na każdym
//  wyspa z pomnikiem deskorolki), auta przy krawężnikach i kamienice
//  na granicy świata (±200 m). Wszystko, w co można uderzyć, ma też
//  niewidzialny element fizyki (auta, drzewa, latarnie).

import * as THREE from 'three';
import { Element, ElementOkragly, skrzynia, bank, schody, funbox, quarterPipe } from './teren.js';
import { Porecz } from './poreczy.js';
import { losowe, teksturaAsfaltu, teksturaOkien, teksturaWitryn, teksturaNapisu, uvGraffiti } from './tekstury.js';

export const PARK = 150;      // od środka do murku parku
export const GRANICA = PARK + 50;   // od środka do granicy świata
const ULICA = PARK + 25;      // oś obwodnicy
const PAS = 7;                // pół szerokości jezdni
const BRAMA = 8;              // pół szerokości bramy w murku
const PI = Math.PI;

const KOLORY_AUT = ['#d94b4b', '#3d7dd8', '#f2c14e', '#f4f4f4', '#2e2e2e', '#5aa469', '#e07b39', '#8e6cc7', '#9aa3ad', '#1f6f8b'];
const KOLORY_DOMOW = ['#e8d8c3', '#c9d6df', '#f0c9a4', '#d9c5e0', '#bfd8c2', '#e6e1d8', '#f2e2a0', '#d4a78c', '#b9c4d0', '#e9b8a8'];

// Miejsca na zewnętrznym chodniku zajęte przez spoty (zakresy wzdłuż strony)
const ZAJETE = [[[-64, -40]], [[-78, 92]], [[-47, 47]], [[42, 78], [-60, -40]]];

// Strona miasta k = 0..3 (północ, wschód, południe, zachód).
// t: odległość wzdłuż strony, d: odległość od środka świata.
function strona(k) {
  const th = (k * PI) / 2;
  const nx = Math.round(Math.sin(th));
  const nz = Math.round(Math.cos(th));
  return { th, p: (t, d) => [d * nx + t * nz, d * nz - t * nx] };
}

// Płaskie kształty na ziemi (jezdnia, pasy). UV w metrach.
class Plaskie {
  constructor() {
    this.poz = [];
  }

  trojkat(a, b, c) {
    // Kolejność tak, żeby trójkąt patrzył w górę
    if ((b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) < 0) [b, c] = [c, b];
    this.poz.push(a[0], 0, a[1], b[0], 0, b[1], c[0], 0, c[1]);
  }

  prostokat(a, b) {
    const x0 = Math.min(a[0], b[0]);
    const x1 = Math.max(a[0], b[0]);
    const z0 = Math.min(a[1], b[1]);
    const z1 = Math.max(a[1], b[1]);
    this.trojkat([x0, z0], [x1, z0], [x1, z1]);
    this.trojkat([x0, z0], [x1, z1], [x0, z1]);
  }

  // Obrócony prostokąt: środek, kierunek długości, długość, szerokość
  pas(x, z, kat, dl, szer) {
    const s = Math.sin(kat);
    const c = Math.cos(kat);
    const ax = (s * dl) / 2;
    const az = (c * dl) / 2;
    const bx = (c * szer) / 2;
    const bz = (-s * szer) / 2;
    const A = [x - ax - bx, z - az - bz];
    const C = [x + ax + bx, z + az + bz];
    this.trojkat(A, [x + ax - bx, z + az - bz], C);
    this.trojkat(A, C, [x - ax + bx, z - az + bz]);
  }

  kolo(x, z, r, n = 40) {
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * 2 * PI;
      const a1 = ((i + 1) / n) * 2 * PI;
      this.trojkat([x, z], [x + r * Math.sin(a0), z + r * Math.cos(a0)], [x + r * Math.sin(a1), z + r * Math.cos(a1)]);
    }
  }

  siatka(y, material, kolejnosc) {
    const poz = new Float32Array(this.poz);
    const uv = new Float32Array((poz.length / 3) * 2);
    const nor = new Float32Array(poz.length);
    for (let i = 0, j = 0; i < poz.length; i += 3, j += 2) {
      poz[i + 1] = y;
      uv[j] = poz[i];
      uv[j + 1] = poz[i + 2];
      nor[i + 1] = 1;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(poz, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const m = new THREE.Mesh(geo, material);
    m.renderOrder = kolejnosc;
    return m;
  }
}

// Pionowe prostokąty na ścianach (okna, witryny, graffiti, napisy)
export class Sciany {
  constructor() {
    this.poz = [];
    this.uv = [];
    this.nor = [];
  }

  // Środek (x, y, z), ściana patrzy w kierunku kat; uv: [u0, v0, u1, v1]
  quad(x, y, z, kat, szer, wys, [u0, v0, u1, v1]) {
    const nx = Math.sin(kat);
    const nz = Math.cos(kat);
    const px = (Math.cos(kat) * szer) / 2;   // w prawo, patrząc na ścianę
    const pz = (-Math.sin(kat) * szer) / 2;
    const y0 = y - wys / 2;
    const y1 = y + wys / 2;
    const A = [x - px, y0, z - pz, u0, v0];
    const B = [x + px, y0, z + pz, u1, v0];
    const C = [x + px, y1, z + pz, u1, v1];
    const D = [x - px, y1, z - pz, u0, v1];
    for (const w of [A, B, C, A, C, D]) {
      this.poz.push(w[0], w[1], w[2]);
      this.uv.push(w[3], w[4]);
      this.nor.push(nx, 0, nz);
    }
  }

  siatka(material) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.poz, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    return new THREE.Mesh(geo, material);
  }
}

// Dodaje bryłę (w układzie lokalnym obiektu) obróconą o kat i przesuniętą do (x, z)
function dodaj(czesci, geo, x, z, kat, kolor, rodzaj = 'gladki', y = 0) {
  geo.rotateY(kat);
  geo.translate(x, y, z);
  czesci.push({ geo, rodzaj, kolor });
}

function pudlo(sx, sy, sz, px, py, pz) {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  g.translate(px, py, pz);
  return g;
}

function kolko(r, szer, px, py, pz) {
  const g = new THREE.CylinderGeometry(r, r, szer, 10);
  g.rotateZ(PI / 2);
  g.translate(px, py, pz);
  return g;
}

// Ławka do przeskakiwania: betonowe nóżki i drewniane siedzisko (fizyka: skrzynia 4 × 0,8 × 0,5 m)
export function lawka(czesci, elementy, x, z, kat = 0) {
  elementy.push(skrzynia({ x, z, kat, szer: 4, dlugosc: 0.8, wysokosc: 0.5, niewidoczny: true }));
  for (const sx of [-1.4, 1.4]) dodaj(czesci, pudlo(0.3, 0.42, 0.7, sx, 0.21, 0), x, z, kat, '#a9a59d', 'beton');
  dodaj(czesci, pudlo(4, 0.08, 0.8, 0, 0.46, 0), x, z, kat, '#b07a45', 'drewno');
}

// Wygląd megarampy: drewniany pokład na profilu elementu, pod nim stalowe słupy,
// belki i zastrzały, a na dole pełna drewniana podstawa do 1 m. Fizyka to sam element.
function rusztowanie(czesci, e) {
  const { profil, szer } = e;
  const GRUBOSC = 0.35;
  const DOL = 1;
  const STAL = '#6b7480';
  const naSwiat = (g) => g.rotateY(e.kat).translate(e.x, 0, e.z);
  const wyciagnij = (pkt, kolor) => {
    const k = new THREE.Shape();
    k.moveTo(pkt[0][0], pkt[0][1]);
    for (let i = 1; i < pkt.length; i++) {
      const [a, b] = pkt[i - 1];
      if (Math.abs(pkt[i][0] - a) + Math.abs(pkt[i][1] - b) > 1e-6) k.lineTo(pkt[i][0], pkt[i][1]);
    }
    const g = new THREE.ExtrudeGeometry(k, { depth: szer, bevelEnabled: false, curveSegments: 1 });
    g.rotateY(-PI / 2).translate(szer / 2, 0, 0);
    czesci.push({ geo: naSwiat(g), rodzaj: 'drewno', kolor });
  };
  const koniec = profil[profil.length - 1][0];
  // Pokład i podstawa
  wyciagnij([...profil, ...profil.slice().reverse().map(([d, h]) => [d, Math.max(0, h - GRUBOSC)])], '#b98a5a');
  wyciagnij([[0, 0], ...profil.map(([d, h]) => [d, Math.min(h, DOL)]), [koniec, 0]], '#8a6440');
  // Rusztowanie
  const belka = (sx, sy, sz, px, py, pz, pochyl = 0) => {
    const g = new THREE.BoxGeometry(sx, sy, sz);
    if (pochyl) g.rotateX(pochyl);
    czesci.push({ geo: naSwiat(g.translate(px, py, pz)), rodzaj: 'gladki', kolor: STAL });
  };
  const wys = (d) => e.wysokosc(e.x + d * e.sin, e.z + d * e.cos) - GRUBOSC;
  const BOKI = [-szer / 2 + 0.15, szer / 2 - 0.15];
  const n = Math.round(koniec / 3);
  let poprz = null;
  for (let i = 0; i <= n; i++) {
    const d = 0.3 + ((koniec - 0.6) * i) / n;
    const H = wys(d);
    if (H < DOL + 0.4) { poprz = null; continue; }
    for (const X of [...BOKI, 0]) belka(0.22, H - DOL, 0.22, X, (H + DOL) / 2, d);
    for (let y = DOL + 3; y < H - 0.4; y += 3.5) belka(szer - 0.3, 0.16, 0.16, 0, y, d);
    if (poprz) {
      const L = d - poprz[0];
      const Hm = Math.min(H, poprz[1]);
      for (const X of BOKI) {
        for (let y = DOL + 3; y < Hm - 0.4; y += 3.5) belka(0.14, 0.16, L, X, y, d - L / 2);
        for (let y = DOL; y + 2.5 < Hm; y += 3.5) belka(0.1, 0.1, Math.hypot(L, 3), X, y + 1.5, d - L / 2, -Math.atan2(3, L));
      }
    }
    poprz = [d, H];
  }
  // Barierki ochronne po bokach podestu na górze
  const gora = Math.max(...profil.map(([, h]) => h));
  const podest = profil.filter(([, h]) => h > gora - 0.01).map(([d]) => d);
  if (gora > 6 && podest.length > 1) {
    const [a, b] = [podest[0], podest[podest.length - 1]];
    for (const X of BOKI) {
      belka(0.08, 0.08, b - a, X, gora + 1, (a + b) / 2);
      for (let d = a; d <= b + 0.01; d += (b - a) / 3) belka(0.07, 1, 0.07, X, gora + 0.5, d);
    }
  }
}

function kosz(czesci, elementy, x, z) {
  const g = new THREE.CylinderGeometry(0.32, 0.27, 0.95, 10);
  g.translate(0, 0.475, 0);
  dodaj(czesci, g, x, z, 0, '#2f6b3f');
  elementy.push(skrzynia({ x, z, szer: 0.7, dlugosc: 0.7, wysokosc: 0.95, niewidoczny: true }));
}

// Zaparkowane auto. Na maskę i dach da się wskoczyć (fizyka: maska, kabina, bagażnik).
function auto(czesci, elementy, x, z, kat, kolor) {
  const d = (geo, k) => dodaj(czesci, geo, x, z, kat, k);
  d(pudlo(1.8, 0.62, 4.2, 0, 0.66, 0), kolor);
  d(pudlo(1.62, 0.52, 2.2, 0, 1.23, -0.25), '#2d3d50');
  d(pudlo(1.66, 0.07, 2.0, 0, 1.52, -0.3), kolor);
  for (const sx of [-0.8, 0.8]) {
    for (const sz of [-1.35, 1.35]) d(kolko(0.34, 0.26, sx, 0.34, sz), '#1e1e22');
    d(pudlo(0.42, 0.14, 0.06, sx * 0.85, 0.78, 2.11), '#fff6c8');
    d(pudlo(0.42, 0.14, 0.06, sx * 0.85, 0.8, -2.11), '#e03030');
  }
  elementy.push(new Element({
    x: x - Math.sin(kat) * 2.1, z: z - Math.cos(kat) * 2.1, kat, szer: 1.8, typ: 'auto', niewidoczny: true,
    profil: [[0, 0.97], [0.75, 0.97], [0.75, 1.55], [2.95, 1.55], [2.95, 0.97], [4.2, 0.97]],
  }));
}

// Wyspa ronda: krawężnik, trawiasty kopiec (da się po nim jeździć) i pomnik deskorolki
function rondo(czesci, elementy, x, z, obrot) {
  // Krawężnik ze ściętą krawędzią (niski uskok bez skosu hamowałby deskę)
  elementy.push(new ElementOkragly({ x, z, profil: [[9.2, 0.2], [9.7, 0.2], [10.3, 0]], kolor: '#d4d0c8' }));
  elementy.push(new ElementOkragly({
    x, z, kolor: '#6fae4a', rodzaj: 'gladki', segmenty: 40,
    profil: [[0, 1.6], [3, 1.48], [6, 1.0], [8.2, 0.5], [9.2, 0.22]],
  }));
  dodaj(czesci, pudlo(1.7, 2.9, 1.7, 0, 2.75, 0), x, z, obrot, '#bdb6aa', 'beton');
  dodaj(czesci, pudlo(2.1, 0.14, 2.1, 0, 4.27, 0), x, z, obrot, '#a19a8e', 'beton');
  elementy.push(skrzynia({ x, z, szer: 1.9, dlugosc: 1.9, wysokosc: 4.35, niewidoczny: true }));
  // Ogromna deska, lekko przechylona
  const deska = [[pudlo(1.3, 0.14, 4.4, 0, 0, 0), '#e4572e'], [pudlo(1.3, 0.02, 3.6, 0, 0.08, 0), '#ffd23f']];
  for (const sz of [-1.45, 1.45]) {
    deska.push([pudlo(1.1, 0.14, 0.26, 0, -0.16, sz), '#b8c0c8']);
    for (const sx of [-0.55, 0.55]) deska.push([kolko(0.22, 0.2, sx, -0.34, sz), '#f4f1e8']);
  }
  for (const [geo, kolor] of deska) {
    geo.rotateX(-0.45);
    dodaj(czesci, geo, x, z, obrot, kolor, 'gladki', 5.6);
  }
}

// Kamienice wzdłuż granicy świata: kolorowe bryły, okna, witryny, graffiti na ślepych ścianach
function kamienice(czesci, okna, witryny, murale, los) {
  let nrMuralu = 0;
  for (let k = 0; k < 4; k++) {
    const { th, p } = strona(k);
    const maks = k % 2 === 0 ? GRANICA + 37 : GRANICA + 1;
    let t = -maks;
    while (t < maks - 6) {
      let w = Math.min(maks - t, 12 + los() * 14);
      // Na południu, na wprost bramy parku, stoi kamienica z przejściem do toru wyścigowego
      if (k === 2 && t + w > -14 && t < 14) {
        if (t < -19) w = -14 - t;
        else { t = 14; continue; }
      }
      const gl = 14 + los() * 10;
      const pietra = 2 + Math.floor(los() * 8);
      const h = 4 + pietra * 3.2;
      const d0 = GRANICA + 1.2 + los() * 2;
      const geo = pudlo(w, h, gl, t + w / 2, h / 2, d0 + gl / 2);
      geo.rotateY(th);
      czesci.push({ geo, rodzaj: 'gladki', kolor: KOLORY_DOMOW[Math.floor(los() * KOLORY_DOMOW.length)], dach: '#8d8f94' });
      // Na dachu: klimatyzatory albo zbiornik na wodę
      for (let i = 0; i < 2; i++) {
        const g = los() < 0.3
          ? new THREE.CylinderGeometry(1.2, 1.2, 2.2, 8).translate(0, 1.1, 0)
          : pudlo(1.4 + los(), 1, 1.2, 0, 0.5, 0);
        g.translate(t + 3 + los() * (w - 6), h, d0 + 3 + los() * (gl - 6));
        g.rotateY(th);
        czesci.push({ geo: g, rodzaj: 'gladki', kolor: '#9aa0a6' });
      }
      // Fasada od strony parku (patrzy do środka)
      const [fx, fz] = p(t + w / 2, d0 - 0.06);
      const fasada = th + PI;
      if (w >= 15 && los() < 0.3) {
        const mw = Math.min(w - 2, 2 * (h - 5));
        murale.quad(fx, 4.3 + mw / 4, fz, fasada, mw, mw / 2, uvGraffiti(nrMuralu++));
      } else {
        okna.quad(fx, 4 + (pietra * 3.2) / 2, fz, fasada, w - 1.6, pietra * 3.2, [0, 0, w - 1.6, pietra * 3.2]);
      }
      witryny.quad(fx, 1.8, fz, fasada, w - 1.6, 3.3, [0, 0, w - 1.6, 3.3]);
      t += w + los() * 1.5;
    }
  }
}

// Kamienica z przejściem (tunelem) na tor wyścigowy: na południu, na wprost bramy parku
export const PRZEJSCIE = 4.6;   // m: pół szerokości przejścia
export const PRZEJSCIE_KONIEC = GRANICA + 29.4;   // m od środka: tu przejście wychodzi na teren toru
function przejscie(czesci, okna, witryny) {
  const { th, p } = strona(2);
  const d0 = GRANICA + 1.2;
  const gl = 26.8;
  const pietra = 4;
  const h = 4 + pietra * 3.2;
  for (const [t0, t1, y0] of [[-14, -PRZEJSCIE, 0], [PRZEJSCIE, 14, 0], [-PRZEJSCIE, PRZEJSCIE, 7.2]]) {
    const geo = pudlo(t1 - t0, h - y0, gl, (t0 + t1) / 2, (h + y0) / 2, d0 + gl / 2);
    geo.rotateY(th);
    czesci.push({ geo, rodzaj: 'gladki', kolor: '#cdb497', dach: '#8d8f94' });
  }
  // Posadzka przejścia i ciemniejsze obramowanie wjazdu
  const pod = pudlo(2 * PRZEJSCIE, 0.03, PRZEJSCIE_KONIEC - GRANICA + 0.6, 0, 0.015, (GRANICA + PRZEJSCIE_KONIEC) / 2);
  pod.rotateY(th);
  czesci.push({ geo: pod, rodzaj: 'gladki', kolor: '#8e8f8c' });
  for (const d of [d0 - 0.15, d0 + gl + 0.15]) {
    for (const [sx, sy, px, py] of [[0.5, 7.6, -PRZEJSCIE - 0.25, 3.8], [0.5, 7.6, PRZEJSCIE + 0.25, 3.8], [2 * PRZEJSCIE + 1, 0.6, 0, 7.5]]) {
      const g = pudlo(sx, sy, 0.3, px, py, d);
      g.rotateY(th);
      czesci.push({ geo: g, rodzaj: 'gladki', kolor: '#5b4a3c' });
    }
  }
  // Fasada od strony parku: okna i witryny po bokach, okna nad przejściem
  const fasada = th + PI;
  for (const [t0, t1] of [[-14, -PRZEJSCIE], [PRZEJSCIE, 14]]) {
    const w = t1 - t0;
    const [fx, fz] = p((t0 + t1) / 2, d0 - 0.06);
    okna.quad(fx, 4 + (pietra * 3.2) / 2, fz, fasada, w - 1.6, pietra * 3.2, [0, 0, w - 1.6, pietra * 3.2]);
    witryny.quad(fx, 1.8, fz, fasada, w - 1.6, 3.3, [0, 0, w - 1.6, 3.3]);
  }
  const [fx, fz] = p(0, d0 - 0.06);
  okna.quad(fx, 13.6, fz, fasada, 2 * PRZEJSCIE - 1.2, 6.4, [0, 0, 2 * PRZEJSCIE - 1.2, 6.4]);
}

export function zbudujMiasto(anizotropia, murale) {
  const los = losowe(2024);
  const elementy = [];
  const czesci = [];
  const drzewa = [];      // [x, z, skala]
  const lampy = [];       // [x, z, x głowy, z głowy]
  const poreczy = [];     // barierki do grindowania
  const tablice = [];     // [x, z, kąt, napis, szerokość tekstury]
  const jezdnia = new Plaskie();
  const pasy = new Plaskie();
  const okna = new Sciany();
  const witryny = new Sciany();
  const napisy = new Sciany();

  // Ronda w narożnikach
  [[1, 1], [1, -1], [-1, -1], [-1, 1]].forEach(([sx, sz], i) => {
    const x = ULICA * sx;
    const z = ULICA * sz;
    rondo(czesci, elementy, x, z, i * 1.3 + 0.4);
    jezdnia.kolo(x, z, 19.5);
    for (let n = 0; n < 18; n++) {
      const a = (n / 18) * 2 * PI;
      pasy.pas(x + 14.5 * Math.sin(a), z + 14.5 * Math.cos(a), a + PI / 2, 2.2, 0.3);
    }
  });

  for (let k = 0; k < 4; k++) {
    const { th, p } = strona(k);
    const wzdluz = th + PI / 2;
    const prost = (t0, t1, d0, d1) => jezdnia.prostokat(p(t0, d0), p(t1, d1));
    const linia = (t0, t1, d) => pasy.prostokat(p(t0, d - 0.12), p(t1, d + 0.12));
    const wolne = (t) => !ZAJETE[k].some(([a, b]) => t > a && t < b);

    // Murek parku z bramą na środku
    for (const s of [-1, 1]) {
      const [x, z] = p((s * (BRAMA + PARK + 1)) / 2, PARK + 0.5);
      elementy.push(skrzynia({ x, z, kat: wzdluz, szer: 1, dlugosc: PARK + 1 - BRAMA, wysokosc: 0.6, kolor: '#d7d2c8' }));
      const [sx, sz] = p(s * (BRAMA + 0.4), PARK + 0.5);
      elementy.push(skrzynia({ x: sx, z: sz, szer: 0.8, dlugosc: 0.8, wysokosc: 5.6, kolor: '#c9c3b8' }));
    }
    // Tablica z nazwą parku nad bramą
    czesci.push({ geo: pudlo(2 * BRAMA + 1.6, 1.3, 0.3, 0, 4.9, PARK + 0.5).rotateY(th), rodzaj: 'gladki', kolor: '#2b2f36' });
    for (const [d, kat] of [[PARK + 0.33, th + PI], [PARK + 0.67, th]]) {
      const [x, z] = p(0, d);
      napisy.quad(x, 4.9, z, kat, 2 * BRAMA, 1.1, [0, 0, 1, 1]);
    }

    // Jezdnia: obwodnica, wjazd od bramy, pasy
    prost(-ULICA, ULICA, ULICA - PAS, ULICA + PAS);
    prost(-5, 5, PARK, ULICA - PAS);
    for (let t = 24 - ULICA; t <= ULICA - 24; t += 6) {
      if (Math.abs(t) < 9) continue;
      const [x, z] = p(t, ULICA);
      pasy.pas(x, z, wzdluz, 3, 0.25);
    }
    linia(20 - ULICA, -8, ULICA - PAS + 0.5);
    linia(8, ULICA - 20, ULICA - PAS + 0.5);
    linia(20 - ULICA, ULICA - 20, ULICA + PAS - 0.5);
    for (let t = -4; t <= 4; t++) pasy.prostokat(p(t - 0.25, PARK + 3.5), p(t + 0.25, PARK + 7.5));   // zebra

    // Auta przy obu krawężnikach
    for (const s of [-1, 1]) {
      for (let t = 26 - ULICA; t < ULICA - 26; t += 7 + los() * 9) {
        if (Math.abs(t) < 14 || los() < 0.45) continue;
        const [x, z] = p(t, ULICA + s * (PAS - 1.3));
        auto(czesci, elementy, x, z, wzdluz + (s < 0 ? PI : 0), KOLORY_AUT[Math.floor(los() * KOLORY_AUT.length)]);
      }
    }

    // Drzewa na chodnikach (pień ma fizykę)
    for (const d of [PARK + 9, ULICA + 16]) {
      for (let t = 33 - ULICA; t <= ULICA - 33; t += 18) {
        if (Math.abs(t) < 14 || (d > ULICA && !wolne(t))) continue;
        const [x, z] = p(t + (los() - 0.5) * 2, d);
        drzewa.push([x, z, 0.85 + los() * 0.45]);
        elementy.push(skrzynia({ x, z, szer: 0.6, dlugosc: 0.6, wysokosc: 3, niewidoczny: true }));
      }
    }

    // Latarnie nad jezdnią
    for (let t = 15 - 30 * Math.ceil((ULICA - 45) / 30); t <= ULICA - 45; t += 30) {
      const [x, z] = p(t, ULICA - 8.4);
      const [hx, hz] = p(t, ULICA - 7.8);
      lampy.push([x, z, hx, hz]);
      elementy.push(skrzynia({ x, z, szer: 0.5, dlugosc: 0.5, wysokosc: 9, niewidoczny: true }));
    }

    // Ławki i kosze na zewnętrznym chodniku
    for (const t of [-100, -20, 100]) {
      if (!wolne(t)) continue;
      const [x, z] = p(t, ULICA + 21);
      lawka(czesci, elementy, x, z, th);
      const [kx, kz] = p(t + 3.2, ULICA + 21.2);
      kosz(czesci, elementy, kx, kz);
    }
  }

  // ----- Spoty w mieście -----
  const P = (k, t, d) => strona(k).p(t, d);
  const W = (k) => strona(k).th + PI / 2;
  // Północ: placyk ze schodami
  {
    const [x, z] = P(0, -60, ULICA + 16);
    elementy.push(schody({ x, z, kat: W(0), szer: 10, najazd: 7, wysokosc: 1.6, podest: 6, stopnie: 4, glebokoscStopnia: 0.7 }));
  }
  // Zachód: bank pod ścianę kamienicy
  for (const k of [3]) {
    const [x, z] = P(k, 60, ULICA + 18);
    elementy.push(bank({ x, z, kat: strona(k).th, szer: 30, dlugosc: 4.5, wysokosc: 2.2, podest: 1.5 }));
  }
  // Południe: dwa murki (ledge) do przeskakiwania (środek wolny: tam jest przejście do toru)
  for (const t of [-40, 40]) {
    const [x, z] = P(2, t, ULICA + 16);
    elementy.push(skrzynia({ x, z, kat: W(2), szer: 1.2, dlugosc: 10, wysokosc: 0.45, kolor: '#9c9a94' }));
  }
  // Zachód: mały funbox na chodniku
  {
    const [x, z] = P(3, -55, ULICA + 16);
    elementy.push(funbox({ x, z, kat: W(3), szer: 6, najazd: 2.5, blat: 4, wysokosc: 0.8, kolor: '#c9b48a' }));
  }
  // Wschód: MEGA RAMPA wzdłuż chodnika. Długi podjazd na wieżę 14 m, zjazd, wybicie
  // nad 10-metrową przerwą, długie lądowanie i wysoki quarter pipe na końcu.
  {
    const D = ULICA + 15;
    const mega = (t, profil, typ, nogi) => {
      const [x, z] = P(1, t, D);
      const e = new Element({ x, z, kat: W(1), szer: 10, profil, kolor: '#b98a5a', typ, niewidoczny: nogi });
      elementy.push(e);
      if (nogi) rusztowanie(czesci, e);
    };
    mega(-70, [[0, 0], [56, 14], [62, 14], [64, 13.5], [67, 11.8], [72, 8.2], [77, 4.6], [81, 2], [84, 0.6], [86.5, 0]], 'mega', true);
    mega(22, [[0, 0], [2, 0.4], [4, 1.4], [5.5, 2.6]], 'kicker', false);
    mega(37.5, [[0, 4], [1.5, 4], [29.5, 0]], 'ladowanie', true);
    const [qx, qz] = P(1, 79, D);
    elementy.push(quarterPipe({ x: qx, z: qz, kat: W(1), szer: 10, promien: 7, maksKat: 80, podest: 3, kolor: '#b98a5a' }));
    tablice.push([...P(1, -74, ULICA + PAS + 1.4), strona(1).th + PI, 'MEGA RAMPA', 560]);
  }

  // Barierki do grindowania: przy schodach, na chodniku i przy krawężnikach
  const barierka = (k, pkt, kolor) => poreczy.push(new Porecz(pkt.map(([t, y, d]) => [...P(k, t, d), y]).map(([x, z, y]) => [x, y, z]), { kolor }));
  barierka(0, [[-53, 2.5, ULICA + 21.4], [-47, 2.5, ULICA + 21.4], [-44.2, 0.9, ULICA + 21.4]], '#b9c0c8');
  barierka(2, [[-18, 0.6, ULICA + 12], [-32, 0.6, ULICA + 12]], '#f2b705');
  for (let k = 0; k < 4; k++) barierka(k, [[30, 0.75, ULICA - 7.4], [70, 0.75, ULICA - 7.4]], '#d64545');

  kamienice(czesci, okna, witryny, murale, los);
  przejscie(czesci, okna, witryny);

  const offset = (f, u) => ({ polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: u });
  const siatki = [
    jezdnia.siatka(0.02, new THREE.MeshLambertMaterial({ map: teksturaAsfaltu(anizotropia), depthWrite: false, ...offset(-2, -4) }), 1),
    pasy.siatka(0.035, new THREE.MeshLambertMaterial({ color: '#f2f2ee', depthWrite: false, ...offset(-3, -6) }), 2),
    okna.siatka(new THREE.MeshLambertMaterial({ map: teksturaOkien(anizotropia), alphaTest: 0.5, ...offset(-1, -2) })),
    witryny.siatka(new THREE.MeshLambertMaterial({ map: teksturaWitryn(anizotropia), alphaTest: 0.5, ...offset(-1, -2) })),
    napisy.siatka(new THREE.MeshBasicMaterial({ map: teksturaNapisu('SKATEPARK  BETONOWY OGRÓD') })),
  ];
  return { elementy, czesci, drzewa, lampy, siatki, poreczy, tablice };
}

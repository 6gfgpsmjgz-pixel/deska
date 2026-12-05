// ============================================================
//  TRASA WYŚCIGOWA: ogromny drewniany tor za kamienicami (południe)
// ============================================================
//  Pokład z desek na stalowych rusztowaniach (jak megarampa): zjazd ze startowej
//  wieży, bandy w zakrętach, garby, podjazdy, zjazdy i skocznie z przerwami.
//  Kto nie doleci, spada pod tor (wyścig odstawia go na ostatni punkt kontrolny).
//  Boczne ścianki trzymają skatera na torze: ślizga się wzdłuż nich.
//  Wysokość pokładu liczy się z osi toru: s = droga od startu, u = odległość w bok (+ w lewo).

import * as THREE from 'three';
import { teksturaDrewna, teksturaNapisu } from './tekstury.js';
import { Sciany } from './miasto.js';

const W2 = 4;              // m: pół szerokości pokładu
const SCIANKA = 1.1;       // m: boczne ścianki nad pokładem
const GRUB = 0.25;         // m: grubość ścianki
const SPOD = 0.6;          // m: grubość pokładu z belkami
const KROK = 0.5;          // m między próbkami osi
const BANDA = 2;           // m: o tyle wyżej zewnętrzna krawędź w ciasnym zakręcie
const PROMIEN_BANDY = 35;
const TRZYMAJ = W2 - 0.4;  // m: dalej od osi środek skatera nie wyjedzie (ścianka)

// Przebieg jak żółw: [prosta w m] albo [skręt w stopniach (+ w lewo), promień]
const START = [60, -262, Math.PI];   // x, z, kierunek: wieża startowa, jazda na południe
const PRZEBIEG = [[60], [90, 40], [260], [-180, 35], [480], [180, 35], [400], [-180, 40], [220]];

// Profil wysokości: [s, h, kształt odcinka, który kończy się w s]
// p: prosto · c: łagodnie · k: kicker (coraz stromiej) · l: lądowanie (coraz łagodniej) · g: przerwa
const PROFIL = [
  [0, 18], [12, 18, 'p'], [42, 8, 'c'], [60, 8, 'p'], [122.8, 7, 'c'],             // wieża i zjazd, zakręt
  [130, 7, 'p'], [138, 8.6, 'k'], [146, 5.6, 'g'], [175, 3.5, 'l'],                // skocznia (8 m)
  [185, 3.5, 'p'], [255, 3.5, 'p'], [305, 9, 'c'], [318, 9, 'p'],                  // garby, podjazd
  [323, 6.5, 'g'], [347, 4.5, 'l'], [360, 4.5, 'p'], [492.8, 3.5, 'c'],            // uskok (5 m), nawrót
  [505, 3.5, 'p'], [513, 5, 'k'], [519, 2.8, 'g'], [540, 1.5, 'l'],                // skocznia (6 m)
  [550, 1.5, 'p'], [620, 12, 'c'], [630, 12, 'p'], [665, 4, 'c'], [672, 4, 'p'],   // wielki podjazd i zjazd
  [680, 5.8, 'k'], [691, 3.3, 'g'], [722, 1.5, 'l'], [735, 1.5, 'p'],              // skocznia (11 m)
  [830, 1.5, 'p'], [880, 7, 'c'], [890, 7, 'p'],                                   // wielkie fale, podjazd
  [898, 8.4, 'k'], [905, 5.4, 'g'], [930, 3.5, 'l'], [945, 3.5, 'p'], [1082.7, 3, 'c'],   // skocznia (7 m), nawrót
  [1090, 3, 'p'], [1150, 10, 'c'], [1158, 10, 'p'], [1163, 7.5, 'g'], [1187, 5.5, 'l'],  // podjazd, uskok (5 m)
  [1195, 5.5, 'p'], [1265, 5.5, 'p'], [1273, 7, 'k'], [1280, 4.6, 'g'], [1305, 2.5, 'l'], // garby, skocznia (7 m)
  [1315, 2.5, 'p'], [1370, 9, 'c'], [1378, 9, 'p'], [1405, 3, 'c'], [1412, 3, 'p'],
  [1420, 4.7, 'k'], [1430, 2.2, 'g'], [1458, 1.2, 'l'], [1470, 1.2, 'p'], [1608.4, 6, 'c'], // skocznia (10 m), nawrót pod górę
  [1615, 6, 'p'], [1660, 13, 'c'], [1668, 13, 'p'], [1700, 3.5, 'c'], [1706, 3.5, 'p'],   // finałowy zjazd
  [1714, 5.3, 'k'], [1726, 2.5, 'g'], [1758, 0.6, 'l'], [1812, 0.6, 'p'], [1828.4, 0, 'c'], // skocznia (12 m), meta
];
const GARBY = [[185, 255, 0.8, 10], [740, 820, 1.4, 16], [1195, 1255, 0.9, 10]];   // [od, do, wysokość, okres]
const PRZERWY = [];
for (let j = 1; j < PROFIL.length; j++) if (PROFIL[j][2] === 'g') PRZERWY.push([PROFIL[j - 1][0], PROFIL[j][0]]);

export const LINIA_STARTU = 6;
export const META = 1785;
// Bezpieczne miejsca na pokładzie: tu wraca ten, kto spadnie z toru
export const PUNKTY_KONTROLNE = [3.5, 60, 125, 180, 260, 352, 420, 500, 545, 625, 728, 830, 938, 1000, 1090,
  1190, 1258, 1310, 1374, 1464, 1540, 1612, 1663, 1764];

function profil(s) {
  for (let j = 1; j < PROFIL.length; j++) {
    const [s1, h1, ks] = PROFIL[j];
    if (s > s1 && j < PROFIL.length - 1) continue;
    const [s0, h0] = PROFIL[j - 1];
    const t = Math.max(0, Math.min(1, (s - s0) / (s1 - s0)));
    const d = h1 - h0;
    let h;
    if (ks === 'c') h = h0 + (d * (1 - Math.cos(Math.PI * t))) / 2;
    else if (ks === 'k') h = h0 + d * t * t;
    else if (ks === 'l') h = h0 + d * (1 - (1 - t) * (1 - t));
    else h = h0 + d * t;
    for (const [a, b, wys, okres] of GARBY) {
      if (s > a && s < b) h += wys * 0.5 * (1 - Math.cos((2 * Math.PI * (s - a)) / okres));
    }
    return h;
  }
  return 0;
}

export class ElementTrasa {
  constructor() {
    this.typ = 'trasa';
    // Oś toru: próbki co 0,5 m
    const odcinki = PRZEBIEG.map(([a, r]) => (r ? { L: (Math.abs(a) * Math.PI * r) / 180, k: Math.sign(a) / r } : { L: a, k: 0 }));
    const dl = odcinki.reduce((s, o) => s + o.L, 0);
    const n = (this.n = Math.floor(dl / KROK) + 1);
    this.dlugosc = (n - 1) * KROK;
    const X = (this.X = new Float32Array(n));
    const Z = (this.Z = new Float32Array(n));
    const TX = (this.TX = new Float32Array(n));
    const TZ = (this.TZ = new Float32Array(n));
    const H = (this.H = new Float32Array(n));
    const B = (this.B = new Float32Array(n));
    const surowa = new Float32Array(n);
    let [x, z, kat] = START;
    let j = 0;
    let w = 0;
    for (let i = 0; i < n; i++) {
      X[i] = x;
      Z[i] = z;
      TX[i] = Math.sin(kat);
      TZ[i] = Math.cos(kat);
      H[i] = profil(i * KROK);
      surowa[i] = Math.max(-1, Math.min(1, odcinki[Math.min(j, odcinki.length - 1)].k * PROMIEN_BANDY));
      let zostalo = KROK;
      while (zostalo > 1e-9 && j < odcinki.length) {
        const o = odcinki[j];
        const d = Math.min(zostalo, o.L - w);
        const dk = o.k * d;
        const km = kat + dk / 2;
        x += Math.sin(km) * d;
        z += Math.cos(km) * d;
        kat += dk;
        w += d;
        zostalo -= d;
        if (w >= o.L - 1e-9) { j++; w = 0; }
      }
    }
    // Banda wygładzona wzdłuż toru (±10 m)
    const R = 20;
    for (let i = 0; i < n; i++) {
      let suma = 0;
      for (let k = -R; k <= R; k++) suma += surowa[Math.max(0, Math.min(n - 1, i + k))];
      B[i] = suma / (2 * R + 1);
    }
    // Kratki 9 × 9 m: w każdej indeksy próbek z niej i z sąsiednich kratek
    this.K = 9;
    this.kratki = new Map();
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < n; i++) {
      const kx = Math.floor(X[i] / this.K);
      const kz = Math.floor(Z[i] / this.K);
      for (let a = -1; a <= 1; a++) {
        for (let b = -1; b <= 1; b++) {
          const k = (kx + a) * 4096 + (kz + b);
          let l = this.kratki.get(k);
          if (!l) this.kratki.set(k, (l = []));
          l.push(i);
        }
      }
      x0 = Math.min(x0, X[i]); x1 = Math.max(x1, X[i]);
      z0 = Math.min(z0, Z[i]); z1 = Math.max(z1, Z[i]);
    }
    this.obszar = [x0 - 10, x1 + 10, z0 - 10, z1 + 10];
    this._m = [0, 0, 0, 0];
  }

  // Najbliższe miejsce na osi: [s, u, a, t] (a, t: próbka i ułamek do następnej) albo null.
  // Zwraca wciąż tę samą tablicę (bez śmieci dla GC).
  _miejsce(px, pz) {
    const o = this.obszar;
    if (px < o[0] || px > o[1] || pz < o[2] || pz > o[3]) return null;
    const lista = this.kratki.get(Math.floor(px / this.K) * 4096 + Math.floor(pz / this.K));
    if (!lista) return null;
    const { X, Z, TX, TZ, n } = this;
    let i = -1;
    let najm = Infinity;
    for (let k = 0; k < lista.length; k++) {
      const q = lista[k];
      const d = (px - X[q]) ** 2 + (pz - Z[q]) ** 2;
      if (d < najm) { najm = d; i = q; }
    }
    if (najm > (W2 + 6) ** 2) return null;
    let a = (px - X[i]) * TX[i] + (pz - Z[i]) * TZ[i] >= 0 ? i : i - 1;
    a = Math.max(0, Math.min(n - 2, a));
    const sx = X[a + 1] - X[a];
    const sz = Z[a + 1] - Z[a];
    let t = ((px - X[a]) * sx + (pz - Z[a]) * sz) / (sx * sx + sz * sz);
    if ((a === 0 && t < 0) || (a === n - 2 && t > 1)) return null;   // przed wieżą albo za końcem
    t = Math.max(0, Math.min(1, t));
    const tx = TX[a] + (TX[a + 1] - TX[a]) * t;
    const tz = TZ[a] + (TZ[a + 1] - TZ[a]) * t;
    const m = this._m;
    m[0] = (a + t) * KROK;
    m[1] = (px - X[a] - sx * t) * tz - (pz - Z[a] - sz * t) * tx;
    m[2] = a;
    m[3] = t;
    return m;
  }

  // Wysokość pokładu (bez sprawdzania przerw)
  _h(a, t, u) {
    const { H, B } = this;
    const h = H[a] + (H[a + 1] - H[a]) * t;
    const b = B[a] + (B[a + 1] - B[a]) * t;
    const uu = Math.max(-W2, Math.min(W2, u));
    return h + BANDA * (0.5 * Math.abs(b) - (b * uu) / (2 * W2));
  }

  _przerwa(s) {
    for (let k = 0; k < PRZERWY.length; k++) if (s > PRZERWY[k][0] && s < PRZERWY[k][1]) return true;
    return false;
  }

  wysokosc(px, pz) {
    const m = this._miejsce(px, pz);
    if (!m) return -Infinity;
    if (Math.abs(m[1]) > W2 + GRUB + 0.35 || this._przerwa(m[0])) return -Infinity;
    return this._h(m[2], m[3], m[1]);
  }

  // Droga s gracza na torze albo -1, gdy jest poza torem albo spadł pod pokład
  postep(p) {
    const m = this._miejsce(p.x, p.z);
    if (!m || Math.abs(m[1]) > W2 + 1) return -1;
    if (p.y < this._h(m[2], m[3], m[1]) - 2.5) return -1;
    return m[0];
  }

  // Punkt na torze: { x, z, kat } (kat: kierunek jazdy)
  punkt(s, u = 0) {
    const { X, Z, TX, TZ } = this;
    const a = Math.max(0, Math.min(this.n - 2, Math.floor(s / KROK)));
    const t = Math.max(0, Math.min(1, s / KROK - a));
    const x = X[a] + (X[a + 1] - X[a]) * t;
    const z = Z[a] + (Z[a + 1] - Z[a]) * t;
    return { x: x + TZ[a] * u, z: z - TX[a] * u, kat: Math.atan2(TX[a], TZ[a]) };
  }

  // Boczne ścianki (i tył wieży): wywoływane po każdym kroku fizyki gracza
  trzymaj(g) {
    const p = g.pozycja;
    const m = this._miejsce(p.x, p.z);
    if (!m) return;
    const s = m[0];
    const u = m[1];
    const a = m[2];
    const au = Math.abs(u);
    if (au > W2 + 1.5) return;
    if (p.y < this._h(a, m[3], u) - 1.2) return;   // pod pokładem (spadł w przerwę)
    const { TX, TZ } = this;
    if (s < 1) {
      // Tył wieży startowej: nie da się z niej zjechać do tyłu
      p.x += TX[0] * (1 - s);
      p.z += TZ[0] * (1 - s);
      if (g.naZiemi) {
        if ((Math.sin(g.kat) * TX[0] + Math.cos(g.kat) * TZ[0]) * g.predkosc < 0) g.predkosc = 0;
      } else {
        const vt = g.v.x * TX[0] + g.v.z * TZ[0];
        if (vt < 0) { g.v.x -= TX[0] * vt; g.v.z -= TZ[0] * vt; }
      }
    }
    if (au <= TRZYMAJ) return;
    const znak = u > 0 ? 1 : -1;
    const nx = TZ[a];    // w lewo od kierunku toru
    const nz = -TX[a];
    const d = au - TRZYMAJ;
    p.x -= nx * znak * d;
    p.z -= nz * znak * d;
    if (g.grind) return;
    if (g.naZiemi) {
      const fx = Math.sin(g.kat);
      const fz = Math.cos(g.kat);
      const fn = fx * nx + fz * nz;
      const naZewnatrz = fn * znak * (g.predkosc >= 0 ? 1 : -1);
      if (naZewnatrz > 0.02) {
        // Deska ustawia się wzdłuż ścianki i traci trochę prędkości
        g.kat = Math.atan2(fx - nx * fn, fz - nz * fn);
        const v = Math.abs(g.predkosc);
        if (v * naZewnatrz > 4) g._uderzenie(v * naZewnatrz);
        g.predkosc *= 1 - 0.25 * naZewnatrz;
      }
    } else {
      const vn = g.v.x * nx + g.v.z * nz;
      if (vn * znak > 0) {
        g.v.x -= nx * vn;
        g.v.z -= nz * vn;
      }
    }
  }

  czesci() {}

  // Siatki: pokład ze ściankami, rusztowania, bramy START i META
  siatki(anizotropia) {
    const { n, H, B, X, Z, TX, TZ } = this;
    const wynik = [];

    // Kawałki pokładu między przerwami (indeksy próbek)
    const kawalki = [];
    let a0 = 0;
    for (const [ga, gb] of PRZERWY) {
      kawalki.push([a0, Math.round(ga / KROK)]);
      a0 = Math.round(gb / KROK);
    }
    kawalki.push([a0, n - 1]);

    // Rzędy przekroju: gęściej tam, gdzie tor się wygina (garby, kickery, zakręty)
    const rzedy = (ia, ib) => {
      const r = [ia];
      let zm = 0;
      for (let i = ia + 1; i < ib; i++) {
        zm += Math.abs((H[i + 1] - 2 * H[i] + H[i - 1]) / KROK) +
          Math.abs(TX[i + 1] * TZ[i] - TZ[i + 1] * TX[i]) + Math.abs(B[i + 1] - B[i]);
        if (zm > 0.04 || (i - r[r.length - 1]) * KROK >= 6) {
          r.push(i);
          zm = 0;
        }
      }
      r.push(ib);
      return r;
    };

    const poz = [];
    const kol = [];
    const uv = [];
    const idx = [];
    const C = {
      poklad: new THREE.Color('#e0b27a'),
      wew: new THREE.Color('#c99560'),
      gora: new THREE.Color('#ebc48f'),
      zew: new THREE.Color('#a4744a'),
      spod: new THREE.Color('#6a4f35'),
    };
    // Punkt przekroju (u w bok, y) w rzędzie i -> świat
    const swiatowy = (i, u, y) => [X[i] + TZ[i] * u, y, Z[i] - TX[i] * u];
    // Dno konstrukcji: nisko nad ziemią pokład stoi na pełnej skrzyni do samej ziemi
    const dno = (h) => (h - SPOD > 1.2 ? h - SPOD : -0.05);
    const przekroj = (i) => {
      const hL = this._h(i, 0, W2);
      const hP = this._h(i, 0, -W2);
      const dL = dno(hL);
      const dP = dno(hP);
      const U = W2 + GRUB;
      // Zamknięta pętla przekroju (każda para to jeden pas): normalne wychodzą na zewnątrz
      return [
        [[-W2, hP], [W2, hL], C.poklad, 'u'],
        [[W2, hL], [W2, hL + SCIANKA], C.wew, 'y'],
        [[W2, hL + SCIANKA], [U, hL + SCIANKA], C.gora, 'u'],
        [[U, hL + SCIANKA], [U, dL], C.zew, 'y'],
        [[U, dL], [-U, dP], C.spod, 'u'],
        [[-U, dP], [-U, hP + SCIANKA], C.zew, 'y'],
        [[-U, hP + SCIANKA], [-W2, hP + SCIANKA], C.gora, 'u'],
        [[-W2, hP + SCIANKA], [-W2, hP], C.wew, 'y'],
      ];
    };
    const dodajPunkt = (p, c, u, v) => {
      poz.push(p[0], p[1], p[2]);
      kol.push(c.r, c.g, c.b);
      uv.push(u, v);
      return poz.length / 3 - 1;
    };
    // Czworokąt z normalną w stronę (kx, ky, kz)
    const czworokat = (p1, p2, p3, p4, c, kx, ky, kz, uvy) => {
      const ax = p2[0] - p1[0], ay = p2[1] - p1[1], az = p2[2] - p1[2];
      const bx = p3[0] - p1[0], by = p3[1] - p1[1], bz = p3[2] - p1[2];
      const zgodnie = (ay * bz - az * by) * kx + (az * bx - ax * bz) * ky + (ax * by - ay * bx) * kz >= 0;
      const q = [p1, p2, p3, p4].map((p, k) => dodajPunkt(p, c, uvy[k][0], uvy[k][1]));
      if (zgodnie) idx.push(q[0], q[1], q[2], q[0], q[2], q[3]);
      else idx.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    };

    for (const [ia, ib] of kawalki) {
      const lista = rzedy(ia, ib);
      const pasy = przekroj(ia).length;
      for (let p = 0; p < pasy; p++) {
        const start = poz.length / 3;
        for (const i of lista) {
          const [[u1, y1], [u2, y2], c, rodzajUv] = przekroj(i)[p];
          const s = i * KROK;
          dodajPunkt(swiatowy(i, u1, y1), c, s, rodzajUv === 'u' ? u1 : y1);
          dodajPunkt(swiatowy(i, u2, y2), c, s, rodzajUv === 'u' ? u2 : y2);
        }
        for (let r = 0; r < lista.length - 1; r++) {
          const a1 = start + r * 2;
          const a2 = a1 + 1;
          const b1 = a1 + 2;
          const b2 = a1 + 3;
          idx.push(a1, b1, b2, a1, b2, a2);
        }
      }
      // Zaślepki końców (krawędź skoczni, początek lądowania, tył wieży)
      for (const [i, kier] of [[ia, -1], [ib, 1]]) {
        if (H[i] < 0.05) continue;
        const hL = this._h(i, 0, W2);
        const hP = this._h(i, 0, -W2);
        const U = W2 + GRUB;
        const P = (u, y) => swiatowy(i, u, y);
        const kx = TX[i] * kier;
        const kz = TZ[i] * kier;
        const uvq = (pts) => pts.map(([u, y]) => [u, y]);
        const q = (pts) => czworokat(P(...pts[0]), P(...pts[1]), P(...pts[2]), P(...pts[3]), C.zew, kx, 0, kz, uvq(pts));
        q([[-U, dno(hP)], [U, dno(hL)], [U, hL], [-U, hP]]);
        q([[W2, hL], [U, hL], [U, hL + SCIANKA], [W2, hL + SCIANKA]]);
        q([[-U, hP], [-W2, hP], [-W2, hP + SCIANKA], [-U, hP + SCIANKA]]);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(poz, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(kol, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    wynik.push(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: teksturaDrewna(anizotropia), vertexColors: true })));

    // Rusztowania: stalowe ramy co 8 m (słupy, poprzeczki, krzyżaki i podłużnice)
    const sp = [];
    const sn = [];
    const belka = (A, Bp, g) => {
      let dx = Bp[0] - A[0], dy = Bp[1] - A[1], dz = Bp[2] - A[2];
      const L = Math.hypot(dx, dy, dz);
      if (L < 0.05) return;
      dx /= L; dy /= L; dz /= L;
      let e1x = 1, e1y = 0, e1z = 0;
      if (Math.abs(dy) < 0.9) {
        const l = Math.hypot(dz, dx);
        e1x = -dz / l; e1y = 0; e1z = dx / l;
      }
      const e2x = dy * e1z - dz * e1y, e2y = dz * e1x - dx * e1z, e2z = dx * e1y - dy * e1x;
      const h = g / 2;
      const boki = [[e1x, e1y, e1z, e2x, e2y, e2z], [e2x, e2y, e2z, -e1x, -e1y, -e1z],
        [-e1x, -e1y, -e1z, -e2x, -e2y, -e2z], [-e2x, -e2y, -e2z, e1x, e1y, e1z]];
      for (const [nx, ny, nz, tx, ty, tz] of boki) {
        const c = (P, zn) => [P[0] + (nx + tx * zn) * h, P[1] + (ny + ty * zn) * h, P[2] + (nz + tz * zn) * h];
        const c1 = c(A, -1), c2 = c(A, 1), c3 = c(Bp, 1), c4 = c(Bp, -1);
        sp.push(...c1, ...c2, ...c3, ...c1, ...c3, ...c4);
        for (let k = 0; k < 6; k++) sn.push(nx, ny, nz);
      }
    };
    for (const [ia, ib] of kawalki) {
      let poprz = null;
      for (let i = ia + 4; i <= ib - 2; i += 16) {
        const hL = this._h(i, 0, W2) - SPOD;
        const hP = this._h(i, 0, -W2) - SPOD;
        if (Math.min(hL, hP) < 1.25) { poprz = null; continue; }
        const uS = W2 - 0.25;
        const L0 = swiatowy(i, uS, 0), L1 = swiatowy(i, uS, hL);
        const P0 = swiatowy(i, -uS, 0), P1 = swiatowy(i, -uS, hP);
        belka(L0, L1, 0.32);
        belka(P0, P1, 0.32);
        belka(swiatowy(i, uS, hL - 0.2), swiatowy(i, -uS, hP - 0.2), 0.24);
        const sr = Math.min(hL, hP) / 2;
        if (sr > 1.6) {
          belka(swiatowy(i, uS, 0.3), swiatowy(i, -uS, hP - 0.4), 0.16);
          belka(swiatowy(i, -uS, 0.3), swiatowy(i, uS, hL - 0.4), 0.16);
          belka(swiatowy(i, uS, sr), swiatowy(i, -uS, sr), 0.2);
        }
        if (poprz) {
          const s2 = Math.min(sr, poprz.sr);
          belka(swiatowy(poprz.i, uS, s2), swiatowy(i, uS, s2), 0.2);
          belka(swiatowy(poprz.i, -uS, s2), swiatowy(i, -uS, s2), 0.2);
        }
        poprz = { i, sr };
      }
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    rg.setAttribute('normal', new THREE.Float32BufferAttribute(sn, 3));
    wynik.push(new THREE.Mesh(rg, new THREE.MeshLambertMaterial({ color: '#7a828c' })));

    // Bramy START i META z napisami oraz linie na pokładzie
    const bramy = [];
    const linie = [];
    for (const [s, tekst] of [[LINIA_STARTU, 'START'], [META, 'META']]) {
      const i = Math.round(s / KROK);
      const hL = this._h(i, 0, W2);
      const hP = this._h(i, 0, -W2);
      const U = W2 + GRUB + 0.25;
      const gora = Math.max(hL, hP) + 5.2;
      belka(swiatowy(i, U, hL), swiatowy(i, U, gora), 0.35);
      belka(swiatowy(i, -U, hP), swiatowy(i, -U, gora), 0.35);
      const plyta = new THREE.BoxGeometry(2 * U + 0.4, 1.3, 0.25);
      plyta.rotateY(Math.atan2(TX[i], TZ[i]));
      plyta.translate(X[i], gora - 0.55, Z[i]);
      bramy.push(plyta);
      const napis = new Sciany();
      const katT = Math.atan2(TX[i], TZ[i]);
      for (const k of [-1, 1]) {
        napis.quad(X[i] + TX[i] * 0.14 * k, gora - 0.55, Z[i] + TZ[i] * 0.14 * k, katT + (k < 0 ? Math.PI : 0), 2 * U - 0.2, 1.05, [0, 0, 1, 1]);
      }
      wynik.push(napis.siatka(new THREE.MeshBasicMaterial({ map: teksturaNapisu(tekst, 512) })));
      // Linia w poprzek pokładu
      const l = new THREE.PlaneGeometry(2 * W2, 0.7);
      l.rotateX(-Math.PI / 2);
      const nachylenie = Math.atan2(hL - hP, 2 * W2);
      l.rotateZ(nachylenie);
      l.rotateY(katT);
      l.translate(X[i], (hL + hP) / 2 + 0.03, Z[i]);
      linie.push(l);
    }
    const rb = new THREE.BufferGeometry();
    rb.setAttribute('position', new THREE.Float32BufferAttribute(sp.slice(rg.attributes.position.array.length), 3));
    rb.setAttribute('normal', new THREE.Float32BufferAttribute(sn.slice(rg.attributes.normal.array.length), 3));
    wynik.push(new THREE.Mesh(rb, new THREE.MeshLambertMaterial({ color: '#d63a2f' })));
    for (const p of bramy) wynik.push(new THREE.Mesh(p, new THREE.MeshLambertMaterial({ color: '#23272e' })));
    for (const l of linie) wynik.push(new THREE.Mesh(l, new THREE.MeshBasicMaterial({ color: '#ffffff' })));
    return wynik;
  }
}

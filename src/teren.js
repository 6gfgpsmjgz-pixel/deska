// ============================================================
//  TEREN: rampy, quarter pipe'y, funboxy, skrzynie
// ============================================================
//  Każdy element to "profil" wysokości wzdłuż jednej osi (głębokość),
//  rozciągnięty na pewną szerokość i obrócony na placu:
//    - kicker:       rampa w górę, z tyłu ściana (wybicie w powietrze)
//    - quarter pipe: łuk coraz bardziej stromy, na górze podest
//    - funbox:       najazd, płaski blat, zjazd
//    - skrzynia:     stała wysokość (kontener, filar, murek)
//  Fizyka pyta tylko o wysokość terenu w punkcie (x, z), więc z tych
//  samych klocków da się później zbudować cały skatepark (etap 6).

import * as THREE from 'three';

// Kolory drewnianych ramp (dostają teksturę desek zamiast betonu)
const DREWNIANE = new Set(['#b98a5a', '#d8b46a', '#d8a45f']);

export class Element {
  // x, z: początek profilu (środek jego dolnej krawędzi)
  // kat: kierunek, w którym profil "rośnie" (0 = oś +Z, jak kierunek gracza)
  // szer: szerokość w poprzek profilu, profil: [[głębokość, wysokość], ...]
  // rodzaj: 'beton' | 'drewno' | 'gladki' (bez tekstury); niewidoczny: sama fizyka
  constructor({ x, z, kat = 0, szer, profil, kolor = '#c4c7cd', typ = 'rampa', coping = null, rodzaj = null, niewidoczny = false }) {
    this.x = x;
    this.z = z;
    this.kat = kat;
    this.szer = szer;
    this.profil = profil;
    this.kolor = kolor;
    this.typ = typ;
    this.coping = coping;              // [głębokość, wysokość] metalowej rury na krawędzi
    this.rodzaj = rodzaj || (DREWNIANE.has(kolor) ? 'drewno' : 'beton');
    this.niewidoczny = niewidoczny;
    this.sin = Math.sin(kat);
    this.cos = Math.cos(kat);
    this.glebokosc = profil[profil.length - 1][0];
    // Prostokąt otaczający (szybkie odrzucanie punktów daleko od elementu)
    const r = Math.hypot(this.szer / 2, this.glebokosc) + 0.5;
    const sx = x + this.sin * this.glebokosc / 2;
    const sz = z + this.cos * this.glebokosc / 2;
    this.obszar = [sx - r, sx + r, sz - r, sz + r];
  }

  // Wysokość elementu w punkcie (px, pz) albo -Infinity, gdy punkt jest poza nim
  wysokosc(px, pz) {
    const o = this.obszar;
    if (px < o[0] || px > o[1] || pz < o[2] || pz > o[3]) return -Infinity;
    const dx = px - this.x;
    const dz = pz - this.z;
    const lx = dx * this.cos - dz * this.sin;   // w poprzek
    const lz = dx * this.sin + dz * this.cos;   // w głąb profilu
    if (lx < -this.szer / 2 || lx > this.szer / 2 || lz < 0 || lz > this.glebokosc) return -Infinity;
    return wysokoscProfilu(this.profil, lz);
  }

  // Bryły 3D w układzie świata (łączone potem w kilka dużych siatek): profil jako
  // kształt 2D "wyciągnięty" na szerokość elementu, do tego rura coping
  czesci(wynik) {
    if (this.niewidoczny) return;
    const ksztalt = new THREE.Shape();
    ksztalt.moveTo(0, 0);
    for (const [d, h] of this.profil) ksztalt.lineTo(d, h);
    ksztalt.lineTo(this.glebokosc, 0);
    ksztalt.closePath();
    const geo = new THREE.ExtrudeGeometry(ksztalt, { depth: this.szer, bevelEnabled: false, curveSegments: 1 });
    // Kształt leży w płaszczyźnie (głębokość, wysokość), wyciągnięty wzdłuż Z.
    // Obracamy tak, żeby głębokość szła wzdłuż lokalnej osi Z, a szerokość wzdłuż X.
    geo.rotateY(-Math.PI / 2);
    geo.translate(this.szer / 2, 0, 0);
    wynik.push({ geo: this._naSwiat(geo), rodzaj: this.rodzaj, kolor: this.kolor });
    if (this.coping) {
      const rura = new THREE.CylinderGeometry(0.09, 0.09, this.szer, 8);
      rura.rotateZ(Math.PI / 2);
      rura.translate(0, this.coping[1], this.coping[0]);
      wynik.push({ geo: this._naSwiat(rura), rodzaj: 'gladki', kolor: '#9aa3ad' });
    }
  }

  _naSwiat(geo) {
    geo.rotateY(this.kat);
    geo.translate(this.x, 0, this.z);
    return geo;
  }
}

function wysokoscProfilu(p, d) {
  for (let i = 1; i < p.length; i++) {
    if (d <= p[i][0]) {
      const [d0, h0] = p[i - 1];
      const [d1, h1] = p[i];
      const t = d1 > d0 ? (d - d0) / (d1 - d0) : 1;
      return h0 + (h1 - h0) * t;
    }
  }
  return p[p.length - 1][1];
}

// Element okrągły ("toczony"): profil [[promień, wysokość], ...] liczony od środka.
// Z niego są okrągła misa, wyspy rond i pączek. otwarcie: [kąt, szerokość] wycinka
// bez elementu (wjazd do misy); kąty jak atan2(dx, dz), czyli 0 = oś +Z.
export class ElementOkragly {
  constructor({ x, z, profil, kolor = '#c4c7cd', rodzaj = 'beton', otwarcie = null, coping = false, segmenty = 48 }) {
    this.x = x;
    this.z = z;
    this.profil = profil;
    this.kolor = kolor;
    this.rodzaj = rodzaj;
    this.otwarcie = otwarcie;
    this.coping = coping;
    this.segmenty = segmenty;
    this.typ = 'okragly';
    this.rMin = profil[0][0];
    this.rMax = profil[profil.length - 1][0];
    const r = this.rMax + 0.5;
    this.obszar = [x - r, x + r, z - r, z + r];
  }

  wysokosc(px, pz) {
    const o = this.obszar;
    if (px < o[0] || px > o[1] || pz < o[2] || pz > o[3]) return -Infinity;
    const dx = px - this.x;
    const dz = pz - this.z;
    const r = Math.hypot(dx, dz);
    if (r < this.rMin || r > this.rMax) return -Infinity;
    if (this.otwarcie) {
      let d = Math.atan2(dx, dz) - this.otwarcie[0];
      d = Math.atan2(Math.sin(d), Math.cos(d));
      if (Math.abs(d) < this.otwarcie[1] / 2) return -Infinity;
    }
    return wysokoscProfilu(this.profil, r);
  }

  czesci(wynik) {
    const p = this.profil;
    const fi0 = this.otwarcie ? this.otwarcie[0] + this.otwarcie[1] / 2 : 0;
    const dlFi = this.otwarcie ? Math.PI * 2 - this.otwarcie[1] : Math.PI * 2;
    // Punkty od zewnątrz do środka, żeby ściany patrzyły w górę i do środka.
    // Na zewnątrz pionowa ściana do ziemi, w środku (gdy trzeba) też.
    const punkty = [new THREE.Vector2(this.rMax, 0)];
    for (let i = p.length - 1; i >= 0; i--) punkty.push(new THREE.Vector2(p[i][0], p[i][1]));
    if (p[0][1] > 0.001 && this.rMin > 0) punkty.push(new THREE.Vector2(this.rMin, 0));
    const geo = new THREE.LatheGeometry(punkty, this.segmenty, fi0, dlFi);
    // UV w metrach: wzdłuż obwodu i wzdłuż profilu
    const uv = geo.attributes.uv;
    const rSr = (this.rMin + this.rMax) / 2;
    const s = [0];
    for (let j = 1; j < punkty.length; j++) s.push(s[j - 1] + punkty[j].distanceTo(punkty[j - 1]));
    for (let i = 0; i <= this.segmenty; i++) {
      for (let j = 0; j < punkty.length; j++) {
        uv.setXY(i * punkty.length + j, (fi0 + (dlFi * i) / this.segmenty) * rSr, s[j]);
      }
    }
    geo.translate(this.x, 0, this.z);
    wynik.push({ geo, rodzaj: this.rodzaj, kolor: this.kolor });

    // Ścianki na końcach łuku (przy wjeździe)
    if (this.otwarcie) {
      const sciana = (znak, obrot) => {
        const k = new THREE.Shape();
        k.moveTo(znak * this.rMin, 0);
        for (const [r, h] of p) k.lineTo(znak * r, h);
        k.lineTo(znak * this.rMax, 0);
        k.closePath();
        const g = new THREE.ShapeGeometry(k);
        g.rotateY(obrot);
        g.translate(this.x, 0, this.z);
        wynik.push({ geo: g, rodzaj: this.rodzaj, kolor: this.kolor });
      };
      sciana(1, fi0 - Math.PI / 2);
      sciana(-1, fi0 + dlFi + Math.PI / 2);
    }

    // Metalowa rura na krawędzi (najwyższy punkt łuku)
    if (this.coping) {
      let [rK, hK] = p[0];
      for (const [r, h] of p) if (h > hK + 0.01) [rK, hK] = [r, h];
      const torus = new THREE.TorusGeometry(rK, 0.09, 6, this.segmenty, dlFi);
      torus.rotateX(Math.PI / 2);
      torus.rotateY(fi0 + dlFi - Math.PI / 2);
      torus.translate(this.x, hK, this.z);
      wynik.push({ geo: torus, rodzaj: 'gladki', kolor: '#9aa3ad' });
    }
  }
}

// Pumptrack: zamknięta pętla (dwie proste z garbami i dwa zakręty z bandami).
// Gałka do przodu na zjazdach z garbów = pompowanie (prędkość bez odpychania).
// Wysokość liczona od najbliższego punktu na osi toru: wzdłuż (t) i w poprzek (u, + na zewnątrz).
export class ElementPumptrack {
  constructor({ x, z, dlugosc = 24, promien = 7.5, szer = 4.5, garby = 3, wysGarbu = 0.8, baza = 0.25, banda = 1.6, kolor = '#c2a880' }) {
    Object.assign(this, { x, z, dlugosc, promien, szer, garby, wysGarbu, baza, banda, kolor });
    this.typ = 'pumptrack';
    this.rodzaj = 'beton';
    const zas = promien + szer / 2 + 4;
    this.obszar = [x - dlugosc / 2 - zas, x + dlugosc / 2 + zas, z - zas, z + zas];
  }

  // Wysokość na torze: na prostej garby, w zakręcie banda rosnąca ku zewnętrznej krawędzi
  _naTorze(prosta, t, u) {
    if (prosta) return this.baza + this.wysGarbu * 0.5 * (1 - Math.cos((2 * Math.PI * this.garby * t) / this.dlugosc));
    const k = Math.min(1, Math.min(t, Math.PI - t) / (0.3 * Math.PI));
    return this.baza + k * k * (3 - 2 * k) * this.banda * (u / this.szer + 0.5);
  }

  wysokosc(px, pz) {
    const o = this.obszar;
    if (px < o[0] || px > o[1] || pz < o[2] || pz > o[3]) return -Infinity;
    const lx = px - this.x;
    const lz = pz - this.z;
    const L2 = this.dlugosc / 2;
    let prosta = true;
    let t;
    let u;
    if (Math.abs(lx) <= L2) {
      t = lz >= 0 ? lx + L2 : L2 - lx;
      u = Math.abs(lz) - this.promien;
    } else {
      prosta = false;
      const dx = lx > 0 ? lx - L2 : -lx - L2;
      t = Math.atan2(dx, lx > 0 ? lz : -lz);
      u = Math.hypot(dx, lz) - this.promien;
    }
    const W2 = this.szer / 2;
    if (Math.abs(u) <= W2) return this._naTorze(prosta, t, u);
    const h = this._naTorze(prosta, t, Math.sign(u) * W2) - 0.55 * (Math.abs(u) - W2);
    return h > 0 ? h : -Infinity;
  }

  // Siatka: pasek wzdłuż całej pętli, w poprzek tor i skarpy (brzegi chowają się pod ziemią)
  czesci(wynik) {
    const L = this.dlugosc;
    const R = this.promien;
    const L2 = L / 2;
    const W2 = this.szer / 2;
    const obwod = 2 * L + 2 * Math.PI * R;
    const os = (s) => {
      if (s < L) return [this.x - L2 + s, this.z + R, 0, 1];
      s -= L;
      if (s < Math.PI * R) return [this.x + L2 + R * Math.sin(s / R), this.z + R * Math.cos(s / R), Math.sin(s / R), Math.cos(s / R)];
      s -= Math.PI * R;
      if (s < L) return [this.x + L2 - s, this.z - R, 0, -1];
      s -= L;
      return [this.x - L2 - R * Math.sin(s / R), this.z - R * Math.cos(s / R), -Math.sin(s / R), -Math.cos(s / R)];
    };
    // W poprzek: tor i skarpy kończące się dokładnie tam, gdzie dotykają ziemi (gładki brzeg)
    const ns = Math.ceil(obwod / 0.6);
    const siatka = [];
    for (let i = 0; i <= ns; i++) {
      const s = (obwod * (i % ns)) / ns;
      const [cx, cz, nx, nz] = os(s);
      const wys = (u) => this.wysokosc(cx + nx * u, cz + nz * u);
      const stopaW = wys(-W2) / 0.55;
      const stopaZ = wys(W2) / 0.55;
      const us = [-W2 - stopaW - 0.05, -W2 - stopaW / 2, -W2, -W2 / 2, 0, W2 / 2, W2, W2 + stopaZ / 2, W2 + stopaZ + 0.05];
      siatka.push(us.map((u, j) => {
        const h = j === 0 || j === us.length - 1 ? -0.03 : wys(u);
        return [cx + nx * u, h, cz + nz * u, (obwod * i) / ns, u];
      }));
    }
    const poz = [];
    const uv = [];
    const tr = (a, b, c) => {
      // Trójkąt ma patrzeć w górę
      if ((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) < 0) [b, c] = [c, b];
      for (const v of [a, b, c]) {
        poz.push(v[0], v[1], v[2]);
        uv.push(v[3], v[4]);
      }
    };
    for (let i = 0; i < ns; i++) {
      for (let j = 0; j < siatka[i].length - 1; j++) {
        const a = siatka[i][j];
        const b = siatka[i + 1][j];
        const c = siatka[i + 1][j + 1];
        const d = siatka[i][j + 1];
        tr(a, b, c);
        tr(a, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(poz, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    wynik.push({ geo, rodzaj: this.rodzaj, kolor: this.kolor });
  }
}

// Pumptrack na dowolnej zamkniętej trasie: gładka krzywa przez punkty kontrolne,
// garby na prostych, bandy w zakrętach (zewnętrzna krawędź wyżej, im ciaśniejszy
// zakręt, tym wyższa), asfaltowa nawierzchnia i trawiaste skarpy po bokach.
// Wysokość liczona od najbliższego punktu osi toru (siatka kratek, żeby było szybko).
export class ElementTor {
  constructor({ punkty, szer = 4.6, baza = 0.3, wysGarbu = 0.85, okres = 7.5, banda = 2.2, promienBandy = 9 }) {
    this.typ = 'pumptrack';
    this.szer = szer;
    this.baza = baza;
    this.wysGarbu = wysGarbu;
    this.banda = banda;
    const krzywa = new THREE.CatmullRomCurve3(punkty.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');
    const dl = krzywa.getLength();
    const n = Math.round(dl / 0.5);
    const pkt = krzywa.getSpacedPoints(n);
    this.n = n;
    this.ds = dl / n;
    this.okres = dl / Math.max(1, Math.round(dl / okres));   // całkowita liczba garbów na okrążenie
    const X = (this.X = new Float32Array(n));
    const Z = (this.Z = new Float32Array(n));
    const TX = (this.TX = new Float32Array(n));
    const TZ = (this.TZ = new Float32Array(n));
    for (let i = 0; i < n; i++) {
      X[i] = pkt[i].x;
      Z[i] = pkt[i].z;
    }
    for (let i = 0; i < n; i++) {
      const a = (i - 1 + n) % n;
      const b = (i + 1) % n;
      const dx = X[b] - X[a];
      const dz = Z[b] - Z[a];
      const l = Math.hypot(dx, dz) || 1;
      TX[i] = dx / l;
      TZ[i] = dz / l;
    }
    // Banda ze znakiem: + w zakręcie w lewo (wtedy wyżej prawa krawędź), wygładzona wzdłuż toru
    const surowa = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = (i - 2 + n) % n;
      const b = (i + 2) % n;
      const krzyw = (TX[b] * TZ[a] - TZ[b] * TX[a]) / (4 * this.ds);   // 1 / promień zakrętu
      surowa[i] = Math.max(-1, Math.min(1, krzyw * promienBandy));
    }
    const B = (this.B = new Float32Array(n));
    const R = 6;
    for (let i = 0; i < n; i++) {
      let suma = 0;
      for (let k = -R; k <= R; k++) suma += surowa[(i + k + n) % n];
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
    const zas = szer / 2 + 7;
    this.obszar = [x0 - zas, x1 + zas, z0 - zas, z1 + zas];
  }

  // Wysokość w punkcie toru: s wzdłuż, u w poprzek (+ w lewo), b: banda ze znakiem
  _h(s, u, b) {
    const W2 = this.szer / 2;
    const uu = Math.max(-W2, Math.min(W2, u));
    const ab = Math.abs(b);
    const plasko = (1 - ab) * (1 - ab);
    let h = this.baza + this.banda * (0.5 * ab - (b * uu) / this.szer) +
      this.wysGarbu * 0.5 * (1 - Math.cos((2 * Math.PI * s) / this.okres)) * plasko;
    if (Math.abs(u) > W2) {
      h -= 0.55 * (Math.abs(u) - W2);
      if (h <= 0) return -Infinity;
    }
    return h;
  }

  // Najbliższe miejsce na osi: [s, u, b] albo null
  _miejsce(px, pz) {
    const o = this.obszar;
    if (px < o[0] || px > o[1] || pz < o[2] || pz > o[3]) return null;
    const lista = this.kratki.get(Math.floor(px / this.K) * 4096 + Math.floor(pz / this.K));
    if (!lista) return null;
    const { X, Z, TX, TZ, B, n } = this;
    let i = -1;
    let najm = Infinity;
    for (const j of lista) {
      const d = (px - X[j]) ** 2 + (pz - Z[j]) ** 2;
      if (d < najm) { najm = d; i = j; }
    }
    if (najm > (this.szer / 2 + 6.5) ** 2) return null;
    const wPrzod = (px - X[i]) * TX[i] + (pz - Z[i]) * TZ[i] >= 0;
    const a = wPrzod ? i : (i - 1 + n) % n;
    const b = (a + 1) % n;
    const sx = X[b] - X[a];
    const sz = Z[b] - Z[a];
    const t = Math.max(0, Math.min(1, ((px - X[a]) * sx + (pz - Z[a]) * sz) / (sx * sx + sz * sz)));
    const tx = TX[a] + (TX[b] - TX[a]) * t;
    const tz = TZ[a] + (TZ[b] - TZ[a]) * t;
    const u = (px - X[a] - sx * t) * tz - (pz - Z[a] - sz * t) * tx;
    return [(a + t) * this.ds, u, B[a] + (B[b] - B[a]) * t];
  }

  wysokosc(px, pz) {
    const m = this._miejsce(px, pz);
    return m ? this._h(m[0], m[1], m[2]) : -Infinity;
  }

  // Własna siatka (gładkie cieniowanie): asfalt na torze, trawa na skarpach
  siatka(material) {
    const { X, Z, TX, TZ, B, n, ds } = this;
    const W2 = this.szer / 2;
    const asfalt = new THREE.Color('#5a5f66');
    const trawa = new THREE.Color('#5f9a45');
    const poz = [];
    const kol = [];
    const uv = [];
    const kolumny = 11;
    for (let i = 0; i <= n; i++) {
      const j = i % n;
      const s = j * ds;
      const b = B[j];
      const nx = TZ[j];
      const nz = -TX[j];
      const stopaL = (this._h(s, W2, b) + 0.03) / 0.55;
      const stopaP = (this._h(s, -W2, b) + 0.03) / 0.55;
      const us = [-W2 - stopaP, -W2 - stopaP / 2, -W2, -W2, -W2 / 2, 0, W2 / 2, W2, W2, W2 + stopaL / 2, W2 + stopaL];
      us.forEach((u, k) => {
        const y = k === 0 || k === kolumny - 1 ? -0.03 : this._h(s, u, b);
        poz.push(X[j] + nx * u, y, Z[j] + nz * u);
        const c = k >= 3 && k <= 7 ? asfalt : trawa;
        kol.push(c.r, c.g, c.b);
        uv.push(i * ds, u);
      });
    }
    const idx = [];
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < kolumny - 1; k++) {
        if (k === 2 || k === 7) continue;   // zdublowane brzegi toru (ostra granica asfaltu)
        const a = i * kolumny + k;
        const b = a + kolumny;
        idx.push(a, b, b + 1, a, b + 1, a + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(poz, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(kol, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, material);
  }

  czesci() {}
}

// Gładkie normalne dla połączonej siatki bez indeksów: ściany prawie równoległe
// (łuki quarter pipe'ów, misy) cieniowane gładko, ostre krawędzie (kąt > kat) zostają ostre.
export function gladkieNormalne(geo, kat = 0.45) {
  const poz = geo.attributes.position.array;
  const ile = poz.length / 9;
  const fn = new Float32Array(ile * 3);
  for (let t = 0; t < ile; t++) {
    const i = t * 9;
    const ax = poz[i + 3] - poz[i], ay = poz[i + 4] - poz[i + 1], az = poz[i + 5] - poz[i + 2];
    const bx = poz[i + 6] - poz[i], by = poz[i + 7] - poz[i + 1], bz = poz[i + 8] - poz[i + 2];
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const l = Math.hypot(nx, ny, nz) || 1;
    fn[t * 3] = nx / l;
    fn[t * 3 + 1] = ny / l;
    fn[t * 3 + 2] = nz / l;
  }
  const grupy = new Map();
  for (let v = 0; v < ile * 3; v++) {
    const k = ((Math.round(poz[v * 3] * 50) + 40000) * 80000 + Math.round(poz[v * 3 + 2] * 50) + 40000) * 8192 + Math.round(poz[v * 3 + 1] * 50) + 1024;
    const l = grupy.get(k);
    if (l) l.push(v);
    else grupy.set(k, [v]);
  }
  const cosKat = Math.cos(kat);
  const nor = new Float32Array(poz.length);
  for (const lista of grupy.values()) {
    for (const v of lista) {
      const t = (v / 3) | 0;
      let sx = 0, sy = 0, sz = 0;
      for (const w of lista) {
        const u = (w / 3) | 0;
        if (fn[t * 3] * fn[u * 3] + fn[t * 3 + 1] * fn[u * 3 + 1] + fn[t * 3 + 2] * fn[u * 3 + 2] >= cosKat) {
          sx += fn[u * 3]; sy += fn[u * 3 + 1]; sz += fn[u * 3 + 2];
        }
      }
      const l = Math.hypot(sx, sy, sz) || 1;
      nor[v * 3] = sx / l;
      nor[v * 3 + 1] = sy / l;
      nor[v * 3 + 2] = sz / l;
    }
  }
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
}

// Łączy bryły wielu elementów w jedną siatkę na rodzaj materiału
// (kilka poleceń rysowania zamiast kilkuset: dużo szybciej na Xboxie).
// czesc: { geo, rodzaj, kolor, dach? }: dach = inny kolor dla poziomych ścian na samej górze.
export function polaczCzesci(czesci) {
  const grupy = new Map();
  const kolor = new THREE.Color();
  const dach = new THREE.Color();
  for (const c of czesci) {
    const geo = c.geo.index ? c.geo.toNonIndexed() : c.geo;
    const poz = geo.attributes.position.array;
    const uv = geo.attributes.uv ? geo.attributes.uv.array : null;
    if (!grupy.has(c.rodzaj)) grupy.set(c.rodzaj, { poz: [], uv: [], kol: [] });
    const gr = grupy.get(c.rodzaj);
    kolor.set(c.kolor);
    if (c.dach) dach.set(c.dach);
    let maksY = -Infinity;
    if (c.dach) for (let i = 1; i < poz.length; i += 3) maksY = Math.max(maksY, poz[i]);
    for (let i = 0; i < poz.length; i += 9) {
      const naDachu = c.dach && poz[i + 1] > maksY - 0.01 && poz[i + 4] > maksY - 0.01 && poz[i + 7] > maksY - 0.01;
      const k = naDachu ? dach : kolor;
      for (let v = 0; v < 9; v += 3) {
        gr.poz.push(poz[i + v], poz[i + v + 1], poz[i + v + 2]);
        gr.kol.push(k.r, k.g, k.b);
      }
    }
    if (uv) for (let i = 0; i < uv.length; i++) gr.uv.push(uv[i]);
    else for (let i = 0; i < (poz.length / 3) * 2; i++) gr.uv.push(0);
    geo.dispose();
    if (geo !== c.geo) c.geo.dispose();
  }
  const wynik = new Map();
  for (const [rodzaj, gr] of grupy) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(gr.poz, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(gr.uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(gr.kol, 3));
    geo.computeBoundingSphere();
    wynik.set(rodzaj, geo);
  }
  return wynik;
}

// ---------- Gotowe klocki ----------

// Kicker: prosta rampa do wybicia, z tyłu pionowa ściana
export function kicker({ x, z, kat = 0, szer = 3, dlugosc = 2.4, wysokosc = 1.1, kolor = '#d8b46a' }) {
  return new Element({ x, z, kat, szer, kolor, typ: 'kicker', profil: [[0, 0], [dlugosc, wysokosc]] });
}

// Quarter pipe: łuk okręgu o promieniu R aż do kąta maks (w stopniach), za nim podest
export function quarterPipe({ x, z, kat = 0, szer = 14, promien = 3, maksKat = 72, podest = 2.5, kolor = '#c4c7cd' }) {
  const profil = [[0, 0]];
  const kroki = 12;
  const katMaks = (maksKat * Math.PI) / 180;
  for (let i = 1; i <= kroki; i++) {
    const a = (katMaks * i) / kroki;
    profil.push([promien * Math.sin(a), promien * (1 - Math.cos(a))]);
  }
  const [dKrawedz, hKrawedz] = profil[profil.length - 1];
  profil.push([dKrawedz + podest, hKrawedz]);
  return new Element({ x, z, kat, szer, kolor, typ: 'qp', profil, coping: [dKrawedz, hKrawedz] });
}

// Funbox: najazd, płaski blat, zjazd
export function funbox({ x, z, kat = 0, szer = 8, najazd = 3, blat = 8, wysokosc = 1, kolor = '#cfc6b8' }) {
  return new Element({
    x, z, kat, szer, kolor, typ: 'funbox',
    profil: [[0, 0], [najazd, wysokosc], [najazd + blat, wysokosc], [najazd * 2 + blat, 0]],
  });
}

// Bank: długi łagodny podjazd z podestem na górze
export function bank({ x, z, kat = 0, szer = 30, dlugosc = 5, wysokosc = 1.8, podest = 2, kolor = '#bfc3ca' }) {
  return new Element({
    x, z, kat, szer, kolor, typ: 'bank',
    profil: [[0, 0], [dlugosc, wysokosc], [dlugosc + podest, wysokosc]],
  });
}

// Skrzynia: stała wysokość (kontener, filar, murek)
export function skrzynia({ x, z, kat = 0, szer, dlugosc, wysokosc, kolor, rodzaj = null, niewidoczny = false }) {
  // Profil liczony od tylnej krawędzi, więc przesuwamy początek o połowę długości
  const x0 = x - Math.sin(kat) * dlugosc / 2;
  const z0 = z - Math.cos(kat) * dlugosc / 2;
  return new Element({
    x: x0, z: z0, kat, szer, kolor, typ: 'skrzynia', rodzaj, niewidoczny,
    profil: [[0, wysokosc], [dlugosc, wysokosc]],
  });
}

// Skocznia: długi najazd pod górę, podest i wybicie na końcu (skok przez przerwę na lądowanie)
export function skocznia({ x, z, kat = 0, szer = 8, najazd = 10, wysokosc = 2.5, podest = 3, wybicie = 1.5, wysWybicia = 0.6, kolor = '#d8a45f' }) {
  return new Element({
    x, z, kat, szer, kolor, typ: 'skocznia',
    profil: [[0, 0], [najazd, wysokosc], [najazd + podest, wysokosc], [najazd + podest + wybicie, wysokosc + wysWybicia]],
  });
}

// Lądowanie: pionowa ściana od strony skoczni, krótki podest i długi zjazd
export function ladowanie({ x, z, kat = 0, szer = 8, wysokosc = 2.3, podest = 1.5, zjazd = 10, kolor = '#d8a45f' }) {
  return new Element({
    x, z, kat, szer, kolor, typ: 'ladowanie',
    profil: [[0, wysokosc], [podest, wysokosc], [podest + zjazd, 0]],
  });
}

// Schody: najazd pod górę, podest i stopnie w dół (z ollie można je przeskoczyć)
export function schody({ x, z, kat = 0, szer = 6, najazd = 6, wysokosc = 1.5, podest = 4, stopnie = 6, glebokoscStopnia = 0.6, kolor = '#b9b3a8' }) {
  const profil = [[0, 0], [najazd, wysokosc], [najazd + podest, wysokosc]];
  let d = najazd + podest;
  const hs = wysokosc / stopnie;
  for (let i = 1; i <= stopnie; i++) {
    const h = Math.max(0, wysokosc - hs * i);
    profil.push([d, h]);
    if (i < stopnie) {
      d += glebokoscStopnia;
      profil.push([d, h]);
    }
  }
  return new Element({ x, z, kat, szer, kolor, typ: 'schody', profil });
}

// Fale (pump track): kilka łagodnych garbów; szybko po nich jadąc, deska wyskakuje z grzbietów
export function fale({ x, z, kat = 0, szer = 8, dlugosc = 40, garby = 4, wysokosc = 1.2, kolor = '#b7a98e' }) {
  const n = garby * 12;
  const profil = [];
  for (let i = 0; i <= n; i++) {
    profil.push([(dlugosc * i) / n, wysokosc * 0.5 * (1 - Math.cos((2 * Math.PI * garby * i) / n))]);
  }
  return new Element({ x, z, kat, szer, kolor, typ: 'fale', profil });
}

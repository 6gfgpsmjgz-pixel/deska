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

export class Element {
  // x, z: początek profilu (środek jego dolnej krawędzi)
  // kat: kierunek, w którym profil "rośnie" (0 = oś +Z, jak kierunek gracza)
  // szer: szerokość w poprzek profilu, profil: [[głębokość, wysokość], ...]
  constructor({ x, z, kat = 0, szer, profil, kolor = '#c4c7cd', typ = 'rampa', coping = null }) {
    this.x = x;
    this.z = z;
    this.kat = kat;
    this.szer = szer;
    this.profil = profil;
    this.kolor = kolor;
    this.typ = typ;
    this.coping = coping;              // [głębokość, wysokość] metalowej rury na krawędzi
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
    const p = this.profil;
    for (let i = 1; i < p.length; i++) {
      if (lz <= p[i][0]) {
        const [d0, h0] = p[i - 1];
        const [d1, h1] = p[i];
        const t = d1 > d0 ? (lz - d0) / (d1 - d0) : 1;
        return h0 + (h1 - h0) * t;
      }
    }
    return p[p.length - 1][1];
  }

  // Siatka 3D: profil jako kształt 2D "wyciągnięty" na szerokość elementu
  zbudujSiatke(materialy) {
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

    if (!materialy.has(this.kolor)) {
      materialy.set(this.kolor, new THREE.MeshLambertMaterial({ color: this.kolor, flatShading: true }));
    }
    const grupa = new THREE.Group();
    grupa.add(new THREE.Mesh(geo, materialy.get(this.kolor)));

    if (this.coping) {
      if (!materialy.has('coping')) materialy.set('coping', new THREE.MeshLambertMaterial({ color: '#9aa3ad' }));
      const rura = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, this.szer, 8), materialy.get('coping'));
      rura.rotation.z = Math.PI / 2;
      rura.position.set(0, this.coping[1], this.coping[0]);
      grupa.add(rura);
    }

    grupa.position.set(this.x, 0, this.z);
    grupa.rotation.y = this.kat;
    return grupa;
  }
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
export function skrzynia({ x, z, kat = 0, szer, dlugosc, wysokosc, kolor }) {
  // Profil liczony od tylnej krawędzi, więc przesuwamy początek o połowę długości
  const x0 = x - Math.sin(kat) * dlugosc / 2;
  const z0 = z - Math.cos(kat) * dlugosc / 2;
  return new Element({
    x: x0, z: z0, kat, szer, kolor, typ: 'skrzynia',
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

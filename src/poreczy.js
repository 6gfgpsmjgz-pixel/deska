// ============================================================
//  BARIERKI (poręcze) i krawędzie do grindowania
// ============================================================
//  Barierka to łamana linia rury: punkty [x, y, z], gdzie y to wysokość
//  jej górnej krawędzi. Skater, który spadnie na barierkę (z Y trzymanym
//  wystarczy blisko), jedzie po niej: to grind. Krawędzie ławek, murków
//  i murku parku działają tak samo (niewidzialne barierki na ich wierzchu).
//  Barierki nie zatrzymują jazdy po ziemi.

import * as THREE from 'three';

export class Porecz {
  // rodzaj: 'rura' | 'krawedz' (nazwa triku), widoczna: rysować rurę i słupki
  constructor(punkty, { kolor = '#f2b705', rodzaj = 'rura', widoczna = true } = {}) {
    this.kolor = kolor;
    this.rodzaj = rodzaj;
    this.widoczna = widoczna;
    this.odcinki = [];
    let s = 0;
    for (let i = 1; i < punkty.length; i++) {
      const [ax, ay, az] = punkty[i - 1];
      const [bx, by, bz] = punkty[i];
      const L = Math.hypot(bx - ax, bz - az);
      this.odcinki.push({ ax, ay, az, bx, by, bz, L, dx: (bx - ax) / L, dz: (bz - az) / L, nach: (by - ay) / L, s0: s });
      s += L;
    }
    this.dlugosc = s;
    this.nachylona = this.odcinki.some((o) => Math.abs(o.nach) > 0.15);
  }

  // Odcinek dla drogi s (wzdłuż barierki, w poziomie)
  odcinek(s) {
    for (const o of this.odcinki) if (s <= o.s0 + o.L) return o;
    return this.odcinki[this.odcinki.length - 1];
  }

  // Punkt [x, y, z] dla drogi s; zwraca odcinek
  punkt(s, wyn) {
    const o = this.odcinek(s);
    const t = Math.max(0, Math.min(o.L, s - o.s0));
    wyn[0] = o.ax + o.dx * t;
    wyn[1] = o.ay + o.nach * t;
    wyn[2] = o.az + o.dz * t;
    return o;
  }

  // Bryły: rura i słupki do powierzchni pod nimi
  czesci(wynik, wysokosc) {
    if (!this.widoczna) return;
    const gora = new THREE.Vector3(0, 1, 0);
    for (const o of this.odcinki) {
      const kier = new THREE.Vector3(o.bx - o.ax, o.by - o.ay, o.bz - o.az);
      const rura = new THREE.CylinderGeometry(0.05, 0.05, kier.length() + 0.08, 8);
      rura.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(gora, kier.normalize()));
      rura.translate((o.ax + o.bx) / 2, (o.ay + o.by) / 2 - 0.05, (o.az + o.bz) / 2);
      wynik.push({ geo: rura, rodzaj: 'gladki', kolor: this.kolor });
      const ile = Math.max(1, Math.round(o.L / 2.4));
      for (let i = o.s0 > 0 ? 1 : 0; i <= ile; i++) {
        const t = (o.L * i) / ile;
        const x = o.ax + o.dx * t;
        const z = o.az + o.dz * t;
        const y = o.ay + o.nach * t - 0.08;
        const dol = Math.min(y - 0.1, wysokosc(x, z));
        const slupek = new THREE.CylinderGeometry(0.04, 0.04, y - dol, 6);
        slupek.translate(x, (y + dol) / 2, z);
        wynik.push({ geo: slupek, rodzaj: 'gladki', kolor: '#5f646d' });
      }
    }
  }
}

// Niewidzialne barierki na wierzchu wąskich, niskich skrzyń (ławki, murki, krawężniki)
export function krawedzieSkrzyn(elementy) {
  const wynik = [];
  for (const e of elementy) {
    if (e.typ !== 'skrzynia') continue;
    const h = e.profil[0][1];
    const krotszy = Math.min(e.szer, e.glebokosc);
    const dluzszy = Math.max(e.szer, e.glebokosc);
    if (h < 0.3 || h > 1.0 || krotszy > 1.3 || dluzszy < 3) continue;
    // Środek wierzchu i kierunek dłuższego boku
    const cx = e.x + e.sin * e.glebokosc / 2;
    const cz = e.z + e.cos * e.glebokosc / 2;
    const [kx, kz] = e.szer >= e.glebokosc ? [e.cos, -e.sin] : [e.sin, e.cos];
    const pol = dluzszy / 2 - 0.15;
    wynik.push(new Porecz([[cx - kx * pol, h, cz - kz * pol], [cx + kx * pol, h, cz + kz * pol]], { rodzaj: 'krawedz', widoczna: false }));
  }
  return wynik;
}

// Szuka barierki, na którą skater właśnie spada (y0: wysokość przed krokiem, x1/y1/z1: po kroku).
// magnes = Y trzymane: większy zasięg, większa tolerancja kąta i można "dociągnąć" od dołu.
// Zwraca { porecz, s, kier } albo null.
export function zlapPorecz(poreczy, y0, x1, y1, z1, vx, vz, kat, magnes) {
  const zasieg = magnes ? 1.2 : 0.45;
  const tolerancja = Math.cos(magnes ? 1.3 : 0.9);
  const vp = Math.hypot(vx, vz);
  const kx = vp > 1 ? vx / vp : Math.sin(kat);
  const kz = vp > 1 ? vz / vp : Math.cos(kat);
  let wynik = null;
  let najblizej = Infinity;
  for (const r of poreczy) {
    for (const o of r.odcinki) {
      const t = (x1 - o.ax) * o.dx + (z1 - o.az) * o.dz;
      if (t < -0.2 || t > o.L + 0.2) continue;
      const tt = Math.max(0, Math.min(o.L, t));
      const d = Math.hypot(x1 - (o.ax + o.dx * tt), z1 - (o.az + o.dz * tt));
      if (d > zasieg || d >= najblizej) continue;
      const ry = o.ay + o.nach * tt;
      if (y0 < ry - (magnes ? 0.45 : 0.08) || y1 > ry + 0.2) continue;
      const cos = kx * o.dx + kz * o.dz;
      if (Math.abs(cos) < tolerancja) continue;
      najblizej = d;
      wynik = { porecz: r, s: o.s0 + tt, kier: cos >= 0 ? 1 : -1 };
    }
  }
  return wynik;
}

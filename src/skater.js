// ============================================================
//  SKATER: prosty model z klocków + animacje liczone w kodzie
// ============================================================
//  Skater stoi bokiem na desce (lewa noga z przodu). Nogi ustawiane
//  są tak, żeby stopy zawsze stały na desce, a biodra mogły się
//  obniżać (kucanie przed skokiem, lądowanie, lot).
//  Animacje: jazda, odpychanie nogą, kucanie, lot, lądowanie,
//  hamowanie, wybicie deski przy ollie i wywrotka.
//
//  Układ: +Z = przód deski, +Y = góra, +X = lewa strona deski.

import * as THREE from 'three';

const UDO = 0.45;
const LYDKA = 0.45;
const STOPA_X = 0.27;        // odległość stóp od środka deski (wzdłuż deski)
const BIODRO_X = 0.1;        // rozstaw bioder
const BLAT = 0.21;           // wysokość blatu deski nad ziemią

const SKORA = '#f1c27d';
const SPODNIE = '#2d3142';
const BUTY = '#f2f2f2';

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _k = new THREE.Vector3();
const _d = new THREE.Vector3();
const _p = new THREE.Vector3();
const DOL = new THREE.Vector3(0, -1, 0);
const PRZOD_KOLANA = new THREE.Vector3(0, 0, 1); // kolana zginają się w stronę klatki piersiowej

function gladko(a, b, t) {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
}

// Klocek, który "wisi" od punktu zaczepienia w dół (kość: udo, łydka, ramię)
function kosc(szer, dl, material) {
  const geo = new THREE.BoxGeometry(szer, dl, szer);
  geo.translate(0, -dl / 2, 0);
  return new THREE.Mesh(geo, material);
}

export class ModelSkatera {
  constructor(kolor) {
    const mat = (c) => new THREE.MeshLambertMaterial({ color: c });
    const matKolor = mat(kolor);
    const matCiemny = mat(new THREE.Color(kolor).multiplyScalar(0.55));
    const matSkora = mat(SKORA);
    const matSpodnie = mat(SPODNIE);
    const matButy = mat(BUTY);
    const matDeska = mat('#2b2b33');

    this.grupa = new THREE.Group();      // stoi na ziemi pod deską
    this.przechyl = new THREE.Group();   // przechył w zakręcie
    this.grupa.add(this.przechyl);

    // ---------- Deska ----------
    this.deska = new THREE.Group();
    const blat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.07, 1.7), matDeska);
    blat.position.y = 0.17;
    const pasek = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.012, 1.4), matKolor);
    pasek.position.y = 0.21;
    const kolka = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), mat('#f2f2f2'), 4);
    const m = new THREE.Matrix4();
    let i = 0;
    for (const x of [-0.24, 0.24]) {
      for (const z of [-0.55, 0.55]) kolka.setMatrixAt(i++, m.makeTranslation(x, 0.07, z));
    }
    this.deska.add(blat, pasek, kolka);
    this.przechyl.add(this.deska);

    // ---------- Postać ----------
    // "upadek" obraca całą postać przy wywrotce (oś w miejscu stóp)
    this.upadek = new THREE.Group();
    this.upadek.position.y = BLAT;
    this.przechyl.add(this.upadek);

    // Postać obrócona bokiem: jej +Z (klatka piersiowa) patrzy w prawą stronę deski,
    // a jej +X wskazuje przód deski
    this.postac = new THREE.Group();
    this.postac.rotation.y = -Math.PI / 2;
    this.upadek.add(this.postac);

    this.biodra = new THREE.Group();
    this.postac.add(this.biodra);
    const miednica = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.2), matSpodnie);
    miednica.position.y = 0.02;
    this.biodra.add(miednica);

    this.tulow = new THREE.Group();
    this.tulow.position.y = 0.08;
    this.biodra.add(this.tulow);
    const klatka = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.22), matKolor);
    klatka.position.y = 0.25;
    this.tulow.add(klatka);

    // Głowa z czapką z daszkiem
    this.glowa = new THREE.Group();
    this.glowa.position.y = 0.52;
    this.tulow.add(this.glowa);
    const szyja = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.1), matSkora);
    szyja.position.y = 0.03;
    const glowa = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.22), matSkora);
    glowa.position.y = 0.18;
    const czapka = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.08, 0.25), matCiemny);
    czapka.position.y = 0.31;
    const daszek = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.13), matCiemny);
    daszek.position.set(0, 0.285, 0.17);
    const oczy = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.035, 0.02), mat('#1d2233'));
    oczy.position.set(0, 0.2, 0.112);
    this.glowa.add(szyja, glowa, czapka, daszek, oczy);

    // Ręce: [przednia (strona nosa deski), tylna]
    this.rece = [1, -1].map((strona) => {
      const bark = new THREE.Group();
      bark.position.set(0.25 * strona, 0.46, 0);
      const ramie = kosc(0.1, 0.28, matKolor);
      const lokiec = new THREE.Group();
      lokiec.position.y = -0.28;
      const przedramie = kosc(0.085, 0.25, matSkora);
      const dlon = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.09), matSkora);
      dlon.position.y = -0.28;
      lokiec.add(przedramie, dlon);
      bark.add(ramie, lokiec);
      this.tulow.add(bark);
      return { bark, lokiec, strona };
    });

    // Nogi: kości ustawiane co klatkę tak, żeby stopy stały na desce
    this.nogi = [1, -1].map((strona) => {
      const udo = kosc(0.13, UDO, matSpodnie);
      const lydka = kosc(0.12, LYDKA, matSpodnie);
      const but = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.27), matButy);
      this.postac.add(udo, lydka, but);
      return { udo, lydka, but, strona, stopa: new THREE.Vector3(STOPA_X * strona, 0.04, 0) };
    });

    // Stan animacji (wygładzany)
    this.kuc = 0.1;
    this.wPchaniu = 0;
    this.fazaPchania = 0;
    this.skret = 0;
  }

  // stan: { naZiemi, predkosc, ladowanie (0..1), pcha, hamuje, skret (-1..1),
  //         czasOdOllie, czasOdLadowania, wywrotka (s od początku albo -1) }
  aktualizuj(dt, stan) {
    const w = (tempo) => Math.min(1, dt * tempo);

    // ----- Kucanie -----
    let celKuc = 0.12 + Math.min(1, Math.abs(stan.predkosc) / 15) * 0.08;
    if (stan.ladowanie > 0) celKuc = Math.max(celKuc, 0.25 + 0.5 * stan.ladowanie);
    if (!stan.naZiemi) celKuc = Math.max(celKuc, 0.5);
    if (stan.czasOdLadowania < 0.3) celKuc = Math.max(celKuc, 0.65 * (1 - stan.czasOdLadowania / 0.3));
    this.kuc += (celKuc - this.kuc) * w(stan.naZiemi ? 14 : 8);

    // ----- Odpychanie nogą -----
    this.wPchaniu += ((stan.pcha ? 1 : 0) - this.wPchaniu) * w(6);
    if (this.wPchaniu > 0.01) this.fazaPchania += dt * Math.PI * 2 * 1.15;
    else this.fazaPchania = 0;

    this.skret += (stan.skret - this.skret) * w(8);

    // ----- Biodra i tułów -----
    const kuc = this.kuc;
    const biodraY = 0.84 - 0.36 * kuc - 0.06 * this.wPchaniu;
    const biodraX = stan.hamuje ? -0.07 : 0;
    this.biodra.position.set(biodraX, biodraY, 0);
    this.biodra.rotation.y = 0.55 * this.wPchaniu;       // przy odpychaniu przodem do jazdy
    this.tulow.rotation.x = 0.12 + 0.45 * kuc + 0.15 * this.wPchaniu;
    this.tulow.rotation.z = -this.skret * 0.15;
    this.glowa.rotation.x = -this.tulow.rotation.x * 0.7;  // głowa patrzy przed siebie
    this.glowa.rotation.y = 0.9 - 0.5 * this.wPchaniu;    // patrzy w stronę jazdy (przód deski)

    // ----- Ręce -----
    const rozlozenie = 0.25 + 0.5 * kuc + (stan.naZiemi ? 0 : 0.5) + Math.abs(this.skret) * 0.3;
    const machanie = Math.sin(this.fazaPchania) * 0.6 * this.wPchaniu;
    for (const r of this.rece) {
      r.bark.rotation.z = r.strona * rozlozenie;
      r.bark.rotation.x = -0.15 + machanie * r.strona;
      r.lokiec.rotation.x = -0.35 - 0.3 * kuc;
    }

    // ----- Stopy -----
    const przednia = this.nogi[0].stopa;
    const tylna = this.nogi[1].stopa;
    przednia.set(STOPA_X - 0.05 * this.wPchaniu, 0.04, 0);
    tylna.set(-STOPA_X, 0.04, 0);
    if (this.wPchaniu > 0.01) {
      // Tylna noga schodzi z deski i odpycha się od ziemi obok niej
      const f = this.fazaPchania % (Math.PI * 2);
      let px, py;
      if (f < Math.PI) {             // stopa na ziemi, sunie do tyłu
        const t = f / Math.PI;
        px = 0.05 - 0.6 * t;
        py = -BLAT + 0.04;
      } else {                        // stopa w górze, wraca do przodu
        const t = (f - Math.PI) / Math.PI;
        px = -0.55 + 0.6 * t;
        py = -BLAT + 0.04 + Math.sin(t * Math.PI) * 0.16;
      }
      _p.set(px, py, 0.24);
      tylna.lerp(_p, this.wPchaniu);
    }

    // ----- Deska: wybicie przy ollie (nos w górę), stopy razem z deską -----
    const t = stan.czasOdOllie;
    const pochyl = t < 0.35 ? -0.5 * Math.sin(Math.min(1, t / 0.35) * Math.PI) : 0;
    this.deska.rotation.x = pochyl;
    if (pochyl !== 0) {
      const c = Math.cos(pochyl);
      const sn = Math.sin(pochyl);
      for (const n of this.nogi) {
        // Obrót punktu stopy wokół osi deski (oś deski = X postaci, środek obrotu pod blatem)
        const yb = n.stopa.y + BLAT;
        const zb = n.stopa.x;
        n.stopa.x = yb * sn + zb * c;
        n.stopa.y = yb * c - zb * sn - BLAT;
      }
    }

    for (const n of this.nogi) this._ustawNoge(n);

    // ----- Przechył w zakręcie -----
    this.przechyl.rotation.z = this.skret * Math.min(1, Math.abs(stan.predkosc) / 8) * 0.3;

    // ----- Wywrotka -----
    this._wywrotka(stan.wywrotka);
  }

  // Dwie kości (udo + łydka) między biodrem a stopą; kolano wypycha się w stronę klatki
  _ustawNoge(n) {
    const biodro = _a.set(BIODRO_X * n.strona, 0, 0);
    biodro.applyEuler(this.biodra.rotation).add(this.biodra.position);
    const stopa = n.stopa;
    _d.subVectors(stopa, biodro);
    let dl = _d.length();
    const maks = (UDO + LYDKA) * 0.999;
    if (dl > maks) {
      _d.multiplyScalar(maks / dl);
      dl = maks;
    }
    const kier = _b.copy(_d).normalize();
    const cosA = (UDO * UDO + dl * dl - LYDKA * LYDKA) / (2 * UDO * dl);
    const alfa = Math.acos(Math.max(-1, Math.min(1, cosA)));
    // Kierunek zgięcia: część "przodu kolana" prostopadła do nogi
    _k.copy(PRZOD_KOLANA).addScaledVector(kier, -PRZOD_KOLANA.dot(kier)).normalize();
    const kolano = _p.copy(biodro)
      .addScaledVector(kier, UDO * Math.cos(alfa))
      .addScaledVector(_k, UDO * Math.sin(alfa));

    n.udo.position.copy(biodro);
    n.udo.quaternion.setFromUnitVectors(DOL, _k.subVectors(kolano, biodro).normalize());
    n.lydka.position.copy(kolano);
    _k.copy(biodro).add(_d);  // koniec nogi (stopa po ewentualnym skróceniu)
    n.lydka.quaternion.setFromUnitVectors(DOL, _d.subVectors(_k, kolano).normalize());
    n.but.position.set(_k.x, _k.y - 0.0, _k.z + 0.04);
  }

  // t = czas od początku wywrotki (s), albo < 0 gdy jej nie ma
  _wywrotka(t) {
    if (t < 0) {
      this.upadek.rotation.set(0, 0, 0);
      this.upadek.position.y = BLAT;
      this.deska.position.set(0, 0, 0);
      this.deska.rotation.y = 0;
      this.deska.rotation.z = 0;
      return;
    }
    // Upadek (0–0,3 s), leżenie, wstawanie (1,1–1,5 s)
    const upadl = gladko(0, 0.3, t) * (1 - gladko(1.1, 1.5, t));
    this.upadek.rotation.z = 1.4 * upadl;            // przewraca się do przodu (w stronę klatki)
    this.upadek.rotation.x = 0.4 * upadl;
    this.upadek.position.y = BLAT - 0.12 * upadl;
    // Deska odjeżdża dalej i obraca się
    const deska = gladko(0, 0.6, t) * (1 - gladko(1.1, 1.5, t));
    this.deska.position.set(0.3 * deska, 0, 1.6 * deska);
    this.deska.rotation.y = 1.3 * deska;
    this.deska.rotation.z = Math.PI * gladko(0, 0.45, t) * (1 - gladko(1.1, 1.5, t));
    // Ręce do przodu, żeby się podeprzeć
    for (const r of this.rece) r.bark.rotation.x = -0.15 - 1.4 * upadl;
  }
}

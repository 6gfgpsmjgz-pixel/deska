// ============================================================
//  SKATER: prosty model z klocków + animacje liczone w kodzie
// ============================================================
//  Skater stoi bokiem na desce (lewa noga z przodu). Nogi i ręce
//  ustawiane są co klatkę tak, żeby stopy stały na desce (także gdy
//  deska się przechyla), a przy grabach dłoń łapała deskę.
//  Animacje: jazda, odpychanie nogą, kucanie, lot, lądowanie,
//  hamowanie, wybicie deski przy ollie, flipy, graby i wywrotka.
//
//  Układ grupy: +Z = przód deski, +Y = góra, +X = lewa strona deski.

import * as THREE from 'three';

const UDO = 0.45;
const LYDKA = 0.45;
const RAMIE = 0.31;
const PRZEDRAMIE = 0.31;
const STOPA_X = 0.27;        // odległość stóp od środka deski (wzdłuż deski)
const BIODRO_X = 0.1;        // rozstaw bioder
const BLAT = 0.21;           // wysokość wierzchu deski nad ziemią
const SRODEK_DESKI = 0.17;   // środek grubości deski: oś obrotu przy flipach

// Punkty na desce w jej własnym układzie (+Z = nos, +X = lewa strona, 0 = środek deski).
// Skater patrzy w prawą stronę deski (−X), więc tam są jego palce.
const PUNKTY_DESKI = {
  nos: [0, 0.03, 0.6],
  ogon: [0, 0.03, -0.6],
  palce: [-0.31, 0, 0.02],
  palcePrzod: [-0.31, 0, 0.3],
  palceTyl: [-0.31, 0, -0.28],
};
const STOPA_NA_DESCE_Y = 0.075;   // środek buta nad środkiem deski

const SKORA = '#f1c27d';
const SPODNIE = '#2d3142';
const BUTY = '#f2f2f2';

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _k = new THREE.Vector3();
const _d = new THREE.Vector3();
const _p = new THREE.Vector3();
const _u1 = new THREE.Vector3();
const _u2 = new THREE.Vector3();
const _ox = new THREE.Vector3();
const _oy = new THREE.Vector3();
const _oz = new THREE.Vector3();
const _cel = new THREE.Vector3();
const _mB = new THREE.Matrix4();
const _mT = new THREE.Matrix4();
const _qIK = new THREE.Quaternion();
const _q1 = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const OS_X = new THREE.Vector3(1, 0, 0);
const OS_Y = new THREE.Vector3(0, 1, 0);
const OS_Z = new THREE.Vector3(0, 0, 1);
const DOL = new THREE.Vector3(0, -1, 0);
const PRZOD_KOLANA = new THREE.Vector3(0, 0, 1); // kolana zginają się w stronę klatki piersiowej

function gladko(a, b, t) {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
}

const ogranicz = (x) => Math.max(-1, Math.min(1, x));

// Zaokrąglona kość (kapsułka), która "wisi" od punktu zaczepienia w dół: udo, łydka, ramię
function kosc(szer, dl, material) {
  const r = szer / 2;
  const geo = new THREE.CapsuleGeometry(r, Math.max(0.01, dl - szer), 4, 8);
  geo.translate(0, -dl / 2, 0);
  return new THREE.Mesh(geo, material);
}

// Kula przeskalowana do owalu
function owal(sx, sy, sz, material, segmenty = 12) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.5, segmenty, Math.round(segmenty * 0.7)), material);
  m.scale.set(sx, sy, sz);
  return m;
}

// Pozy wolnej ręki przy grabach: [obrót w przód/tył, odchylenie w bok, zgięcie łokcia]
const POZY_REKI = {
  gora: [-0.2, 2.5, -0.3],
  bok: [0.3, 1.5, -0.2],
  przod: [-1.4, 0.3, -0.3],
};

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

    // ---------- Deska (oś obrotu w środku deski) ----------
    this.deska = new THREE.Group();
    this.deska.position.y = SRODEK_DESKI;
    // Blat z zaokrąglonym nosem i ogonem
    const ksztalt = new THREE.Shape();
    const pw = 0.31;
    const pd = 0.85 - pw;
    ksztalt.moveTo(-pw, -pd);
    ksztalt.lineTo(-pw, pd);
    ksztalt.absarc(0, pd, pw, Math.PI, 0, true);
    ksztalt.lineTo(pw, -pd);
    ksztalt.absarc(0, -pd, pw, 0, Math.PI, true);
    const geoBlat = new THREE.ExtrudeGeometry(ksztalt, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 10 });
    geoBlat.rotateX(Math.PI / 2);
    geoBlat.translate(0, 0.025, 0);
    const blat = new THREE.Mesh(geoBlat, matDeska);
    const pasek = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.012, 1.3), matKolor);
    pasek.position.y = 0.04;
    // Osie (trucki) i okrągłe kółka
    const matMetal = mat('#9aa3ad');
    const geoOs = new THREE.CylinderGeometry(0.025, 0.025, 0.56, 6);
    geoOs.rotateZ(Math.PI / 2);
    const geoKolko = new THREE.CylinderGeometry(0.07, 0.07, 0.07, 12);
    geoKolko.rotateZ(Math.PI / 2);
    const kolka = new THREE.InstancedMesh(geoKolko, mat('#f2efe6'), 4);
    const m = new THREE.Matrix4();
    let i = 0;
    for (const z of [-0.55, 0.55]) {
      const os = new THREE.Mesh(geoOs, matMetal);
      os.position.set(0, -0.1, z);
      const wieszak = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.08), matMetal);
      wieszak.position.set(0, -0.055, z);
      this.deska.add(os, wieszak);
      for (const x of [-0.24, 0.24]) kolka.setMatrixAt(i++, m.makeTranslation(x, -0.1, z));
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
    const miednica = owal(0.36, 0.2, 0.24, matSpodnie);
    miednica.position.y = 0.02;
    this.biodra.add(miednica);

    this.tulow = new THREE.Group();
    this.tulow.position.y = 0.08;
    this.biodra.add(this.tulow);
    // Tułów: owalny, szerszy w ramionach; bluza z kapturem na plecach
    const geoKlatka = new THREE.CylinderGeometry(0.2, 0.16, 0.48, 12, 1);
    const klatka = new THREE.Mesh(geoKlatka, matKolor);
    klatka.scale.z = 0.62;
    klatka.position.y = 0.25;
    const barki = owal(0.46, 0.16, 0.25, matKolor);
    barki.position.y = 0.46;
    const kaptur = owal(0.22, 0.1, 0.1, matCiemny, 8);
    kaptur.position.set(0, 0.5, -0.11);
    this.tulow.add(klatka, barki, kaptur);

    // Głowa z czapką z daszkiem
    this.glowa = new THREE.Group();
    this.glowa.position.y = 0.52;
    this.tulow.add(this.glowa);
    const szyja = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.1, 8), matSkora);
    szyja.position.y = 0.03;
    const glowa = owal(0.22, 0.26, 0.23, matSkora, 14);
    glowa.position.y = 0.18;
    const nos = owal(0.04, 0.05, 0.05, matSkora, 6);
    nos.position.set(0, 0.17, 0.115);
    const ucho = owal(0.03, 0.06, 0.05, matSkora, 6);
    ucho.position.set(0.11, 0.18, 0);
    const ucho2 = ucho.clone();
    ucho2.position.x = -0.11;
    const matOko = mat('#1d2233');
    const oko = owal(0.03, 0.035, 0.02, matOko, 6);
    oko.position.set(0.045, 0.21, 0.106);
    const oko2 = oko.clone();
    oko2.position.x = -0.045;
    // Czapka z daszkiem: półkula + płaski daszek
    const czapka = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), matCiemny);
    czapka.scale.set(1, 0.8, 1.02);
    czapka.position.y = 0.235;
    const daszek = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.018, 12, 1, false, -Math.PI / 2, Math.PI), matCiemny);
    daszek.scale.set(1.05, 1, 1.1);
    daszek.position.set(0, 0.245, 0.08);
    this.glowa.add(szyja, glowa, nos, ucho, ucho2, oko, oko2, czapka, daszek);

    // Ręce: [przednia (strona nosa deski), tylna]
    this.rece = [1, -1].map((strona) => {
      const bark = new THREE.Group();
      bark.position.set(0.25 * strona, 0.46, 0);
      const ramie = kosc(0.115, RAMIE, matKolor);
      const lokiec = new THREE.Group();
      lokiec.position.y = -RAMIE;
      const przedramie = kosc(0.085, PRZEDRAMIE - 0.04, matSkora);
      const dlon = owal(0.085, 0.1, 0.07, matSkora, 8);
      dlon.position.y = -PRZEDRAMIE;
      lokiec.add(przedramie, dlon);
      bark.add(ramie, lokiec);
      this.tulow.add(bark);
      return { bark, lokiec, strona, nazwa: strona > 0 ? 'przednia' : 'tylna' };
    });

    // Nogi: kości ustawiane co klatkę tak, żeby stopy stały na desce
    this.nogi = [1, -1].map((strona) => {
      const udo = kosc(0.165, UDO, matSpodnie);
      const lydka = kosc(0.145, LYDKA, matSpodnie);
      const geoBut = new THREE.CapsuleGeometry(0.06, 0.16, 3, 8);
      geoBut.rotateX(Math.PI / 2);
      geoBut.scale(1.05, 0.75, 1);
      const but = new THREE.Mesh(geoBut, matButy);
      this.postac.add(udo, lydka, but);
      return { udo, lydka, but, strona, stopa: new THREE.Vector3(STOPA_X * strona, 0.04, 0) };
    });

    // Stan animacji (wygładzany)
    this.kuc = 0.1;
    this.wPchaniu = 0;
    this.wSprintu = 0;
    this.fazaPchania = 0;
    this.skret = 0;
    this.wGrabu = 0;
    this.ostatniGrab = null;
  }

  // stan: { naZiemi, predkosc, ladowanie (0..1), pcha, sprint, hamuje, skret (-1..1),
  //         czasOdOllie, czasOdLadowania, wywrotka (s od początku albo -1),
  //         flip (definicja albo null), postepFlipa (0..1), grab (definicja albo null) }
  aktualizuj(dt, stan) {
    const w = (tempo) => Math.min(1, dt * tempo);
    const wywrotka = stan.wywrotka >= 0;

    // ----- Grab: płynne wejście i wyjście -----
    if (stan.grab) this.ostatniGrab = stan.grab;
    this.wGrabu += ((stan.grab ? 1 : 0) - this.wGrabu) * w(stan.grab ? 16 : 12);
    const grab = this.wGrabu > 0.01 && !wywrotka ? this.ostatniGrab : null;
    const wg = grab ? this.wGrabu : 0;
    const flip = wywrotka ? null : stan.flip;
    const pf = flip ? stan.postepFlipa : 0;

    // ----- Kucanie -----
    let celKuc = 0.12 + Math.min(1, Math.abs(stan.predkosc) / 15) * 0.08;
    if (stan.ladowanie > 0) celKuc = Math.max(celKuc, 0.25 + 0.5 * stan.ladowanie);
    if (!stan.naZiemi) celKuc = Math.max(celKuc, 0.5);
    if (stan.czasOdLadowania < 0.3) celKuc = Math.max(celKuc, 0.65 * (1 - stan.czasOdLadowania / 0.3));
    if (flip) celKuc = Math.max(celKuc, 0.9);
    if (grab) celKuc = celKuc + ((grab.kuc || 1.5) - celKuc) * wg;
    this.kuc += (celKuc - this.kuc) * w(grab || flip ? 16 : stan.naZiemi ? 14 : 8);

    // ----- Odpychanie nogą -----
    // Ze speedem (RT) noga pracuje szybciej, a skater bardziej się pochyla
    this.wPchaniu += ((stan.pcha ? 1 : 0) - this.wPchaniu) * w(stan.sprint ? 10 : 6);
    this.wSprintu += ((stan.sprint ? 1 : 0) - this.wSprintu) * w(5);
    if (this.wPchaniu > 0.01) this.fazaPchania += dt * Math.PI * 2 * (1.15 + 0.85 * this.wSprintu);
    else this.fazaPchania = 0;

    this.skret += (stan.skret - this.skret) * w(8);

    // ----- Biodra i tułów -----
    const kuc = this.kuc;
    const biodraY = 0.84 - 0.36 * kuc - 0.06 * this.wPchaniu;
    const biodraX = stan.hamuje ? -0.07 : 0;
    this.biodra.position.set(biodraX, biodraY, 0);
    this.biodra.rotation.set(0, 0.55 * this.wPchaniu, 0);  // przy odpychaniu przodem do jazdy
    this.tulow.rotation.set(0.12 + 0.45 * kuc + 0.15 * this.wPchaniu + 0.15 * this.wSprintu + 0.2 * wg, 0, -this.skret * 0.15);
    this.glowa.rotation.set(-this.tulow.rotation.x * 0.7, 0.9 - 0.5 * this.wPchaniu, 0); // patrzy w stronę jazdy

    // ----- Ręce (zwykła poza) -----
    const rozlozenie = 0.25 + 0.5 * Math.min(1, kuc) + (stan.naZiemi ? 0 : 0.5) + Math.abs(this.skret) * 0.3 + (flip ? 0.4 : 0);
    const machanie = Math.sin(this.fazaPchania) * 0.6 * this.wPchaniu;
    for (const r of this.rece) {
      let rx = -0.15 + machanie * r.strona;
      let rz = r.strona * rozlozenie;
      let lok = -0.35 - 0.3 * Math.min(1, kuc);
      // Wolna ręka przy grabie
      if (grab && !grab.rece[r.nazwa] && grab.wolna) {
        const [px, pz, pl] = POZY_REKI[grab.wolna];
        rx += (px - rx) * wg;
        rz += (pz * r.strona - rz) * wg;
        lok += (pl - lok) * wg;
      }
      r.bark.rotation.set(rx, 0, rz);
      r.lokiec.rotation.set(lok, 0, 0);
    }

    // ----- Deska -----
    const deska = this.deska;
    deska.position.set(0, SRODEK_DESKI, 0);
    if (flip) {
      // Flip: deska kręci się pod nogami i lekko podskakuje między stopami
      const e = gladko(0, 1, pf);
      const k = Math.PI * 2 * e;
      _q1.setFromAxisAngle(OS_Y, k * flip.yaw);
      _q2.setFromAxisAngle(OS_X, k * flip.pitch);
      _q1.multiply(_q2);
      _q2.setFromAxisAngle(OS_Z, k * flip.roll);
      deska.quaternion.copy(_q1.multiply(_q2));
      deska.position.y = SRODEK_DESKI + 0.2 * Math.sin(Math.PI * pf);
    } else {
      // Wybicie przy ollie (nos w górę) + przechylenie deski do grabu
      const t = stan.czasOdOllie;
      const pop = t < 0.35 ? -0.5 * Math.sin(Math.min(1, t / 0.35) * Math.PI) : 0;
      deska.rotation.set(pop + (grab ? (grab.pitch || 0) * wg : 0), 0, grab ? (grab.roll || 0) * wg : 0);
    }
    deska.updateMatrix();

    // ----- Stopy -----
    const przednia = this.nogi[0].stopa;
    const tylna = this.nogi[1].stopa;
    if (wywrotka) {
      przednia.set(STOPA_X, 0.04, 0);
      tylna.set(-STOPA_X, 0.04, 0);
    } else {
      // Stopy przyklejone do deski (idą za nią, gdy się przechyla)
      this._zDeski(0, STOPA_NA_DESCE_Y, STOPA_X - 0.05 * this.wPchaniu, przednia);
      this._zDeski(0, STOPA_NA_DESCE_Y, -STOPA_X, tylna);
      if (flip) {
        // W trakcie flipa stopy odrywają się od deski (kolana pod brodę) i wracają na koniec
        const wStop = gladko(0, 0.12, pf) * (1 - gladko(0.85, 1, pf));
        przednia.lerp(_p.set(0.24, 0.3, 0.05), wStop);
        tylna.lerp(_p.set(-0.24, 0.3, 0.05), wStop);
      }
    }
    if (this.wPchaniu > 0.01 && !wywrotka) {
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
    for (const n of this.nogi) this._ustawNoge(n);

    // ----- Dłonie łapiące deskę przy grabie -----
    if (grab && wg > 0.01) {
      this.biodra.updateMatrix();
      this.tulow.updateMatrix();
      _mT.multiplyMatrices(this.biodra.matrix, this.tulow.matrix).invert();   // postać → tułów
      for (const r of this.rece) {
        const punkt = grab.rece[r.nazwa];
        if (!punkt) continue;
        const [x, y, z] = PUNKTY_DESKI[punkt];
        this._zDeski(x, y, z, _cel).applyMatrix4(_mT);
        this._rekaIK(r, _cel, wg);
      }
    }

    // ----- Przechył w zakręcie -----
    this.przechyl.rotation.z = this.skret * Math.min(1, Math.abs(stan.predkosc) / 8) * 0.3;

    // ----- Wywrotka -----
    this._wywrotka(stan.wywrotka);
  }

  // Punkt z układu deski → układ postaci
  _zDeski(x, y, z, wyn) {
    wyn.set(x, y, z).applyMatrix4(this.deska.matrix);   // → układ grupy "przechyl"
    const ux = wyn.x;
    const uy = wyn.y - BLAT;                              // → układ "upadek"
    const uz = wyn.z;
    return wyn.set(uz, uy, -ux);                          // → postać (obrócona o −90°)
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
    const alfa = Math.acos(ogranicz(cosA));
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
    n.but.position.set(_k.x, _k.y, _k.z + 0.04);
  }

  // Ręka sięga do punktu `cel` (w układzie tułowia); waga 0..1 miesza z obecną pozą
  _rekaIK(r, cel, waga) {
    const S = r.bark.position;
    _d.subVectors(cel, S);
    let dl = _d.length();
    const maks = (RAMIE + PRZEDRAMIE) * 0.999;
    if (dl > maks) {
      _d.multiplyScalar(maks / dl);
      dl = maks;
    }
    if (dl < 0.05) return;
    const kier = _b.copy(_d).normalize();
    const alfa = Math.acos(ogranicz((RAMIE * RAMIE + dl * dl - PRZEDRAMIE * PRZEDRAMIE) / (2 * RAMIE * dl)));
    // Łokieć wypychany do tyłu i na zewnątrz
    _k.set(r.strona * 0.5, -0.2, -1).normalize();
    _k.addScaledVector(kier, -_k.dot(kier)).normalize();
    const u1 = _u1.copy(kier).multiplyScalar(Math.cos(alfa)).addScaledVector(_k, Math.sin(alfa));
    const u2 = _u2.copy(_d).addScaledVector(u1, -RAMIE).normalize();
    const cosB = ogranicz(u1.dot(u2));
    // Układ barku: oś −Y wzdłuż ramienia, przedramię odchyla się w stronę +Z
    const osY = _oy.copy(u1).negate();
    const osZ = _oz.copy(u2).addScaledVector(u1, -cosB);
    if (osZ.lengthSq() < 1e-6) osZ.copy(_k);
    osZ.normalize();
    const osX = _ox.crossVectors(osY, osZ);
    _mB.makeBasis(osX, osY, osZ);
    _qIK.setFromRotationMatrix(_mB);
    r.bark.quaternion.slerp(_qIK, waga);
    r.lokiec.rotation.x += (-Math.acos(cosB) - r.lokiec.rotation.x) * waga;
  }

  // t = czas od początku wywrotki (s), albo < 0 gdy jej nie ma
  _wywrotka(t) {
    if (t < 0) {
      this.upadek.rotation.set(0, 0, 0);
      this.upadek.position.y = BLAT;
      return;
    }
    // Upadek (0–0,3 s), leżenie, wstawanie (1,1–1,5 s)
    const upadl = gladko(0, 0.3, t) * (1 - gladko(1.1, 1.5, t));
    this.upadek.rotation.z = 1.4 * upadl;            // przewraca się do przodu (w stronę klatki)
    this.upadek.rotation.x = 0.4 * upadl;
    this.upadek.position.y = BLAT - 0.12 * upadl;
    // Deska odjeżdża dalej i obraca się
    const d = gladko(0, 0.6, t) * (1 - gladko(1.1, 1.5, t));
    this.deska.position.set(0.3 * d, SRODEK_DESKI, 1.6 * d);
    this.deska.rotation.set(0, 1.3 * d, Math.PI * gladko(0, 0.45, t) * (1 - gladko(1.1, 1.5, t)));
    // Ręce do przodu, żeby się podeprzeć
    for (const r of this.rece) r.bark.rotation.x = -0.15 - 1.4 * upadl;
  }
}

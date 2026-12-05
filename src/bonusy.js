// ============================================================
//  NAPOJE DO ZBIERANIA (bonusy)
// ============================================================
//  Kilka puszek w parku i w mieście (celowo niedużo). Przejazd przez puszkę
//  daje bonus: SKOK (zielona) = wyższe skoki przez minutę, TURBO (pomarańczowa)
//  = speed bez zużywania paska przez 30 s. Zebrana puszka wraca po 45 s.
//  Nad każdą puszką świeci słup światła, żeby było ją widać z daleka.

import * as THREE from 'three';

export const RODZAJE = {
  skok: { nazwa: 'SUPER SKOK', krotko: 'SKOK', opis: 'wyższe skoki przez minutę', czas: 60, kolor: '#2fd65a' },
  speed: { nazwa: 'TURBO', krotko: 'TURBO', opis: 'speed bez końca przez 30 s', czas: 30, kolor: '#ff8a1f' },
};
const ODNOWA = 45;     // s, po których zebrana puszka znowu się pojawia
const ZASIEG = 1.7;    // m: tak blisko trzeba przejechać (licząc też wysokość)

export class Bonusy {
  // miejsca: [[rodzaj, x, z, wysokość podłoża], ...]
  constructor(scena, miejsca) {
    this.lista = [];
    this.czas = 0;
    const metal = new THREE.MeshLambertMaterial({ color: '#d9dde2' });
    const bialy = new THREE.MeshLambertMaterial({ color: '#ffffff' });
    const cialoGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.62, 16);
    const pasekGeo = new THREE.CylinderGeometry(0.245, 0.245, 0.16, 16);
    const wieczkoGeo = new THREE.CylinderGeometry(0.2, 0.24, 0.06, 16);
    const slupGeo = new THREE.CylinderGeometry(0.6, 0.6, 14, 12, 1, true);
    const kragGeo = new THREE.RingGeometry(0.7, 1.0, 24);
    for (const [rodzaj, x, z, y0] of miejsca) {
      const def = RODZAJE[rodzaj];
      const puszka = new THREE.Group();
      const cialo = new THREE.Mesh(cialoGeo, new THREE.MeshLambertMaterial({ color: def.kolor, emissive: def.kolor, emissiveIntensity: 0.35 }));
      const pasek = new THREE.Mesh(pasekGeo, bialy);
      const gora = new THREE.Mesh(wieczkoGeo, metal);
      gora.position.y = 0.34;
      const dol = new THREE.Mesh(wieczkoGeo, metal);
      dol.position.y = -0.34;
      dol.rotation.x = Math.PI;
      puszka.add(cialo, pasek, gora, dol);
      puszka.rotation.z = 0.35;
      const slup = new THREE.Mesh(slupGeo, new THREE.MeshBasicMaterial({
        color: def.kolor, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide, fog: false,
      }));
      slup.position.y = 7;
      const krag = new THREE.Mesh(kragGeo, new THREE.MeshBasicMaterial({
        color: def.kolor, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide,
      }));
      krag.rotation.x = -Math.PI / 2;
      krag.position.y = 0.04;
      const grupa = new THREE.Group();
      grupa.add(puszka, slup, krag);
      grupa.position.set(x, y0, z);
      scena.add(grupa);
      this.lista.push({ rodzaj, def, x, y: y0 + 1, z, grupa, puszka, odnowa: 0, faza: this.lista.length * 1.7 });
    }
  }

  aktualizuj(dt, gracze) {
    this.czas += dt;
    for (const b of this.lista) {
      if (b.odnowa > 0) {
        b.odnowa -= dt;
        if (b.odnowa <= 0) b.grupa.visible = true;
        continue;
      }
      b.puszka.rotation.y += dt * 2.2;
      b.puszka.position.y = 1 + Math.sin(this.czas * 2.5 + b.faza) * 0.15;
      for (const g of gracze) {
        const p = g.pozycja;
        const dy = p.y + 0.8 - b.y;   // środek skatera
        if (g.wywrotka <= 0 && (p.x - b.x) ** 2 + (p.z - b.z) ** 2 + dy * dy < ZASIEG * ZASIEG) {
          g.dajBonus(b.rodzaj, b.def.czas);
          b.odnowa = ODNOWA;
          b.grupa.visible = false;
          break;
        }
      }
    }
  }
}

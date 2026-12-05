// ============================================================
//  ŚWIAT: plac testowy na etap 1
// ============================================================
//  Betonowy plac otoczony murkiem, kilka kontenerów i filarów
//  (żeby było widać, że się jedzie), drzewa dookoła.
//  W etapie 6 zastąpi go prawdziwy skatepark.

import * as THREE from 'three';

export const ROZMIAR_ARENY = 90; // odległość od środka do murku (metry)

// Bloki, w które można uderzyć albo na nie wskoczyć:
// [x, z, szerokość (oś X), długość (oś Z), wysokość, kolor]
const BLOKI = [
  [0, 30, 12, 6, 0.9, '#c9ccd3'],     // niski funbox, da się na niego wskoczyć
  [-40, -35, 14, 5, 3, '#d9534f'],    // kontenery
  [45, -20, 5, 14, 3, '#3a9d5d'],
  [-50, 40, 5, 14, 3, '#2f6fd6'],
  [35, 50, 14, 5, 3, '#f0ad4e'],
  [-15, -55, 3, 3, 5, '#8e8e99'],     // filary
  [20, -60, 3, 3, 5, '#8e8e99'],
  [60, 15, 3, 3, 5, '#8e8e99'],
  [-65, -5, 3, 3, 5, '#8e8e99'],
];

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
    this.scena.fog = new THREE.Fog(niebo, 80, 260);

    // Prostokąty kolizji: { x, z, hx, hz, wys }
    this.bloki = [];

    this._swiatla();
    this._ziemia(anizotropia);
    this._murek();
    this._bloki();
    this._drzewa();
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

    // Trawa dookoła placu
    const trawa = new THREE.Mesh(
      new THREE.PlaneGeometry(900, 900),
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

  _bloki() {
    const szescian = new THREE.BoxGeometry(1, 1, 1);
    const materialy = new Map();
    for (const [x, z, sx, sz, wys, kolor] of BLOKI) {
      if (!materialy.has(kolor)) materialy.set(kolor, new THREE.MeshLambertMaterial({ color: kolor }));
      const m = new THREE.Mesh(szescian, materialy.get(kolor));
      m.scale.set(sx, wys, sz);
      m.position.set(x, wys / 2, z);
      this.scena.add(m);
      this.bloki.push({ x, z, hx: sx / 2, hz: sz / 2, wys });
    }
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

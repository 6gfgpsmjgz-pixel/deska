// ============================================================
//  ŚWIAT: skatepark „Betonowy Ogród” w środku miasta
// ============================================================
//  Park 250 × 250 m otoczony niskim murkiem z czterema bramami.
//  Środek: funbox, kickery i duży quarter pipe. Lewa strona: halfpipe,
//  Skocznia przez przerwę i Okrągła Misa. Prawa: bank, basen, schody
//  i Rondo (okrągły wał). Tył: piramida i Ściana (ok. 4,5 m).
//  Za murkiem miasto (src/miasto.js): obwodnica z czterema rondami,
//  auta, drzewa i kamienice z graffiti. Świat kończy się na ±175 m.

import * as THREE from 'three';
import { kicker, quarterPipe, funbox, bank, skrzynia, skocznia, ladowanie, schody, fale, ElementOkragly, ElementTor, gladkieNormalne, polaczCzesci } from './teren.js';
import { zbudujMiasto, lawka, Sciany, PARK, GRANICA, PRZEJSCIE, PRZEJSCIE_KONIEC } from './miasto.js';
import { ElementTrasa } from './trasa.js';
import { STREFA } from './wyscig.js';
import { Porecz, krawedzieSkrzyn } from './poreczy.js';
import { Bonusy } from './bonusy.js';
import { losowe, teksturaSzumu, teksturaBetonu, teksturaDrewna, teksturaChodnika, teksturaGraffiti, uvGraffiti, teksturaNieba, teksturaNapisu } from './tekstury.js';

export const ROZMIAR_ARENY = GRANICA; // od środka do granicy świata (metry)
const KOLOR_MGLY = '#b4d9f2';

const PI = Math.PI;

// Donice z drzewami: przeszkody, a przy okazji park wygląda bardziej naturalnie
const DONICE = [[-20, 20], [25, 58], [-25, 62], [46, -4], [-55, -19], [-100, 0], [100, 40],
  [60, 98], [-60, 100], [100, -100], [-100, -100], [0, -105], [-90, 75], [90, -45], [35, 75]];

// Profil okrągłej misy: płaskie dno do promienia "dno", łuk i podest
function profilMisy(dno, promien, maksKat, podest) {
  const p = [[dno, 0]];
  const a = (maksKat * PI) / 180;
  for (let i = 1; i <= 12; i++) p.push([dno + promien * Math.sin((a * i) / 12), promien * (1 - Math.cos((a * i) / 12))]);
  const [r, h] = p[p.length - 1];
  p.push([r + podest, h]);
  return p;
}

// Układ placu. Okolica startu (x od -30 do 30, z od -30 do 0) zostaje płaska.
function zbudujElementy(czesci) {
  const lista = [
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
    // Zachód: Wulkan (duża piramida), długi quarter pipe z kickerem przed nim
    funbox({ x: -108, z: 31, szer: 6, najazd: 6, blat: 6, wysokosc: 1.8, kolor: '#c9b48a' }),
    funbox({ x: -117, z: 40, kat: PI / 2, szer: 6, najazd: 6, blat: 6, wysokosc: 1.8, kolor: '#c9b48a' }),
    quarterPipe({ x: -112, z: -40, kat: -PI / 2, szer: 40, promien: 3.5, maksKat: 78 }),
    kicker({ x: -100, z: -40, kat: -PI / 2, szer: 3, kolor: '#b98a5a' }),
    // ===== Okrągłe przeszkody =====
    // Okrągła Misa (lewy tył): okrągły basen z wjazdem od strony środka parku
    new ElementOkragly({ x: -65, z: 75, profil: profilMisy(6, 3.5, 75, 2.2), kolor: '#9fb6c2', otwarcie: [Math.atan2(65, -75), 1.1], coping: true }),
    // Rondo: okrągły wał dookoła donicy z drzewem
    new ElementOkragly({ x: 35, z: 75, profil: [[3, 0], [5.2, 1.1], [6.8, 1.1], [9, 0]], kolor: '#c8b9a6' }),
    // Donice z drzewami (drzewa dodaje _dekoracje)
    ...DONICE.map(([x, z]) => skrzynia({ x, z, szer: 3, dlugosc: 3, wysokosc: 0.6, kolor: '#9a9a94' })),

    // ===== Pas przy murku (park powiększony o 25 m z każdej strony) =====
    // Północ: halfpipe 3,3 m, długi ledge i rurka (barierka w BARIERKI)
    quarterPipe({ x: 37, z: 137, kat: -PI / 2, szer: 14, promien: 4, maksKat: 80, podest: 2.5, kolor: '#a9b4c0' }),
    quarterPipe({ x: 44, z: 137, kat: PI / 2, szer: 14, promien: 4, maksKat: 80, podest: 2.5, kolor: '#a9b4c0' }),
    skrzynia({ x: 80, z: 137, kat: PI / 2, szer: 1.4, dlugosc: 14, wysokosc: 0.5, kolor: '#9c9a94' }),
    // Wschód: schody z poręczą i dwa ledge'e
    schody({ x: 135, z: -70, kat: 0, szer: 10, najazd: 6, wysokosc: 1.8, podest: 5, stopnie: 5, glebokoscStopnia: 0.7 }),
    skrzynia({ x: 134, z: -20, kat: 0, szer: 1.2, dlugosc: 14, wysokosc: 0.45, kolor: '#9c9a94' }),
    skrzynia({ x: 134, z: 25, kat: 0, szer: 1.2, dlugosc: 14, wysokosc: 0.7, kolor: '#8f8d87' }),
    // Południe: Kocioł (głęboka okrągła misa z wjazdem od parku) i linia dwóch skoków
    new ElementOkragly({ x: -30, z: -136, profil: profilMisy(4.5, 4, 80, 2), kolor: '#8fb0c4', otwarcie: [0, 1.0], coping: true }),
    ...[30, 78].flatMap((x) => [
      skocznia({ x, z: -136, kat: PI / 2, szer: 8, najazd: 14, wysokosc: 2.6, podest: 3, wybicie: 1.8, wysWybicia: 0.9, kolor: '#b98a5a' }),
      ladowanie({ x: x + 25.8, z: -136, kat: PI / 2, szer: 8, wysokosc: 2.4, podest: 2, zjazd: 12, kolor: '#b98a5a' }),
    ]),
    // Zachód: wysoki bank (3 m) i kicker przed ledge'em
    bank({ x: -127, z: -40, kat: -PI / 2, szer: 30, dlugosc: 6, wysokosc: 3, podest: 2 }),
    kicker({ x: -132, z: 28, kat: 0, szer: 3, kolor: '#b98a5a' }),
    skrzynia({ x: -132, z: 40, kat: 0, szer: 1.2, dlugosc: 12, wysokosc: 0.6, kolor: '#9c9a94' }),
  ];
  // Ławki do przeskakiwania (ollie)
  for (const [x, z] of [[-25, -40], [28, -55], [60, -100], [70, -106], [80, -100]]) lawka(czesci, lista, x, z, 0);
  // Ziemia w donicach
  for (const [x, z] of DONICE) {
    const g = new THREE.BoxGeometry(2.5, 0.04, 2.5);
    g.translate(x, 0.61, z);
    czesci.push({ geo: g, rodzaj: 'gladki', kolor: '#5b4636' });
  }
  return lista;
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

// Barierki w parku: [kolor, punkty [x, y górnej krawędzi, z]]
const ZOLTA = '#f2b705';
const STAL = '#b9c0c8';
const BARIERKI = [
  [ZOLTA, [[-12, 0.55, -2], [-12, 0.55, 12]]],
  [ZOLTA, [[12, 0.8, -2], [12, 0.8, 12]]],
  [ZOLTA, [[-30, 0.7, 58], [-30, 0.7, 73]]],
  [ZOLTA, [[3.4, 0.4, 22], [3.4, 1.4, 25], [3.4, 1.4, 33], [3.4, 0.4, 36]]],
  [STAL, [[62, 2.4, -16.6], [66, 2.4, -16.6], [68.8, 0.9, -16.6]]],
  [STAL, [[20, 3.15, 108.4], [25, 3.15, 108.4], [29.8, 0.9, 108.4]]],
  [STAL, [[140.4, 2.7, -64], [140.4, 2.7, -59], [140.4, 0.9, -55.5]]],
  [ZOLTA, [[92, 0.6, 137], [108, 0.6, 137]]],
  [ZOLTA, [[139, 0.65, 40], [139, 0.65, 56]]],
  ['#d64545', [[-138, 0.6, 30], [-138, 0.6, 46]]],
];

// Nowy pumptrack w lewym tylnym rogu parku: punkty kontrolne osi toru (gładka pętla)
const TOR = [[-135, 100], [-107.5, 97.5], [-82.5, 102.5], [-77.5, 121.5], [-87.5, 140], [-105, 127.5], [-122.5, 141.5], [-141.5, 125]];

// Tablice z nazwami stref: [x, z, napis, szerokość tekstury]; tablica patrzy na środek parku
const TABLICE = [[-110, 89, 'PUMPTRACK', 480], [60, 128, 'HALFPIPE', 480], [-46, -123, 'KOCIOŁ', 400], [22, -127, 'SKOKI', 360]];

export class Swiat {
  constructor({ anizotropia = 1 } = {}) {
    this.scena = new THREE.Scene();
    this.scena.background = new THREE.Color(KOLOR_MGLY);
    this.scena.fog = new THREE.Fog(KOLOR_MGLY, 160, 430);
    this.granica = GRANICA + 0.8;   // kamera nie wychodzi dalej (tam stoją kamienice)

    // Rampy i przeszkody (z nich liczona jest wysokość terenu)
    const czesci = [];
    this.elementy = zbudujElementy(czesci);
    const murale = new Sciany();
    this.miasto = zbudujMiasto(anizotropia, murale);
    this.elementy.push(...this.miasto.elementy);
    this.tor = new ElementTor({ punkty: TOR, promienBandy: 12 });
    this.elementy.push(this.tor);
    // Tor wyścigowy za kamienicami na południu (wejście przez przejście w kamienicy)
    this.trasa = new ElementTrasa();
    this.obszarWyscigu = [-291, 291, -599, -PRZEJSCIE_KONIEC - 0.2];
    this._terenWyscigu(czesci);
    for (const [x, z, napis, szer] of TABLICE) this._tablica(czesci, x, z, Math.atan2(-x, -z), napis, szer);
    this._trawniki();
    for (const t of this.miasto.tablice) this._tablica(czesci, ...t);
    this._siatkaKolizji();

    // Barierki do grindowania: widoczne rury i niewidzialne krawędzie ławek, murków i ledge'y
    this.poreczy = [
      ...BARIERKI.map(([kolor, punkty]) => new Porecz(punkty, { kolor })),
      ...this.miasto.poreczy,
      ...krawedzieSkrzyn(this.elementy),
    ];
    for (const r of this.poreczy) r.czesci(czesci, (x, z) => this.wysokosc(x, z));

    // Napoje do zbierania (niedużo): na pumptracku, na szczycie megarampy, w Kotle, w halfpipie, na schodach w mieście
    const t = Math.floor(this.tor.n * 0.3);
    const napoje = [['skok', this.tor.X[t], this.tor.Z[t]], ['skok', 190, 11], ['skok', -30, -136], ['speed', 40.5, 137], ['speed', -50, 191]];
    for (const s of [590, 1330]) {   // dwa TURBO na torze wyścigowym
      const p = this.trasa.punkt(s);
      napoje.push(['speed', p.x, p.z]);
    }
    this.bonusy = new Bonusy(this.scena, napoje.map(([r, x, z]) => [r, x, z, this.wysokosc(x, z)]));

    this._swiatla();
    this._niebo();
    this._ziemia(anizotropia);
    this._elementy(anizotropia, czesci.concat(this.miasto.czesci));
    this.scena.add(this.tor.siatka(new THREE.MeshLambertMaterial({ vertexColors: true, map: teksturaSzumu(anizotropia) })));
    this._trawa(anizotropia);
    for (const m of this.trasa.siatki(anizotropia)) this.scena.add(m);
    for (const m of this.miasto.siatki) this.scena.add(m);
    this._murale(murale, anizotropia);
    this._dekoracje();
    this._drzewa();
  }

  // Elementy wrzucone do kratek 25 × 25 m: fizyka pyta tylko te z kratki gracza
  _siatkaKolizji() {
    const K = 25;
    const POL = GRANICA + 5;
    const n = Math.ceil((2 * POL) / K);
    const listy = Array.from({ length: n * n }, () => []);
    const kratka = (v) => Math.max(0, Math.min(n - 1, Math.floor((v + POL) / K)));
    for (const e of this.elementy) {
      const [x0, x1, z0, z1] = e.obszar;
      for (let j = kratka(z0); j <= kratka(z1); j++) {
        for (let i = kratka(x0); i <= kratka(x1); i++) listy[j * n + i].push(e);
      }
    }
    this._kratki = { K, POL, n, listy };
  }

  // ---------- Teren dla fizyki ----------

  // Wysokość powierzchni w punkcie (x, z). Za murkiem: "ściana" bardzo wysoko.
  // Po każdym kroku fizyki gracza: ścianki toru wyścigowego
  ogranicz(g) {
    if (g.pozycja.z < -PRZEJSCIE_KONIEC) this.trasa.trzymaj(g);
  }

  // Kamera zostaje w mieście, w przejściu albo na terenie toru (nie wchodzi w kamienice)
  ogranKamery(p) {
    const g = this.granica;
    const o = this.obszarWyscigu;
    const strefy = [[-g, g, -g, g], [-PRZEJSCIE + 0.6, PRZEJSCIE - 0.6, -PRZEJSCIE_KONIEC - 1, -g], o];
    let najb = null;
    let odl = Infinity;
    for (const [x0, x1, z0, z1] of strefy) {
      const x = Math.max(x0, Math.min(x1, p.x));
      const z = Math.max(z0, Math.min(z1, p.z));
      const d = (x - p.x) ** 2 + (z - p.z) ** 2;
      if (d === 0) return;
      if (d < odl) { odl = d; najb = [x, z]; }
    }
    p.x = najb[0];
    p.z = najb[1];
  }

  // Teren toru wyścigowego: żywopłoty dookoła, koło startu z napisem, drogowskaz
  _terenWyscigu(czesci) {
    const [x0, x1, z0, z1] = this.obszarWyscigu;
    const zywoplot = (ax, az, bx, bz) => {
      const geo = new THREE.BoxGeometry(Math.abs(bx - ax) || 0.9, 2.3, Math.abs(bz - az) || 0.9);
      geo.translate((ax + bx) / 2, 1.15, (az + bz) / 2);
      czesci.push({ geo, rodzaj: 'gladki', kolor: '#3f7d36' });
    };
    const zx = x1 + 0.75;
    const zz = z0 - 0.75;
    const pn = z1 + 0.75;
    zywoplot(-zx, pn, -zx, zz);
    zywoplot(zx, pn, zx, zz);
    zywoplot(-zx - 0.45, zz, zx + 0.45, zz);
    zywoplot(-zx - 0.45, pn, -PRZEJSCIE, pn);
    zywoplot(PRZEJSCIE, pn, zx + 0.45, pn);
    // Koło startu: betonowy krąg z żółtą obwódką i napisem na ziemi
    const krag = new THREE.CylinderGeometry(STREFA.r + 0.6, STREFA.r + 0.6, 0.04, 40);
    krag.translate(STREFA.x, 0.02, STREFA.z);
    czesci.push({ geo: krag, rodzaj: 'gladki', kolor: '#a9acb2' });
    const sciezka = new THREE.BoxGeometry(2 * PRZEJSCIE, 0.03, Math.abs(STREFA.z + PRZEJSCIE_KONIEC + 0.5));
    sciezka.translate(0, 0.015, (STREFA.z - PRZEJSCIE_KONIEC - 0.5) / 2);
    czesci.push({ geo: sciezka, rodzaj: 'gladki', kolor: '#9a9ca0' });
    const obwodka = new THREE.RingGeometry(STREFA.r - 0.5, STREFA.r, 48);
    obwodka.rotateX(-Math.PI / 2);
    obwodka.translate(STREFA.x, 0.05, STREFA.z);
    this.scena.add(new THREE.Mesh(obwodka, new THREE.MeshBasicMaterial({ color: '#f5c518' })));
    const napis = new THREE.PlaneGeometry(8, 1);
    napis.rotateX(-Math.PI / 2);
    napis.translate(STREFA.x, 0.06, STREFA.z);
    this.scena.add(new THREE.Mesh(napis, new THREE.MeshBasicMaterial({ map: teksturaNapisu('WYŚCIG: X = START', 640) })));
    this._tablica(czesci, STREFA.x, STREFA.z - STREFA.r - 3, 0, 'TOR WYŚCIGOWY', 640);
    // Lampy pod sufitem przejścia
    const lampa = new THREE.MeshBasicMaterial({ color: '#fff1c9' });
    for (const z of [-GRANICA - 5, -GRANICA - 14.6, -GRANICA - 24]) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 0.6), lampa);
      l.position.set(0, 7.14, z);
      this.scena.add(l);
    }
    // Napisy nad przejściem: od strony miasta i od strony toru
    const nad = new Sciany();
    nad.quad(0, 8.4, -GRANICA - 1.2 + 0.32, 0, 9.4, 1.17, [0, 0, 1, 1]);
    this.scena.add(nad.siatka(new THREE.MeshBasicMaterial({ map: teksturaNapisu('TOR WYŚCIGOWY', 640) })));
    const tyl = new Sciany();
    tyl.quad(0, 8.4, -GRANICA - 28 - 0.32, PI, 9.4, 1.17, [0, 0, 1, 1]);
    this.scena.add(tyl.siatka(new THREE.MeshBasicMaterial({ map: teksturaNapisu('SKATEPARK', 640) })));
  }

  wysokosc(x, z) {
    const g = GRANICA - 0.6;
    if (x > g || x < -g || z > g || z < -g) {
      // Za kamienicami: przejście na południu i teren toru wyścigowego, poza tym ściana
      if (z < -g && x > -PRZEJSCIE + 0.3 && x < PRZEJSCIE - 0.3 && z > -PRZEJSCIE_KONIEC - 0.3) return 0;
      const o = this.obszarWyscigu;
      if (o && x > o[0] && x < o[1] && z > o[2] && z < o[3]) {
        const h = this.trasa.wysokosc(x, z);
        return h > 0 ? h : 0;
      }
      return 100;
    }
    const k = this._kratki;
    const lista = k.listy[Math.floor((z + k.POL) / k.K) * k.n + Math.floor((x + k.POL) / k.K)];
    if (!lista) return 0;
    let h = 0;
    for (let i = 0; i < lista.length; i++) {
      const v = lista[i].wysokosc(x, z);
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
    const bok = PARK * 2;
    tekstura.repeat.set(bok / 4, bok / 4); // jedna płyta = 4 m
    tekstura.anisotropy = anizotropia;

    const beton = new THREE.Mesh(
      new THREE.PlaneGeometry(bok, bok),
      new THREE.MeshLambertMaterial({ map: tekstura }),
    );
    beton.rotation.x = -Math.PI / 2;
    this.scena.add(beton);

    // Chodnik miasta (pierścień od murku parku do kamienic) i trawa dalej.
    // Kształty mają dziury, więc nic nie leży na sobie i w oddali nie migocze.
    const pierscien = (zew, wew) => {
      const k = new THREE.Shape([
        new THREE.Vector2(-zew, -zew), new THREE.Vector2(zew, -zew),
        new THREE.Vector2(zew, zew), new THREE.Vector2(-zew, zew),
      ]);
      k.holes.push(new THREE.Path([
        new THREE.Vector2(-wew, -wew), new THREE.Vector2(-wew, wew),
        new THREE.Vector2(wew, wew), new THREE.Vector2(wew, -wew),
      ]));
      const g = new THREE.ShapeGeometry(k);
      g.rotateX(-Math.PI / 2);
      return g;
    };
    this.scena.add(new THREE.Mesh(pierscien(GRANICA + 4, PARK),
      new THREE.MeshLambertMaterial({ map: teksturaChodnika(anizotropia) })));
    const trawa = new THREE.Mesh(pierscien(900, GRANICA + 4.5), new THREE.MeshLambertMaterial({ color: '#6fae4a' }));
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

  // Wszystkie rampy, murki, auta i domy złączone w 3 siatki (beton, drewno, gładkie)
  _elementy(anizotropia, czesci) {
    for (const e of this.elementy) e.czesci(czesci);
    const mapy = { beton: teksturaBetonu(anizotropia), drewno: teksturaDrewna(anizotropia) };
    for (const [rodzaj, geo] of polaczCzesci(czesci)) {
      // Rampy i misy gładko cieniowane (łuki bez "schodków"), skrzynie i domy z ostrymi krawędziami
      const gladko = rodzaj !== 'gladki';
      if (gladko) gladkieNormalne(geo);
      this.scena.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({
        vertexColors: true, flatShading: !gladko, map: mapy[rodzaj] || null,
      })));
    }
  }

  // Trawniki: pas wzdłuż murku parku (bez bram) i duże pole pod pumptrackiem.
  // Drzewa tam, gdzie nic nie stoi (pnie mają fizykę).
  _trawniki() {
    const W = PARK - 0.5;
    const w = PARK - 6;
    const pola = [
      [12, w, W, W], [-68, w, -12, W], [12, -W, W, -w], [-W, -W, -12, -w],
      [w, -W, W, -12], [w, 12, W, W], [-W, -W, -w, -12], [-W, 12, -w, 90], [-W, 90, -68, W],
    ];
    const los = losowe(77);
    const wolne = (x, z) => this.elementy.every((e) => [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]
      .every(([a, b]) => e.wysokosc(x + a, z + b) === -Infinity));
    const drzewa = [];
    for (const [x0, z0, x1, z1] of pola) {
      const krok = x1 - x0 > 60 && z1 - z0 > 50 ? 11 : 17;
      // Wąski pas: jeden rząd drzew środkiem, szerokie pole: siatka z rozrzutem
      const rzad = (a0, a1) => {
        if (a1 - a0 < 10) return [(a0 + a1) / 2];
        const l = [];
        for (let a = a0 + krok / 2; a < a1; a += krok) l.push(a + (los() - 0.5) * 4);
        return l;
      };
      for (const tx of rzad(x0, x1)) {
        for (const tz of rzad(z0, z1)) {
          if (Math.abs(tx) < 16 || Math.abs(tz) < 16 || !wolne(tx, tz)) continue;
          drzewa.push([tx, tz, 0.9 + los() * 0.5]);
        }
      }
    }
    for (const [x, z] of drzewa) this.elementy.push(skrzynia({ x, z, szer: 0.6, dlugosc: 0.6, wysokosc: 3, niewidoczny: true }));
    this.trawniki = { pola, drzewa };
  }

  _trawa(anizotropia) {
    const poz = [];
    const uv = [];
    for (const [x0, z0, x1, z1] of this.trawniki.pola) {
      for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]]) {
        poz.push(x, 0.012, z);
        uv.push(x, z);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(poz, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({
      color: '#5f9a45', map: teksturaSzumu(anizotropia), depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    }));
    m.renderOrder = 1;
    this.scena.add(m);
  }

  // Tablica z napisem na dwóch słupkach (słupki mają fizykę), napis po obu stronach
  _tablica(czesci, x, z, kat, tekst, szerTekstury) {
    const szer = (szerTekstury / 80) * 1.0;
    const s = Math.sin(kat);
    const c = Math.cos(kat);
    for (const k of [-1, 1]) {
      const px = x + c * k * (szer / 2 - 0.3);
      const pz = z - s * k * (szer / 2 - 0.3);
      this.elementy.push(skrzynia({ x: px, z: pz, szer: 0.3, dlugosc: 0.3, wysokosc: 3.2, kolor: '#4a4f57', rodzaj: 'gladki' }));
    }
    const plyta = new THREE.BoxGeometry(szer + 0.3, 1.25, 0.16);
    plyta.translate(0, 2.75, 0);
    plyta.rotateY(kat);
    plyta.translate(x, 0, z);
    czesci.push({ geo: plyta, rodzaj: 'gladki', kolor: '#23272e' });
    const napisy = new Sciany();
    for (const k of [1, -1]) napisy.quad(x + s * 0.09 * k, 2.75, z + c * 0.09 * k, kat + (k < 0 ? PI : 0), szer, 1.0, [0, 0, 1, 1]);
    this.scena.add(napisy.siatka(new THREE.MeshBasicMaterial({ map: teksturaNapisu(tekst, szerTekstury) })));
  }

  // Graffiti: kontenery, tyły ramp i ślepe ściany kamienic
  _murale(murale, anizotropia) {
    const m = (x, y, z, kat, szer, nr) => murale.quad(x, y, z, kat, szer, szer / 2, uvGraffiti(nr));
    m(-47.56, 1.5, -45, -PI / 2, 5.6, 0);
    m(-42.44, 1.5, -45, PI / 2, 5.6, 1);
    m(47.44, 1.5, -40, -PI / 2, 5.6, 2);
    m(52.56, 1.5, -40, PI / 2, 5.6, 3);
    m(-8, 2.3, -86.98, PI, 8, 4);
    m(8, 2.3, -86.98, PI, 8, 5);
    m(-9, 1.4, 76.56, 0, 5, 6);
    m(9, 1.4, 76.56, 0, 5, 7);
    m(-36.55, 1.8, 108, -PI / 2, 6, 3);
    m(-7.45, 1.8, 108, PI / 2, 6, 1);
    this.scena.add(murale.siatka(new THREE.MeshLambertMaterial({
      map: teksturaGraffiti(anizotropia), alphaTest: 0.5,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    })));
  }

  // Niebo: kopuła z gradientem i chmurami, zawsze wokół kamery (jak nieskończenie daleko)
  _niebo() {
    const kopula = new THREE.Mesh(
      new THREE.SphereGeometry(300, 32, 12, 0, PI * 2, 0, PI / 2 + 0.15),
      new THREE.MeshBasicMaterial({ map: teksturaNieba(KOLOR_MGLY), side: THREE.BackSide, fog: false, depthWrite: false }),
    );
    kopula.renderOrder = -1;
    kopula.frustumCulled = false;
    kopula.onBeforeRender = (r, s, kamera) => {
      kopula.position.copy(kamera.position);
      kopula.updateMatrixWorld();
    };
    this.scena.add(kopula);
  }

  // Kolorowe strefy na betonie pod przeszkodami i latarnie dookoła placu (bez fizyki)
  _dekoracje() {
    const strefy = [
      [-78, -4, 12, 40, '#f2c9a8'],   // skocznia
      [62, 68, 30, 30, '#bfe3ea'],    // basen
      [0, -72, 44, 34, '#c9d8f0'],    // ściana i piramida
      [32, 38, 22, 14, '#ecd0e4'],    // mini-halfpipe
      [-54, 40, 24, 20, '#d9dde3'],   // halfpipe
      [-65, 75, 12, 0, '#bfe3ea'],    // dno Okrągłej Misy (koło)
      [35, 75, 6, 0, '#e6d3b8'],      // środek Ronda (koło)
    ];
    for (const [x, z, w, d, kolor] of strefy) {
      const m = new THREE.Mesh(d ? new THREE.PlaneGeometry(w, d) : new THREE.CircleGeometry(w / 2, 32), new THREE.MeshLambertMaterial({
        color: kolor, transparent: true, opacity: 0.35, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
      }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.005, z);
      this.scena.add(m);
    }

    // Latarnie na murku parku co 30 m i nad ulicami (dwa InstancedMesh = dwa polecenia rysowania)
    const miejsca = [];
    const g = PARK + 0.5;
    for (let t = -PARK + 20; t <= PARK - 20; t += 30) miejsca.push([t, g], [t, -g], [g, t], [-g, t]);
    for (let i = 0; i < miejsca.length; i++) miejsca[i].push(miejsca[i][0] * 0.985, miejsca[i][1] * 0.985);
    miejsca.push(...this.miasto.lampy);
    const slupy = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.15, 0.22, 9, 6),
      new THREE.MeshLambertMaterial({ color: '#4a4f57' }), miejsca.length);
    const lampy = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 0.35, 0.7),
      new THREE.MeshBasicMaterial({ color: '#fff4c2' }), miejsca.length);
    const m = new THREE.Matrix4();
    miejsca.forEach(([x, z, hx, hz], i) => {
      m.makeTranslation(x, 4.5, z);
      slupy.setMatrixAt(i, m);
      m.makeTranslation(hx, 9, hz);
      lampy.setMatrixAt(i, m);
    });
    this.scena.add(slupy, lampy);

    // Drzewa w donicach i na chodnikach miasta: [x, z, skala, wysokość podstawy]
    const drzewa = [...DONICE.map(([x, z]) => [x, z, 1, 0.6]), ...[...this.miasto.drzewa, ...this.trawniki.drzewa].map(([x, z, s]) => [x, z, s, 0])];
    const pien = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.15, 0.22, 2.2, 6),
      new THREE.MeshLambertMaterial({ color: '#7a5230' }), drzewa.length);
    const korona = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.5, 1),
      new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true }), drzewa.length);
    const zielenie = ['#4f8a3c', '#5e9a43', '#3f7a35', '#6aa84f'].map((k) => new THREE.Color(k));
    drzewa.forEach(([x, z, s, y0], i) => {
      m.makeScale(s, s, s).setPosition(x, y0 + 1.1 * s, z);
      pien.setMatrixAt(i, m);
      m.makeScale(s, 1.15 * s, s).setPosition(x, y0 + 3 * s, z);
      korona.setMatrixAt(i, m);
      korona.setColorAt(i, zielenie[i % zielenie.length]);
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
      const r = 235 + los() * 90;   // za kamienicami
      // Plac jest kwadratowy, więc drzewa stawiamy na "kwadratowym" pierścieniu
      const kx = Math.cos(kat);
      const kz = Math.sin(kat);
      const k = r / Math.max(Math.abs(kx), Math.abs(kz));
      const s = 0.8 + los() * 0.7;
      skala.set(s, s, s);
      poz.set(kx * k, 1.5 * s, kz * k);
      // Teren toru wyścigowego zostaje wolny: te drzewa stoją wzdłuż żywopłotów, po zewnętrznej stronie
      if (poz.z < -PRZEJSCIE_KONIEC + 6 && Math.abs(poz.x) < 300) poz.x = (poz.x < 0 ? -1 : 1) * (298 + (Math.abs(poz.x) % 22));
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

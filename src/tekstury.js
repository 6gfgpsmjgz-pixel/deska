// ============================================================
//  TEKSTURY rysowane w kodzie (zero plików do pobrania)
// ============================================================
//  Powtarzalne tekstury dostają współrzędne w metrach, a "repeat"
//  mówi, ile metrów zajmuje jeden kafel. Beton i drewno są prawie
//  białe: mnoży się je przez kolor rampy, więc jedna tekstura
//  pasuje do wszystkich kolorów.

import * as THREE from 'three';

// Prosty generator liczb losowych z ziarnem: świat zawsze wygląda tak samo
export function losowe(ziarno) {
  let a = ziarno >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function plotno(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

// metry: rozmiar kafla (liczba albo [szerokość, wysokość])
function zrob(c, metry = 1, anizotropia = 1) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anizotropia;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const [mx, my] = Array.isArray(metry) ? metry : [metry, metry];
  t.repeat.set(1 / mx, 1 / my);
  return t;
}

function plamki(g, los, w, h, n, min, zakres, alfa, rozmiar = 2) {
  for (let i = 0; i < n; i++) {
    const v = min + Math.floor(los() * zakres);
    g.fillStyle = `rgba(${v},${v},${v},${alfa})`;
    g.fillRect(los() * w, los() * h, rozmiar, rozmiar);
  }
}

// Beton ramp: plamki, przebarwienia i spoiny co 3 m
export function teksturaBetonu(a) {
  const [c, g] = plotno(128);
  g.fillStyle = '#efefef';
  g.fillRect(0, 0, 128, 128);
  const los = losowe(11);
  for (let i = 0; i < 8; i++) {
    g.fillStyle = `rgba(140,140,140,${0.05 + los() * 0.07})`;
    g.beginPath();
    g.arc(los() * 128, los() * 128, 6 + los() * 20, 0, 7);
    g.fill();
  }
  plamki(g, los, 128, 128, 900, 185, 70, 0.45);
  g.fillStyle = 'rgba(100,100,100,0.55)';
  g.fillRect(0, 0, 128, 2);
  g.fillRect(0, 0, 2, 128);
  return zrob(c, 3, a);
}

// Szum bez spoin (trawa, asfalt pumptracku): jasne tło z plamkami, kolor daje materiał
export function teksturaSzumu(a) {
  const [c, g] = plotno(128);
  g.fillStyle = '#e6e6e6';
  g.fillRect(0, 0, 128, 128);
  const los = losowe(23);
  for (let i = 0; i < 14; i++) {
    g.fillStyle = `rgba(${los() < 0.5 ? '255,255,255' : '120,120,120'},${0.06 + los() * 0.08})`;
    g.beginPath();
    g.arc(los() * 128, los() * 128, 8 + los() * 22, 0, 7);
    g.fill();
  }
  plamki(g, los, 128, 128, 1400, 170, 85, 0.5);
  return zrob(c, 4, a);
}

// Drewno: deski po 25 cm w poprzek rampy, słoje i wkręty
export function teksturaDrewna(a) {
  const [c, g] = plotno(128);
  const los = losowe(5);
  for (let x = 0; x < 128; x += 16) {
    const v = 222 + Math.floor(los() * 33);
    g.fillStyle = `rgb(${v},${v - 6},${v - 16})`;
    g.fillRect(x, 0, 16, 128);
  }
  for (let i = 0; i < 300; i++) {
    const v = 165 + Math.floor(los() * 50);
    g.fillStyle = `rgba(${v},${v - 15},${v - 35},0.3)`;
    g.fillRect(los() * 128, los() * 128, 1, 8 + los() * 40);
  }
  g.fillStyle = 'rgba(80,60,40,0.65)';
  for (let x = 0; x < 128; x += 16) {
    g.fillRect(x, 0, 2, 128);
    g.fillRect(x + 7, 12, 2, 2);
    g.fillRect(x + 7, 76, 2, 2);
  }
  return zrob(c, 2, a);
}

// Asfalt (kafel 6 m)
export function teksturaAsfaltu(a) {
  const [c, g] = plotno(128);
  g.fillStyle = '#585c64';
  g.fillRect(0, 0, 128, 128);
  const los = losowe(21);
  plamki(g, los, 128, 128, 1800, 55, 95, 0.5, 1.5);
  for (let i = 0; i < 5; i++) {
    g.fillStyle = 'rgba(25,25,30,0.12)';
    g.fillRect(los() * 110, los() * 110, 10 + los() * 30, 6 + los() * 20);
  }
  return zrob(c, 6, a);
}

// Chodnik: płytki 1 × 1 m (kafel 4 m)
export function teksturaChodnika(a) {
  const [c, g] = plotno(128);
  g.fillStyle = '#cdc5b8';
  g.fillRect(0, 0, 128, 128);
  const los = losowe(31);
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      g.fillStyle = los() < 0.5 ? `rgba(255,250,240,${los() * 0.25})` : `rgba(90,80,70,${los() * 0.12})`;
      g.fillRect(x * 32, y * 32, 32, 32);
    }
  }
  plamki(g, los, 128, 128, 700, 140, 80, 0.3);
  g.fillStyle = '#a0988b';
  for (let i = 0; i < 128; i += 32) {
    g.fillRect(i, 0, 2, 128);
    g.fillRect(0, i, 128, 2);
  }
  return zrob(c, 4, a);
}

// Okna kamienic: 2 × 2 okna na kafel (7 m × 6,4 m). Ściana przezroczysta (widać kolor domu).
export function teksturaOkien(a) {
  const [c, g] = plotno(128);
  const los = losowe(77);
  for (let by = 0; by < 2; by++) {
    for (let bx = 0; bx < 2; bx++) {
      const x = bx * 64;
      const y = by * 64;
      g.fillStyle = '#ece8e0';
      g.fillRect(x + 14, y + 9, 36, 41);
      const swieci = los() < 0.3;
      const gr = g.createLinearGradient(x + 16, y + 12, x + 48, y + 48);
      gr.addColorStop(0, swieci ? '#fff0b8' : '#a9cdee');
      gr.addColorStop(1, swieci ? '#e8b25a' : '#2c4762');
      g.fillStyle = gr;
      g.fillRect(x + 17, y + 12, 30, 35);
      if (!swieci && los() < 0.5) {
        g.fillStyle = 'rgba(245,228,200,0.9)';
        g.fillRect(x + 17, y + 12, 8, 35);
      }
      g.fillStyle = '#ece8e0';
      g.fillRect(x + 31, y + 12, 2, 35);
      g.fillStyle = '#a9a398';
      g.fillRect(x + 11, y + 50, 42, 4);
    }
  }
  return zrob(c, [7, 6.4], a);
}

// Parter: witryny sklepów z markizami (kafel 10 m × 3,3 m)
export function teksturaWitryn(a) {
  const [c, g] = plotno(128, 64);
  const markizy = ['#d94b4b', '#2e86ab'];
  for (let i = 0; i < 2; i++) {
    const x = i * 64;
    g.fillStyle = '#3b3f46';
    g.fillRect(x + 3, 14, 58, 50);
    const gr = g.createLinearGradient(x, 18, x + 40, 64);
    gr.addColorStop(0, '#b4daf3');
    gr.addColorStop(1, '#33506c');
    g.fillStyle = gr;
    g.fillRect(x + 6, 18, i ? 52 : 34, 44);
    if (!i) {
      g.fillStyle = '#7a5434';
      g.fillRect(x + 43, 22, 15, 42);
    }
    for (let k = 0; k < 8; k++) {
      g.fillStyle = k % 2 ? '#f5f5f5' : markizy[i];
      g.fillRect(x + k * 8, 2, 8, 12);
    }
  }
  return zrob(c, [10, 3.3], a);
}

// Graffiti: atlas 2 × 4 obrazków (każdy 2:1). Tło przezroczyste.
export const LICZBA_GRAFFITI = 8;
export function teksturaGraffiti(a) {
  const [c, g] = plotno(1024, 1024);
  const napisy = ['DESKA', 'RAMPA', 'OLLIE', 'SKATE', '360', 'OGRÓD', 'ROLL', 'FLIP'];
  const palety = [
    ['#ff4f9a', '#ffd23f', '#2b1846'], ['#2ec4b6', '#ff9f1c', '#14213d'],
    ['#8ac926', '#ffca3a', '#1d3557'], ['#ff595e', '#7b5ea7', '#151515'],
    ['#4cc9f0', '#f72585', '#10002b'], ['#f4a261', '#2a9d8f', '#1f3a44'],
    ['#ffbe0b', '#fb5607', '#3a0ca3'], ['#06d6a0', '#ef476f', '#073b4c'],
  ];
  const los = losowe(99);
  const czcionka = (r) => `900 ${r}px Impact, "Arial Black", sans-serif`;
  napisy.forEach((tekst, i) => {
    const [kolorNapisu, kolorTla, ciemny] = palety[i];
    g.save();
    g.translate((i % 2) * 512 + 256, Math.floor(i / 2) * 256 + 128);
    // Tło: chmurka z kół (najpierw ciemny obrys)
    const kola = [];
    for (let k = 0; k < 10; k++) kola.push([(los() - 0.5) * 300, (los() - 0.5) * 70, 42 + los() * 32]);
    for (const [kolor, dodatek] of [[ciemny, 8], [kolorTla, 0]]) {
      g.fillStyle = kolor;
      for (const [x, y, r] of kola) {
        g.beginPath();
        g.arc(x, y, r + dodatek, 0, 7);
        g.fill();
      }
    }
    // Zacieki farby
    g.fillStyle = kolorTla;
    for (let k = 0; k < 6; k++) g.fillRect((los() - 0.5) * 280, 30, 6, 40 + los() * 55);
    // Napis: ciemny cień, biały obrys, kolorowy środek
    let rozmiar = 150;
    g.font = czcionka(rozmiar);
    const szer = g.measureText(tekst).width;
    if (szer > 430) {
      rozmiar = Math.floor(rozmiar * 430 / szer);
      g.font = czcionka(rozmiar);
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.rotate(-0.07);
    g.lineJoin = 'round';
    g.lineWidth = 18;
    g.strokeStyle = ciemny;
    g.strokeText(tekst, 6, 8);
    g.lineWidth = 9;
    g.strokeStyle = '#ffffff';
    g.strokeText(tekst, 0, 0);
    const gr = g.createLinearGradient(0, -rozmiar * 0.4, 0, rozmiar * 0.4);
    gr.addColorStop(0, '#ffffff');
    gr.addColorStop(0.45, kolorNapisu);
    gr.addColorStop(1, kolorNapisu);
    g.fillStyle = gr;
    g.fillText(tekst, 0, 0);
    // Błyski
    g.fillStyle = '#ffffff';
    for (let k = 0; k < 4; k++) {
      const x = (los() - 0.5) * 400;
      const y = (los() - 0.5) * 110;
      g.fillRect(x - 2, y - 10, 4, 20);
      g.fillRect(x - 10, y - 2, 20, 4);
    }
    g.restore();
  });
  const t = zrob(c, 1, a);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

// UV jednego obrazka graffiti w atlasie: [u0, v0, u1, v1]
export function uvGraffiti(nr) {
  const k = nr % LICZBA_GRAFFITI;
  const u0 = (k % 2) / 2;
  const v1 = 1 - Math.floor(k / 2) / 4;
  return [u0 + 0.002, v1 - 0.25 + 0.002, u0 + 0.5 - 0.002, v1 - 0.002];
}

// Niebo: od głębokiego błękitu w zenicie do koloru mgły przy horyzoncie, z chmurami
export function teksturaNieba(kolorHoryzontu) {
  const [c, g] = plotno(512, 256);
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#3f82d4');
  gr.addColorStop(0.55, '#7ab8ea');
  gr.addColorStop(0.88, kolorHoryzontu);
  gr.addColorStop(1, kolorHoryzontu);
  g.fillStyle = gr;
  g.fillRect(0, 0, 512, 256);
  const los = losowe(3);
  for (let i = 0; i < 16; i++) {
    const cx = los() * 512;
    const cy = 150 + los() * 65;
    const s = 10 + los() * 16;
    for (let k = 0; k < 8; k++) {
      const x = cx + (los() - 0.5) * s * 3.5;
      const y = cy + (los() - 0.5) * s * 0.5;
      const r = s * (0.5 + los() * 0.6);
      for (const przesun of [-512, 0, 512]) {
        const rg = g.createRadialGradient(x + przesun, y, 0, x + przesun, y, r);
        rg.addColorStop(0, 'rgba(255,255,255,0.8)');
        rg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = rg;
        g.fillRect(x + przesun - r, y - r, r * 2, r * 2);
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Tablica z nazwą parku nad bramą
export function teksturaNapisu(tekst, szer = 1024) {
  const [c, g] = plotno(szer, 80);
  g.fillStyle = '#23272e';
  g.fillRect(0, 0, szer, 80);
  g.strokeStyle = '#f5c518';
  g.lineWidth = 5;
  g.strokeRect(6, 6, szer - 12, 68);
  g.font = '900 52px Impact, "Arial Black", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#f5c518';
  g.fillText(tekst, szer / 2, 43);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

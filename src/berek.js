// ============================================================
//  BEREK: minigra dla dwóch graczy (włączana w pauzie przyciskiem X)
// ============================================================
//  Jeden gracz goni (jest berkiem), drugi ucieka. Kiedy berek dogoni
//  drugiego (dotknie go), role się zamieniają. Przez 2 s po złapaniu
//  nie można od razu "oddać". Runda trwa 2 minuty: wygrywa ten,
//  kto krócej był berkiem. Potem zaczyna się nowa runda.

const ZASIEG = 1.8;   // m: tak blisko = złapany
const OCHRONA = 2;    // s po złapaniu, kiedy nie można oddać
const RUNDA = 120;    // s
const PRZERWA = 5;    // s między rundami

export class Berek {
  constructor() {
    this.wlaczony = false;
    this.reset();
  }

  reset() {
    this.goni = Math.random() < 0.5 ? 0 : 1;   // kto jest berkiem (0 albo 1)
    this.ochrona = OCHRONA;
    this.czas = RUNDA;
    this.czasBerka = [0, 0];
    this.przerwa = 0;
  }

  przelacz() {
    this.wlaczony = !this.wlaczony;
    this.reset();
  }

  odleglosc(gracze) {
    return gracze[0].pozycja.distanceTo(gracze[1].pozycja);
  }

  // Zwraca zdarzenie albo null: { typ: 'zlapany' | 'koniec' | 'start', ... }
  aktualizuj(dt, gracze) {
    if (this.przerwa > 0) {
      this.przerwa -= dt;
      if (this.przerwa <= 0) {
        this.reset();
        return { typ: 'start' };
      }
      return null;
    }
    this.czas -= dt;
    this.czasBerka[this.goni] += dt;
    this.ochrona = Math.max(0, this.ochrona - dt);
    if (this.czas <= 0) {
      this.czas = 0;
      this.przerwa = PRZERWA;
      return { typ: 'koniec', wygrany: this.czasBerka[0] <= this.czasBerka[1] ? 0 : 1 };
    }
    if (this.ochrona <= 0 && this.odleglosc(gracze) < ZASIEG) {
      this.goni = 1 - this.goni;
      this.ochrona = OCHRONA;
      return { typ: 'zlapany' };
    }
    return null;
  }
}

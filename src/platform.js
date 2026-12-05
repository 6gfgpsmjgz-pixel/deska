// ============================================================
//  PLATFORMA: zabezpieczenia pod Edge na Xboxie
// ============================================================

export const czyXbox = /xbox/i.test(navigator.userAgent);

export function przygotujPlatforme() {
  // Stary Edge na Xboxie domyślnie zamieniał pad w "myszkę".
  // To ustawienie prosi przeglądarkę, żeby oddała pad grze (jeśli je zna).
  try {
    if ('gamepadInputEmulation' in navigator) navigator.gamepadInputEmulation = 'gamepad';
  } catch (e) { /* nieobsługiwane: trudno */ }

  window.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });
  window.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && chceWakeLock) nieUsypiajEkranu();
  });
}

// ------------------------------------------------------------
//  Przycisk B na Xboxie cofa stronę w przeglądarce.
//  Dokładamy jeden wpis do historii: B cofa do niego (zdarzenie popstate),
//  a my po cichu dokładamy go z powrotem. B zostaje zwykłym przyciskiem gry.
//  Przeglądarka uznaje taki wpis dopiero po interakcji użytkownika,
//  dlatego wywołujemy to po pierwszym naciśnięciu na ekranie startowym.
// ------------------------------------------------------------
let pulapkaUzbrojona = false;
export function uzbrojPulapkeCofania() {
  if (pulapkaUzbrojona) return;
  pulapkaUzbrojona = true;
  history.pushState({ gra: true }, '', location.href);
  window.addEventListener('popstate', () => {
    history.pushState({ gra: true }, '', location.href);
  });
}

// ------------------------------------------------------------
//  Ostrzeżenie przed zamknięciem strony w trakcie meczu
// ------------------------------------------------------------
function ostrzez(e) {
  e.preventDefault();
  e.returnValue = '';
}
export function ochronaPrzedWyjsciem(wlacz) {
  if (wlacz) window.addEventListener('beforeunload', ostrzez);
  else window.removeEventListener('beforeunload', ostrzez);
}

// ------------------------------------------------------------
//  Pełny ekran (przeglądarka pozwala tylko po kliknięciu/klawiszu)
// ------------------------------------------------------------
export async function pelnyEkran() {
  const el = document.documentElement;
  if (document.fullscreenElement || !el.requestFullscreen) return !!document.fullscreenElement;
  try {
    await el.requestFullscreen({ navigationUI: 'hide' });
    return true;
  } catch (e) {
    return false;
  }
}

// ------------------------------------------------------------
//  Nie wygaszaj ekranu w trakcie gry
// ------------------------------------------------------------
let chceWakeLock = false;
export async function nieUsypiajEkranu() {
  chceWakeLock = true;
  try {
    if ('wakeLock' in navigator) await navigator.wakeLock.request('screen');
  } catch (e) { /* nieobsługiwane */ }
}

// ------------------------------------------------------------
//  Krótki komunikat na dole ekranu
// ------------------------------------------------------------
let timerKomunikatu = 0;
export function komunikat(tekst, czasMs = 2500) {
  const el = document.getElementById('komunikat');
  el.textContent = tekst;
  el.classList.remove('ukryty');
  clearTimeout(timerKomunikatu);
  timerKomunikatu = setTimeout(() => el.classList.add('ukryty'), czasMs);
}

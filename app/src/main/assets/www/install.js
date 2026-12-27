// The "Add to home screen?" bar that floats at the bottom. Phones never let a page install itself:
// Android browsers offer a prompt we can open from a button, iPhones only allow the Share menu.

export function detect(ua, { touchPoints = 0, standalone = false, wrapper = false } = {}) {
  if (standalone || wrapper) return 'none';
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);  // iPads say they are Macs
  const insideApp = /FBAN|FBAV|Instagram|WhatsApp|Line\/|; wv\)/.test(ua) || (ios && !/Safari\//.test(ua));
  if (insideApp) return ios ? 'open-safari' : 'open-chrome';
  return ios ? 'ios' : /Android/.test(ua) ? 'android' : 'desktop';
}

const DELAY_MS = 5000;                       // let people see the weather first
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;   // "Not now" lasts a week

// Returns a function to call whenever a forecast is on screen; the first call starts the delay.
export function setUpInstall(store) {
  const $ = id => document.getElementById(id);
  const kind = detect(navigator.userAgent, {
    touchPoints: navigator.maxTouchPoints,
    standalone: matchMedia('(display-mode: standalone)').matches || navigator.standalone === true,
    wrapper: location.hostname === 'appassets.androidplatform.net',
  });
  let offer = null;          // the browser's saved install prompt; it can be used once
  let timer = null, ready = false, help = false, done = false;
  let snoozedUntil = store.get('installSnoozedUntil', 0);

  function show() {
    // Android browsers often make no offer (already installed, not Chrome, too soon), so there the bar shows anyway.
    const possible = ready && !done && kind !== 'none' && (kind !== 'desktop' || offer !== null);
    const snoozed = Date.now() < snoozedUntil;
    const visible = possible && !snoozed;
    if (offer) help = false;
    $('install').hidden = !visible;
    document.body.classList.toggle('floater', visible);
    $('install-again').hidden = !(possible && snoozed);
    // Where the browser can't be asked to install, the button shows how to do it instead.
    $('install-button').hidden = help;
    $('install-ios').hidden = !(help && kind === 'ios');
    $('install-android').hidden = !(help && kind === 'android');
    $('install-open').hidden = !(help && kind.startsWith('open-'));
    $('install-open').textContent = `First open this page in ${kind === 'open-safari' ? 'Safari' : 'Chrome'}: look for “Open in browser” in this app's menu.`;
  }
  function snooze(until) { snoozedUntil = until; help = false; store.set('installSnoozedUntil', until); show(); }

  addEventListener('beforeinstallprompt', event => { event.preventDefault(); offer = event; show(); });
  addEventListener('appinstalled', () => { done = true; show(); });
  $('install-button').addEventListener('click', () => {
    if (!offer) { help = true; show(); return; }
    done = true;
    show();
    offer.prompt();
  });
  $('install-later').addEventListener('click', () => snooze(Date.now() + SNOOZE_MS));
  $('install-again').addEventListener('click', () => snooze(0));

  return () => { timer ??= setTimeout(() => { ready = true; show(); }, DELAY_MS); };
}

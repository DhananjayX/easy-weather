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
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const kind = detect(navigator.userAgent, {
    touchPoints: navigator.maxTouchPoints,
    standalone,
    wrapper: location.hostname === 'appassets.androidplatform.net',
  });
  let offer = null;          // the browser's saved install prompt; it can be used once
  let timer = null, ready = false, help = false, done = false;
  // On Android the installed app and Chrome share saved data, so opening the app from its icon tells the browser too.
  // iPhones keep them apart, so there Safari can't know.
  let installed = store.get('installed', false);
  if (standalone) store.set('installed', true);
  let snoozedUntil = store.get('installSnoozedUntil', 0);

  function show() {
    // Android browsers can hold back their offer (not Chrome, too soon), so there the bar shows without one.
    const possible = ready && !done && !installed && kind !== 'none' && (kind !== 'desktop' || offer !== null);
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

  function setInstalled(value) { installed = value; store.set('installed', value); show(); }

  addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    offer = event;
    setInstalled(false);  // browsers only offer this when the app is not there, e.g. after it was removed
  });
  addEventListener('appinstalled', () => setInstalled(true));
  $('install-button').addEventListener('click', () => {
    if (!offer) { help = true; show(); return; }
    done = true;
    show();
    offer.prompt();
  });
  $('install-later').addEventListener('click', () => snooze(Date.now() + SNOOZE_MS));
  $('install-again').addEventListener('click', () => snooze(0));

  async function checkInstalled() {
    try {
      const apps = await navigator.getInstalledRelatedApps?.();  // Chrome on Android
      if (apps?.length && !offer) setInstalled(true);
    } catch { /* not supported here */ }
  }

  return () => { timer ??= setTimeout(async () => { await checkInstalled(); ready = true; show(); }, DELAY_MS); };
}

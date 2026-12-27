// The "put this on your home screen" card. Phones never let a page install itself:
// Android browsers offer a prompt we can open from a button, iPhones only allow the Share menu.

export function detect(ua, { touchPoints = 0, standalone = false, wrapper = false } = {}) {
  if (standalone || wrapper) return 'none';
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);  // iPads say they are Macs
  const insideApp = /FBAN|FBAV|Instagram|WhatsApp|Line\/|; wv\)/.test(ua) || (ios && !/Safari\//.test(ua));
  if (insideApp) return ios ? 'open-safari' : 'open-chrome';
  return ios ? 'ios' : 'prompt';
}

export function setUpInstall(store) {
  const $ = id => document.getElementById(id);
  const kind = detect(navigator.userAgent, {
    touchPoints: navigator.maxTouchPoints,
    standalone: matchMedia('(display-mode: standalone)').matches || navigator.standalone === true,
    wrapper: location.hostname === 'appassets.androidplatform.net',
  });
  let offer = null;          // the browser's saved install prompt; it can be used once
  let ready = false;         // true once a place is chosen
  let dismissed = store.get('installDismissed', false);

  function show() {
    const possible = kind !== 'none' && (kind !== 'prompt' || offer !== null);
    $('install').hidden = !(possible && ready && !dismissed);
    $('install-again').hidden = !(possible && ready && dismissed);
    $('install-button').hidden = kind !== 'prompt';
    $('install-ios').hidden = kind !== 'ios';
    $('install-open').hidden = !kind.startsWith('open-');
    if (kind.startsWith('open-')) {
      $('install-open').textContent = `First open this page in ${kind === 'open-safari' ? 'Safari' : 'Chrome'}: look for “Open in browser” in this app's menu.`;
    }
  }
  function dismiss(value) { dismissed = value; store.set('installDismissed', value); show(); }

  addEventListener('beforeinstallprompt', event => { event.preventDefault(); offer = event; show(); });
  addEventListener('appinstalled', () => { offer = null; show(); });
  $('install-button').addEventListener('click', () => { const event = offer; offer = null; show(); event?.prompt(); });
  $('install-later').addEventListener('click', () => dismiss(true));
  $('install-again').addEventListener('click', () => { dismiss(false); scrollTo(0, 0); });

  return hasPlace => { if (ready !== hasPlace) { ready = hasPlace; show(); } };
}

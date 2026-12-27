// The "Add to home screen?" bar that floats at the bottom. Phones never let a page install itself:
// Android browsers offer a prompt we can open from a button, iPhones only allow the Share menu.

export function detect(ua, { touchPoints = 0, standalone = false, wrapper = false } = {}) {
  if (standalone || wrapper) return 'none';
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);  // iPads say they are Macs
  const insideApp = /FBAN|FBAV|Instagram|WhatsApp|Line\/|; wv\)/.test(ua) || (ios && !/Safari\//.test(ua));
  if (insideApp) return ios ? 'open-safari' : 'open-chrome';
  return ios ? 'ios' : 'prompt';
}

const DELAY_MS = 5000;  // let people see the weather first

// Returns a function to call whenever a forecast is on screen; the first call starts the delay.
export function setUpInstall(store) {
  const $ = id => document.getElementById(id);
  const kind = detect(navigator.userAgent, {
    touchPoints: navigator.maxTouchPoints,
    standalone: matchMedia('(display-mode: standalone)').matches || navigator.standalone === true,
    wrapper: location.hostname === 'appassets.androidplatform.net',
  });
  let offer = null;          // the browser's saved install prompt; it can be used once
  let timer = null, ready = false, help = false;
  let dismissed = store.get('installDismissed', false);

  function show() {
    const possible = ready && kind !== 'none' && (kind !== 'prompt' || offer !== null);
    const visible = possible && !dismissed;
    $('install').hidden = !visible;
    document.body.classList.toggle('floater', visible);
    $('install-again').hidden = !(possible && dismissed);
    // Where the browser can't be asked to install, the button shows how to do it instead.
    $('install-button').hidden = help;
    $('install-ios').hidden = !(help && kind === 'ios');
    $('install-open').hidden = !(help && kind.startsWith('open-'));
    $('install-open').textContent = `First open this page in ${kind === 'open-safari' ? 'Safari' : 'Chrome'}: look for “Open in browser” in this app's menu.`;
  }
  function dismiss(value) { dismissed = value; help = false; store.set('installDismissed', value); show(); }

  addEventListener('beforeinstallprompt', event => { event.preventDefault(); offer = event; show(); });
  addEventListener('appinstalled', () => { offer = null; show(); });
  $('install-button').addEventListener('click', () => {
    if (kind !== 'prompt') { help = true; show(); return; }
    const event = offer;
    offer = null;
    show();
    event?.prompt();
  });
  $('install-later').addEventListener('click', () => dismiss(true));
  $('install-again').addEventListener('click', () => dismiss(false));

  return () => { timer ??= setTimeout(() => { ready = true; show(); }, DELAY_MS); };
}

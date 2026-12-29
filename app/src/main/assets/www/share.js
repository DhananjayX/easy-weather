// Sharing from the footer: WhatsApp, Facebook, copying the link, and a Share button for the rest. Phones open their own share menu, which lists every app the person has.
// Elsewhere, or if that menu fails, a small window offers a few apps and a link to copy.
const APP = { title: 'Easy Weather', text: 'Easy Weather: a simple weather app with no ads.', url: 'https://dhananjayx.github.io/easy-weather/' };
const COPY = 'Copy link';

export function shareLinks({ title, text, url }) {
  const e = encodeURIComponent, message = e(`${text} ${url}`);
  return {
    whatsapp: `https://wa.me/?text=${message}`,
    gmail: `https://mail.google.com/mail/?view=cm&fs=1&su=${e(title)}&body=${message}`,
    x: `https://x.com/intent/post?text=${e(text)}&url=${e(url)}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${e(url)}`,
  };
}

export function setUpShare() {
  const $ = id => document.getElementById(id), dialog = $('share');
  const links = shareLinks(APP);
  for (const [name, href] of Object.entries(links)) $(`share-${name}`).href = href;
  for (const name of ['whatsapp', 'facebook']) $(`quick-${name}`).href = links[name];
  $('share-link').textContent = APP.url;

  function openWindow() { $('share-copy-label').textContent = COPY; dialog.showModal(); }
  $('share-button').addEventListener('click', async () => {
    // The Android app's own screen has no web share menu, so MainActivity adds this one.
    if (window.AndroidShare) { window.AndroidShare.share(APP.title, `${APP.text} ${APP.url}`); return; }
    // Computers have a share menu too, but it rarely lists these apps.
    if (!navigator.share || !matchMedia('(pointer: coarse)').matches) { openWindow(); return; }
    try { await navigator.share(APP); } catch (error) {
      // AbortError: they closed the menu. InvalidStateError: it is already open.
      if (!['AbortError', 'InvalidStateError'].includes(error.name)) openWindow();
    }
  });
  $('quick-copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(APP.url); } catch { openWindow(); return; }   // the window shows the link to copy by hand
    $('quick-copy').classList.add('copied');
    $('quick-status').textContent = 'Link copied';
    setTimeout(() => { $('quick-copy').classList.remove('copied'); $('quick-status').textContent = ''; }, 2000);
  });
  $('share-copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(APP.url);
      $('share-copy-label').textContent = 'Link copied';
    } catch { $('share-copy-label').textContent = 'Couldn’t copy. Select the link below'; }  // some browsers inside apps block copying
  });
  dialog.addEventListener('click', event => { if (event.target === dialog || event.target.closest('a, #share-close')) dialog.close(); });
}

// Scan de code-barres avec la caméra (ZXing, chargé seulement quand on en a besoin).
import { openSheet, closeSheet, toast } from './common.js';

let loading;
function loadZXing() {
  if (window.ZXingBrowser) return Promise.resolve();
  return (loading ||= new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'js/vendor/zxing-browser.min.js';
    s.onload = res; s.onerror = () => { loading = null; rej(new Error('Lecteur indisponible')); };
    document.head.appendChild(s);
  }));
}

// Renvoie le code lu, ou null si annulé.
export async function scan() {
  const sh = openSheet(`<h2 style="margin-top:0">Scanner</h2><video id="v" playsinline muted></video><p class="small">Vise le code-barres, il est lu tout seul.</p><button class="wide" id="stop">Annuler</button>`);
  let controls, done;
  const result = new Promise(r => (done = r));
  sh.querySelector('#stop').onclick = () => done(null);
  document.getElementById('sheet').onclick = e => { if (e.target.id === 'sheet') done(null); };
  try {
    await loadZXing();
    const reader = new window.ZXingBrowser.BrowserMultiFormatReader();
    controls = await reader.decodeFromConstraints({ video: { facingMode: 'environment' } }, sh.querySelector('#v'), (res) => { if (res) done(res.getText()); });
  } catch (e) {
    toast(e.name === 'NotAllowedError' ? 'Autorise la caméra pour scanner.' : 'Caméra indisponible.');
    done(null);
  }
  const code = await result;
  try { controls?.stop(); } catch { /* déjà arrêté */ }
  closeSheet();
  if (code && navigator.vibrate) navigator.vibrate(60);
  return code;
}

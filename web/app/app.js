// Makes the published game an app on phones: it can be put on the home screen, and then opens full screen and works offline.
// tools/site.py adds this to the front page. The local copy never loads it, so edits always show at once.
const phone = matchMedia("(pointer: coarse)").matches, installed = matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches || navigator.standalone === true;
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;

if ((phone || installed) && "serviceWorker" in navigator) navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(e => console.warn("Offline play is off:", e.message));

if (phone && !installed) {
  const line = document.getElementById("install"), ask = document.createElement("button"); ask.type = "button";
  const PHONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 3H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-6M11 18h2M18 2.500v7M14.800 6.500 18 9.700l3.200-3.200"/></svg>', SHARE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.500 9H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1.500M12 15V3M8.500 6.300 12 3l3.500 3.300"/></svg>';
  let offer = null;
  // Android says when it's ready and shows its own prompt. An iPhone has no prompt, so say where the button is.
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); offer = e; ask.innerHTML = `${PHONE}Add to your home screen`; line.replaceChildren(ask); line.hidden = false; });
  ask.onclick = async () => { if (!offer) return; const now = offer; offer = null; line.hidden = true; await now.prompt(); };
  addEventListener("appinstalled", () => { line.hidden = true; });
  if (apple) { const how = document.createElement("p"); how.innerHTML = `${SHARE}<span>To play full screen, tap <b>Share</b>, then <b>Add to Home Screen</b></span>`; line.replaceChildren(how); line.hidden = false; }
}

// Makes the published game an app on phones: it can be put on the home screen, and then opens full screen and works offline.
// tools/site.py adds this to the front page. The local copy never loads it, so edits always show at once.
const phone = matchMedia("(pointer: coarse)").matches, installed = matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches || navigator.standalone === true;
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;

if ((phone || installed) && "serviceWorker" in navigator) navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(e => console.warn("Offline play is off:", e.message));

if (phone && !installed) {
  const line = document.getElementById("install"), ask = document.createElement("button"); ask.type = "button"; ask.className = "link";
  let offer = null;
  // Android says when it's ready and shows its own prompt. An iPhone has no prompt, so say where the button is.
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); offer = e; ask.textContent = "Add to your home screen"; line.replaceChildren(ask); line.hidden = false; });
  ask.onclick = async () => { if (!offer) return; const now = offer; offer = null; line.hidden = true; await now.prompt(); };
  addEventListener("appinstalled", () => { line.hidden = true; });
  if (apple) { line.textContent = "To play full screen, tap Share, then Add to Home Screen."; line.hidden = false; }
}

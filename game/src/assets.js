// GELANGGANG static art assets: AI-painted backdrop and fighter portraits, shipped as
// local files under game/assets/. Loading tolerates missing files — every draw site
// falls back to the procedural render, so the game works with or without the paintings.
export const ART = {
  bg: null, // HTMLImageElement once loaded
  portraits: { sekar: null, bima: null, laras: null, tara: null },
  ready: null, // Promise that settles when every load has finished or failed
};

function loadOne(path) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = path;
  });
}

// Paths resolve against game/index.html (the page), not this module.
export function loadArt() {
  if (ART.ready) return ART.ready;
  ART.ready = (async () => {
    const [bg, sekar, bima, laras, tara] = await Promise.all([
      loadOne('assets/bg-arena.png'),
      loadOne('assets/portrait-sekar.png'),
      loadOne('assets/portrait-bima.png'),
      loadOne('assets/portrait-laras.png'),
      loadOne('assets/portrait-tara.png'),
    ]);
    ART.bg = bg;
    ART.portraits = { sekar, bima, laras, tara };
    return ART;
  })();
  return ART.ready;
}

export function imgReady(img) {
  return !!(img && img.complete && img.naturalWidth > 0);
}

// Draw an image cover-fit into a box (fills the box, crops the overflow, centred).
export function drawCover(ctx, img, x, y, w, h) {
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

/* ------------------------------------------------------------------ *
 *  LOST PICTURE. A phone may take the graphics card away from a page: *
 *  when it was in the background, or when memory runs out. Most       *
 *  pictures and shapes live only there by then (hemat.ts), so the     *
 *  town cannot be put back in place; the page starts again from the   *
 *  last save. Twice in a row within a minute it waits for a finger,   *
 *  so that it never runs round in circles.                            *
 * ------------------------------------------------------------------ */
const KEY = 'cunramor:hilang'
export function jagaGambar(el: HTMLCanvasElement, simpan: () => void) {
  el.addEventListener('webglcontextlost', e => {
    e.preventDefault(); if (document.body.classList.contains('hilang')) return; document.body.classList.add('hilang'); try { simpan() } catch (q) { console.error(q) }
    const lagi = () => location.reload(), now = Date.now(); let last = 0; try { last = +(sessionStorage.getItem(KEY) ?? 0); sessionStorage.setItem(KEY, String(now)) } catch { /* private window */ }
    const b = document.createElement('button'), auto = now - last > 60000; b.type = 'button'; b.textContent = auto ? 'Gambar terputus. Memuat ulang kota...' : 'Gambar terputus lagi. Ketuk untuk memuat ulang'; b.style.cssText = 'position:fixed;inset:0;z-index:99999;border:0;background:#1d2a26;color:#fffaf0;font:600 20px/1.4 system-ui,sans-serif;padding:24px'; b.addEventListener('click', lagi); document.body.append(b)
    if (!auto) return; const pulang = () => { if (!document.hidden) setTimeout(lagi, 900) }; if (document.hidden) document.addEventListener('visibilitychange', pulang, { once: true }); else pulang()
  })
}

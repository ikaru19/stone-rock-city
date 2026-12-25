import { layarSentuh } from './sentuh'
/* ------------------------------------------------------------------ *
 *  ALWAYS LYING DOWN. The game is made for a wide screen. Android     *
 *  lets a page lock the screen (sentuh.ts does that with the first    *
 *  finger), an iPhone does not. So on a touch screen that stands up   *
 *  the whole page is turned a quarter, and everything that asks for   *
 *  the size of the window, for the place of a finger or of a button   *
 *  hears it as if the screen really lay down. Nothing else has to     *
 *  know. Imported first in main.ts: its `resize` comes before others. *
 * ------------------------------------------------------------------ */
const W = Object.getOwnPropertyDescriptor(window, 'innerWidth')!, H = Object.getOwnPropertyDescriptor(window, 'innerHeight')!, D = document.documentElement
// the smaller of the two: a phone makes innerWidth bigger as soon as something sticks out of the page
const wide = () => Math.min(W.get!.call(window) as number, D.clientWidth || Infinity), high = () => Math.min(H.get!.call(window) as number, D.clientHeight || Infinity)
let on = false
/** Is the page turned now? */
export const rebah = () => on
/** Sizes in the style sheets are of the real glass (vw, vh, media queries, the notch), so they change places too. */
const SWAP: Record<string, string> = { vw: 'vh', vh: 'vw', width: 'height', height: 'width', left: 'top', right: 'bottom', top: 'right', bottom: 'left' }
const turned = (css: string) => css.replace(/([\d.])(vw|vh)\b/g, (_, n: string, u: string) => n + SWAP[u]).replace(/safe-area-inset-(left|right|top|bottom)/g, (_, s: string) => 'safe-area-inset-' + SWAP[s]).replace(/@media[^{]*\{/g, m => m.replace(/(min|max)-(width|height)/g, (_, a: string, s: string) => `${a}-${SWAP[s]}`))
const plain = new WeakMap<Element, string>()
function sheets() { for (const e of document.querySelectorAll('style')) { if (!plain.has(e)) { if (!on) continue; plain.set(e, e.textContent ?? '') } const t = on ? turned(plain.get(e)!) : plain.get(e)!; if (e.textContent !== t) e.textContent = t } }
function lie() {
  on = layarSentuh() && high() > wide(); const s = document.body.style; document.documentElement.classList.toggle('rebah', on)
  if (on) { s.position = 'absolute'; s.left = s.top = '0'; s.width = high() + 'px'; s.height = wide() + 'px'; s.transformOrigin = '0 0'; s.transform = `translateX(${wide()}px) rotate(90deg)` } else s.position = s.left = s.top = s.width = s.height = s.transformOrigin = s.transform = ''; sheets()
}
if (layarSentuh()) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, get: () => (on ? high() : wide()) }); Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => (on ? wide() : high()) })
  const M = MouseEvent.prototype, X = Object.getOwnPropertyDescriptor(M, 'clientX')!, Y = Object.getOwnPropertyDescriptor(M, 'clientY')!, box = Element.prototype.getBoundingClientRect
  for (const k of ['clientX', 'x']) Object.defineProperty(M, k, { configurable: true, get(this: MouseEvent) { return on ? Y.get!.call(this) : X.get!.call(this) } }); for (const k of ['clientY', 'y']) Object.defineProperty(M, k, { configurable: true, get(this: MouseEvent) { return on ? wide() - X.get!.call(this) : Y.get!.call(this) } })
  Element.prototype.getBoundingClientRect = function () { const r = box.call(this); return on ? new DOMRect(r.top, wide() - r.right, r.height, r.width) : r }
  addEventListener('resize', lie); addEventListener('orientationchange', () => setTimeout(() => dispatchEvent(new Event('resize')), 250)); lie(); new MutationObserver(l => { if (on && l.some(m => [...m.addedNodes].some(n => n.nodeName === 'STYLE'))) sheets() }).observe(document.head, { childList: true })
}

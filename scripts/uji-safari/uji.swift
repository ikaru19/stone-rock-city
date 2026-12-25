import AppKit
import WebKit
import Darwin
// A window with the same engine as Safari, the size of a phone. Writes down errors, the loading step, memory, and whether the page dies.
let url = CommandLine.arguments[1], secs = Double(CommandLine.arguments.count > 2 ? CommandLine.arguments[2] : "50")!, shot = CommandLine.arguments.count > 3 ? CommandLine.arguments[3] : ""
setvbuf(stdout, nil, _IONBF, 0)
func mem(_ pid: pid_t) -> (Int, Int) { var r = rusage_info_v4(); let ok = withUnsafeMutablePointer(to: &r) { $0.withMemoryRebound(to: rusage_info_t?.self, capacity: 1) { proc_pid_rusage(pid, RUSAGE_INFO_V4, $0) } }; return ok == 0 ? (Int(r.ri_phys_footprint / 1048576), Int(r.ri_lifetime_max_phys_footprint / 1048576)) : (-1, -1) }
final class D: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
  let t0 = Date(); var n = 0
  func t() -> String { String(format: "%5.1f", Date().timeIntervalSince(t0)) }
  func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { n += 1; if n < 40 { print(t(), "HALAMAN", String("\(m.body)".prefix(600))) } }
  func webViewWebContentProcessDidTerminate(_ w: WKWebView) { print(t(), "*** HALAMAN MATI ***") ; exit(3) }
  func webView(_ w: WKWebView, didFail n: WKNavigation!, withError e: Error) { print(t(), "gagal", e) }
}
let app = NSApplication.shared; app.setActivationPolicy(.accessory)
let conf = WKWebViewConfiguration(); conf.websiteDataStore = .nonPersistent(); let d = D()
let js = """
(()=>{const s=m=>webkit.messageHandlers.log.postMessage(String(m)); Object.defineProperty(navigator,'maxTouchPoints',{get:()=>5});
const mm=window.matchMedia.bind(window); window.matchMedia=q=>{ if(/hover: none/.test(q)||/^\\(pointer: *coarse/.test(q)) return {matches:true,media:q,addEventListener(){},addListener(){}}; if(/any-pointer: *fine/.test(q)) return {matches:false,media:q,addEventListener(){},addListener(){}}; return mm(q)};
addEventListener('error',e=>s('ERROR '+(e.message||e.type)+' '+(e.filename||e.target?.src||'')+':'+e.lineno+' '+(e.error?.stack||'').slice(0,300)),true); addEventListener('unhandledrejection',e=>s('REJECT '+(e.reason?.stack||e.reason)));
for(const k of ['error','warn']){const o=console[k]; console[k]=(...a)=>{s(k+' '+a.map(String).join(' ')); o.apply(console,a)}}
addEventListener('webglcontextlost',()=>s('KONTEKS GAMBAR HILANG'),true); let last=''; setInterval(()=>{const e=document.getElementById('step'); const v=(e?.textContent||'')+(document.body?.classList.contains('ready')?' [SIAP]':''); if(v!==last){last=v; s('langkah: '+v)}},200)})()
"""
conf.userContentController.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentStart, forMainFrameOnly: true)); conf.userContentController.add(d, name: "log")
let w = WKWebView(frame: NSRect(x: 0, y: 0, width: 844, height: 390), configuration: conf); w.navigationDelegate = d
w.customUserAgent = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1"
let win = NSWindow(contentRect: NSRect(x: 40, y: 60, width: 844, height: 390), styleMask: [.borderless], backing: .buffered, defer: false); win.contentView = w; win.alphaValue = 0.02; win.ignoresMouseEvents = true; win.orderFrontRegardless()
w.load(URLRequest(url: URL(string: url)!))
var peak = 0; Timer.scheduledTimer(withTimeInterval: 0.25, repeats: true) { _ in
  let a = (w.value(forKey: "_webProcessIdentifier") as? NSNumber)?.int32Value ?? 0, g = (w.value(forKey: "_gpuProcessIdentifier") as? NSNumber)?.int32Value ?? 0, m = mem(a), q = g > 0 ? mem(g) : (0, 0); peak = max(peak, m.0 + max(0, q.0))
  let e = Date().timeIntervalSince(d.t0); if Int(e * 4) % 16 == 0 { print(d.t(), "memori halaman \(m.0) MB (puncak \(m.1)), gambar \(q.0) MB (puncak \(q.1)), bersama paling tinggi \(peak)") }
  if e > secs { if shot.isEmpty { exit(0) }; w.takeSnapshot(with: nil) { i, _ in if let i, let t = i.tiffRepresentation, let b = NSBitmapImageRep(data: t)?.representation(using: .jpeg, properties: [:]) { try? b.write(to: URL(fileURLWithPath: shot)) }; exit(0) } }
}
app.run()

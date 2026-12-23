import SwiftUI
import WebKit
@main struct Yijian: App {
    var body: some Scene {
        WindowGroup("Yijian") {
            Table()
            #if os(macOS)
                .overlay(alignment: .top) {
                    WindowGrip().frame(height: 34)
                }
                .ignoresSafeArea(.container, edges: .top)
                .frame(minWidth: 740,minHeight: 570)
            #endif
        }
        #if os(macOS)
        .windowStyle(.hiddenTitleBar)
        .defaultSize(width: 1120,height: 790)
        .commands { CommandGroup(replacing: .newItem) {} }
        #endif
    }
}
@MainActor func makeTable() -> WKWebView {
    let config = WKWebViewConfiguration()
    #if os(iOS)
    config.mediaTypesRequiringUserActionForPlayback = []
    config.userContentController.add(Impact(), name: "impact")
    #endif
    #if os(macOS)
    config.userContentController.add(MatchToolbar(), name: "matchToolbar")
    config.userContentController.addUserScript(WKUserScript(
        source: "document.documentElement.classList.add('mac')",
        injectionTime: .atDocumentStart, forMainFrameOnly: true))
    #endif
    let web = WKWebView(frame: .zero, configuration: config)
    #if os(iOS)
    web.scrollView.bounces = false
    #endif
    let url = Bundle.main.url(forResource:"index", withExtension:"html", subdirectory:"Web")!
    web.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
    return web
}
#if os(macOS)
struct WindowGrip: NSViewRepresentable {
    final class Grip: NSView {
        override func viewDidMoveToWindow() {
            super.viewDidMoveToWindow()
            window?.titlebarAppearsTransparent = true
            window?.titleVisibility = .hidden
            window?.titlebarSeparatorStyle = .none
        }
        override func hitTest(_ point: NSPoint) -> NSView? {
            window?.toolbar == nil ? super.hitTest(point) : nil
        }
        override func mouseDown(with event: NSEvent) {
            if event.clickCount == 2 { window?.performZoom(nil) }
            else { window?.performDrag(with: event) }
        }
    }
    func makeNSView(context: Context) -> Grip { Grip() }
    func updateNSView(_ view: Grip, context: Context) {}
}
struct Table: NSViewRepresentable {
    func makeNSView(context: Context) -> WKWebView { makeTable() }
    func updateNSView(_ view: WKWebView,context: Context) {}
}
#else
final class Impact: NSObject, WKScriptMessageHandler {
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        if message.frameInfo.isMainFrame { UIImpactFeedbackGenerator(style: .light).impactOccurred() }
    }
}
struct Table: UIViewRepresentable {
    func makeUIView(context: Context) -> WKWebView { makeTable() }
    func updateUIView(_ view: WKWebView,context: Context) {}
}
#endif

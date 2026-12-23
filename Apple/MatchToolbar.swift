#if os(macOS)
import AppKit
import CoreText
import WebKit

/// One native toolbar per game window. Only the main local page can update it.
@MainActor final class MatchToolbar: NSObject, WKScriptMessageHandler, NSToolbarDelegate {
    private typealias ID = NSToolbarItem.Identifier
    private let back = ID("game.back"), heading = ID("game.title")
    private let panel = ID("game.panel"), more = ID("game.options")
    private let audio = ID("game.sound"), camera = ID("game.camera")
    private var soundOn = false
    private var lens = ""
    private let bar = NSToolbar(identifier: "GameToolbar")
    private let title = NSTextField(labelWithString: "")
    private weak var web: WKWebView?
    private var observation: NSKeyValueObservation?
    private var inset: Int?
    private var english = false
    private var folded = false
    private var blocked = false

    // Share the local display outlines with WebKit. Never install a system font.
    private static var faces: [String: NSFont] = [:]
    private func headingFont(_ style: String) -> NSFont {
        guard style == "carving" || style == "ink" || style == "inscription" else {
            if !english, let face = NSFont(name: "PingFangSC-Medium", size: 17) { return face }
            return .systemFont(ofSize: 17, weight: .medium)
        }
        let file = english ? (style == "carving" ? "Folio" : "Script")
                           : (style == "inscription" ? "Chisel" : (style == "ink" ? "Ink" : "Carving"))
        if let face = Self.faces[file] { return face }
        if let url = Bundle.main.url(forResource: file, withExtension: "ttf", subdirectory: "Web") {
            CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
        }
        let font = NSFont(name: "Yijian" + file + "-Regular", size: 20)
            ?? .systemFont(ofSize: 18, weight: .medium)
        Self.faces[file] = font
        return font
    }

    override init() {
        super.init()
        bar.delegate = self
        bar.displayMode = .iconOnly
        bar.centeredItemIdentifiers = [heading]
        title.textColor = NSColor(srgbRed: 0.24, green: 0.14, blue: 0.08, alpha: 1)
        title.alignment = .center
        title.lineBreakMode = .byTruncatingTail
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let page = message.webView, page.url?.isFileURL == true,
              let window = page.window, let state = message.body as? [String: Any],
              let name = state["name"] as? String else { return }
        web = page
        english = state["english"] as? Bool == true
        if name.isEmpty {
            observation = nil
            inset = nil
            if window.toolbar === bar { window.toolbar = nil }
            window.title = english ? "Yijian" : "弈间"
            return
        }
        blocked = state["modal"] as? Bool == true
        folded = state["folded"] as? Bool == true
        window.title = name
        let turn = state["turn"] as? String ?? ""
        soundOn = state["sound"] as? Bool == true
        lens = state["lens"] as? String ?? ""
        let times = state["times"] as? [String] ?? []
        if folded && times.count == 2 {
            let left = state["active"] as? Int == 0
            title.font = .monospacedDigitSystemFont(ofSize: 15, weight: .medium)
            let sides = state["sides"] as? [String] ?? []
            let labels = sides.count == 2 ? sides : ["1", "2"]
            let a = labels[0] + " " + times[0]
            let b = labels[1] + " " + times[1]
            let clocks = NSMutableAttributedString(string: a + "    " + b)
            let active = left ? NSRange(location: 0, length: a.utf16.count) : NSRange(location: a.utf16.count + 4, length: b.utf16.count)
            clocks.addAttributes([.foregroundColor: NSColor(srgbRed: 0.51, green: 0.22, blue: 0.06, alpha: 1), .underlineStyle: NSUnderlineStyle.single.rawValue], range: active)
            title.attributedStringValue = clocks
            title.toolTip = name + " · " + turn
            title.setAccessibilityLabel(turn + " " + times.joined(separator: " / "))
        } else {
            let style = state["face"] as? String ?? "plain"
            let font = headingFont(style)
            let spacing: CGFloat = english ? 0 : (style == "plain" ? (name.count == 2 ? 1.9 : 1.05) : 1.55)
            let heading = NSMutableAttributedString(string: name, attributes: [.font: font])
            if name.utf16.count > 1 && spacing > 0 {
                heading.addAttribute(.kern, value: spacing, range: NSRange(location: 0, length: name.utf16.count - 1))
            }
            title.attributedStringValue = heading
            title.toolTip = nil
            title.setAccessibilityLabel(name)
        }
        title.invalidateIntrinsicContentSize()
        if window.toolbar !== bar {
            window.toolbarStyle = .unified
            window.titleVisibility = .hidden
            window.titlebarAppearsTransparent = true
            window.titlebarSeparatorStyle = .none
            window.toolbar = bar
            bar.isVisible = true
            // Track AppKit's actual safe area, including full-screen transitions.
            observation = window.observe(\.contentLayoutRect, options: [.initial, .new]) { [weak self] _, _ in
                DispatchQueue.main.async { self?.alignContent() }
            }
        }
        if lens.isEmpty, let index = bar.items.firstIndex(where: { $0.itemIdentifier == camera }) {
            bar.removeItem(at: index)
        } else if !lens.isEmpty && !bar.items.contains(where: { $0.itemIdentifier == camera }),
                  let index = bar.items.firstIndex(where: { $0.itemIdentifier == panel }) {
            bar.insertItem(withItemIdentifier: camera, at: index)
        }
        bar.items.forEach(configure)
        alignContent()
    }

    private func alignContent() {
        guard let web, let window = web.window, window.toolbar === bar else { return }
        let top = web.convert(web.bounds, to: nil).maxY
        let height = max(0, Int(ceil(top - window.contentLayoutRect.maxY)))
        guard height != inset else { return }
        inset = height
        web.evaluateJavaScript("document.documentElement.style.setProperty('--toolbar-height','\(height)px')", completionHandler: nil)
    }

    func toolbarDefaultItemIdentifiers(_ toolbar: NSToolbar) -> [NSToolbarItem.Identifier] {
        [back, .flexibleSpace, heading, .flexibleSpace, audio] + (lens.isEmpty ? [] : [camera]) + [panel, more]
    }
    func toolbarAllowedItemIdentifiers(_ toolbar: NSToolbar) -> [NSToolbarItem.Identifier] {
        [back, .flexibleSpace, heading, audio, camera, panel, more]
    }
    func toolbar(_ toolbar: NSToolbar, itemForItemIdentifier id: NSToolbarItem.Identifier,
                 willBeInsertedIntoToolbar flag: Bool) -> NSToolbarItem? {
        let item = NSToolbarItem(itemIdentifier: id)
        if id == heading {
            item.view = title
            item.isBordered = false
        } else {
            item.isNavigational = id == back
            item.isBordered = true
            item.autovalidates = false
            item.target = self
            item.action = #selector(invoke(_:))
        }
        configure(item)
        return item
    }

    private func configure(_ item: NSToolbarItem) {
        let label: String, symbol: String
        switch item.itemIdentifier {
        case back:
            label = english ? "Back to games" : "返回棋桌"
            symbol = "chevron.backward"
        case audio:
            label = english ? (soundOn ? "Mute" : "Enable sound") : (soundOn ? "关闭音效" : "开启音效")
            symbol = soundOn ? "speaker.wave.2" : "speaker.slash"
        case camera:
            label = (english ? "Pieces & view " : "棋具与视角 ") + lens
            symbol = "cube"
        case panel:
            label = english ? (folded ? "Show game panel" : "Hide game panel") : (folded ? "展开对局面板" : "收起对局面板")
            symbol = "sidebar.right"
        case more:
            label = english ? "Game options" : "对局选项"
            symbol = "ellipsis"
        default: return
        }
        if item.label != label {
            item.label = label
            item.toolTip = label
            item.image = NSImage(systemSymbolName: symbol, accessibilityDescription: label)
        }
        item.isEnabled = !blocked
    }

    @objc private func invoke(_ sender: NSToolbarItem) {
        guard !blocked else { return }
        let selector: String
        switch sender.itemIdentifier {
        case back: selector = "> button"
        case audio: selector = ".soundKey"
        case camera: selector = ".lensKey"
        case panel: selector = "[aria-controls]"
        case more: selector = "div button:last-child"
        default: return
        }
        web?.evaluateJavaScript("if(!document.querySelector('dialog[open]'))document.querySelector('.matchBar \(selector)')?.click()", completionHandler: nil)
    }
}
#endif

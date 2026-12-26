import EvenlyCore
import UIKit
import WebKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
  var window: UIWindow?

  func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    let screen = Screen()
    window = UIWindow(frame: UIScreen.main.bounds)
    window?.rootViewController = screen
    window?.makeKeyAndVisible()
    return true
  }

  private var screen: Screen? { window?.rootViewController as? Screen }
  func applicationDidEnterBackground(_ application: UIApplication) { screen?.core?.sleep() }
  func applicationWillEnterForeground(_ application: UIApplication) { screen?.core?.wake() }
}

/// Shows the shared screens and passes messages between them and the core.
final class Screen: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
  private(set) var core: Core?
  private var web: WKWebView!
  private var ready = false

  override func viewDidLoad() {
    super.viewDidLoad()
    view.backgroundColor = UIColor { $0.userInterfaceStyle == .dark ? UIColor(red: 0.082, green: 0.063, blue: 0.122, alpha: 1) : .white }

    let config = WKWebViewConfiguration()
    config.userContentController.add(self, name: "core")
    config.userContentController.add(self, name: "share")
    web = WKWebView(frame: view.bounds, configuration: config)
    web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    web.isOpaque = false
    web.backgroundColor = .clear
    web.scrollView.contentInsetAdjustmentBehavior = .never
    web.navigationDelegate = self
    web.uiDelegate = self
    view.addSubview(web)

    do {
      let core = try Core()
      core.onLine = { [weak self] line in self?.toPage("fromCore", line) }
      self.core = core
      #if DEBUG
        // Only in test builds: lets test/ios.sh use the app without tapping.
        if let line = ProcessInfo.processInfo.environment["EVENLY_TEST"] { core.send(line) }
      #endif
    } catch {
      NSLog("Evenly core failed to start: \(error)")
    }
    if let page = Bundle.main.url(forResource: "index", withExtension: "html") {
      web.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
    }
  }

  private func toPage(_ function: String, _ line: String) {
    guard ready else { return }  // the page asks for the full state once it has loaded
    // As a JSON string, so nothing in the text can be read as code. callAsyncJavaScript would do this for us, but it needs
    // an extra library (libswiftWebKit) that recent simulators lack, and then the app closes when it opens.
    guard let text = try? JSONSerialization.data(withJSONObject: line, options: .fragmentsAllowed) else { return }
    web.evaluateJavaScript("\(function)(\(String(decoding: text, as: UTF8.self)))", completionHandler: nil)
  }

  override func viewSafeAreaInsetsDidChange() {
    super.viewSafeAreaInsetsDidChange()
    updateInsets()
  }

  private func updateInsets() {
    guard ready else { return }
    web.evaluateJavaScript("insets(\(view.safeAreaInsets.top),\(view.safeAreaInsets.bottom))")
  }

  func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) { ready = true }
  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    updateInsets()
    core?.send(#"{"id":0,"cmd":"state"}"#)
  }

  // The page is part of the app. Anything else opens in Safari, never in here.
  func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
    guard let url = action.request.url, !url.isFileURL else { return .allow }
    if url.scheme == "https" { await UIApplication.shared.open(url) }
    return .cancel
  }

  func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
    guard let text = message.body as? String else { return }
    if message.name == "core" { core?.send(text) }
    if message.name == "share" {
      let sheet = UIActivityViewController(activityItems: [text], applicationActivities: nil)
      sheet.popoverPresentationController?.sourceView = view
      sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
      present(sheet, animated: true)
    }
  }
}

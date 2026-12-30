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
  func applicationWillEnterForeground(_ application: UIApplication) { screen?.core?.wake(); screen?.shown() }
  // Also here: just before this, a stopped page still counts as one in the background.
  func applicationDidBecomeActive(_ application: UIApplication) { screen?.shown() }
}

/// Shows the shared screens and passes messages between them and the core.
final class Screen: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler, UIDocumentPickerDelegate {
  private(set) var core: Core?
  private var web: WKWebView!
  private var ready = false
  private var saving: URL?

  override func viewDidLoad() {
    super.viewDidLoad()
    view.backgroundColor = UIColor { $0.userInterfaceStyle == .dark ? UIColor(red: 0.110, green: 0.039, blue: 0.082, alpha: 1) : .white }

    let config = WKWebViewConfiguration()
    config.userContentController.add(self, name: "core")
    config.userContentController.add(self, name: "share")
    config.userContentController.add(self, name: "paste")
    config.userContentController.add(self, name: "save")
    // Shown under You. The same two numbers as in TestFlight and the settings of the iPhone.
    let info = Bundle.main.infoDictionary ?? [:]
    let number = info["CFBundleShortVersionString"] as? String ?? "", build = info["CFBundleVersion"] as? String ?? ""
    config.userContentController.addUserScript(WKUserScript(source: "window.appVersion='\(number) (\(build))'", injectionTime: .atDocumentStart, forMainFrameOnly: true))
    web = WKWebView(frame: view.bounds, configuration: config)
    web.isOpaque = false
    web.backgroundColor = .clear
    web.scrollView.contentInsetAdjustmentBehavior = .never
    web.navigationDelegate = self
    web.uiDelegate = self
    view.addSubview(web)
    NotificationCenter.default.addObserver(self, selector: #selector(keyboardMoved(_:)), name: UIResponder.keyboardWillChangeFrameNotification, object: nil)
    // An iPhone can not stop a screenshot. It can hear of one. The page tells the sender when a photo that opens once was open.
    NotificationCenter.default.addObserver(forName: UIApplication.userDidTakeScreenshotNotification, object: nil, queue: .main) { [weak self] _ in
      guard let self = self, self.ready else { return }
      self.web.evaluateJavaScript("shot()", completionHandler: nil)
    }

    do {
      let core = try Core()
      core.onLine = { [weak self] line in self?.toPage("fromCore", line) }
      self.core = core
      #if DEBUG
        // Only in test builds: lets test/ios.sh use the app without tapping.
        if let line = ProcessInfo.processInfo.environment["EVENLY_TEST"] { core.send(line) }
        if ProcessInfo.processInfo.environment["EVENLY_KEYBOARD"] != nil {
          DispatchQueue.main.asyncAfter(deadline: .now() + 5) { [weak self] in
            guard let self, let window = self.view.window else { return }
            let frame = CGRect(x: 0, y: window.bounds.height - 336, width: window.bounds.width, height: 336)
            NotificationCenter.default.post(name: UIResponder.keyboardWillChangeFrameNotification, object: nil, userInfo: [UIResponder.keyboardFrameEndUserInfoKey: frame])
            DispatchQueue.main.asyncAfter(deadline: .now() + 1) {
              self.web.evaluateJavaScript("innerHeight") { value, _ in print("page \(value ?? 0) of \(window.bounds.height)"); fflush(stdout) }
            }
          }
        }
      #endif
    } catch {
      NSLog("Evenly core failed to start: \(error)")
    }
    load()
  }

  private func load() {
    if let page = Bundle.main.url(forResource: "index", withExtension: "html") {
      web.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
    }
  }

  // To save memory, iPhone can stop the part that draws the page, mostly while the app is in the background. Then load the
  // page again, or the screen stays empty. The core goes on, and tells the page everything once it is there.
  // Not more than three times in a minute: if the page itself is the cause, this would go on without end. Then it waits
  // until someone opens the app again.
  private var gone = false
  private var again: [Date] = []
  func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
    ready = false
    again = again.filter { $0.timeIntervalSinceNow > -60 }
    if UIApplication.shared.applicationState == .background || again.count >= 3 { gone = true } else { again.append(Date()); load() }
  }
  func shown() { if gone { gone = false; load() } }

  private func toPage(_ function: String, _ line: String) {
    guard ready else { return }  // the page asks for the full state once it has loaded
    // As a JSON string, so nothing in the text can be read as code. callAsyncJavaScript would do this for us, but it needs
    // an extra library (libswiftWebKit) that recent simulators lack, and then the app closes when it opens.
    guard let text = try? JSONSerialization.data(withJSONObject: line, options: .fragmentsAllowed) else { return }
    web.evaluateJavaScript("\(function)(\(String(decoding: text, as: UTF8.self)))", completionHandler: nil)
  }

  // The page ends where the keyboard begins, so what someone types in is never behind it.
  private var keyboard: CGFloat = 0
  @objc private func keyboardMoved(_ note: Notification) {
    guard let end = note.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect else { return }
    keyboard = max(0, view.bounds.maxY - view.convert(end, from: nil).minY)
    view.setNeedsLayout()
    updateInsets()
  }

  override func viewDidLayoutSubviews() {
    super.viewDidLayoutSubviews()
    web.frame = CGRect(x: 0, y: 0, width: view.bounds.width, height: view.bounds.height - keyboard)
  }

  override func viewSafeAreaInsetsDidChange() {
    super.viewSafeAreaInsetsDidChange()
    updateInsets()
  }

  private func updateInsets() {
    guard ready else { return }
    web.evaluateJavaScript("insets(\(view.safeAreaInsets.top),\(keyboard > 0 ? 0 : view.safeAreaInsets.bottom))")
  }

  func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) { ready = true }
  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    #if DEBUG
      print("loaded"); fflush(stdout)
    #endif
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
    if message.name == "paste" { toPage("pasted", UIPasteboard.general.string ?? "") }
    if message.name == "save" { saveFile(text) }
    if message.name == "share" {
      let sheet = UIActivityViewController(activityItems: [text], applicationActivities: nil)
      sheet.popoverPresentationController?.sourceView = view
      sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
      present(sheet, animated: true)
    }
  }

  // A backup: iOS asks where to keep the file, on the phone or in a storage app. The page hears whether it is really there.
  private func saveFile(_ message: String) {
    guard let data = message.data(using: .utf8), let parts = try? JSONSerialization.jsonObject(with: data) as? [String: String],
      let name = parts["name"], let text = parts["text"]
    else { return saved(false) }
    let file = FileManager.default.temporaryDirectory.appendingPathComponent((name as NSString).lastPathComponent)
    do { try text.write(to: file, atomically: true, encoding: .utf8) } catch { return saved(false) }
    saving = file
    let picker = UIDocumentPickerViewController(forExporting: [file], asCopy: true)
    picker.delegate = self
    present(picker, animated: true)
  }
  private func saved(_ ok: Bool) { if ready { web.evaluateJavaScript("saved(\(ok))", completionHandler: nil) } }
  func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) { tidy(); saved(!urls.isEmpty) }
  func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) { tidy(); saved(false) }
  private func tidy() { if let file = saving { try? FileManager.default.removeItem(at: file); saving = nil } } // the copy that was only there to hand over
}

import BareKit
import Foundation

/// Runs the shared JavaScript core on its own thread and exchanges lines of JSON with it.
@MainActor
public final class Core {
  private let worklet: Worklet
  private let ipc: IPC
  private let outbox: AsyncStream<Data>.Continuation
  public var onLine: ((String) -> Void)?

  public init() throws {
    worklet = try Worklet()
    ipc = try IPC(worklet: worklet)
    let (lines, outbox) = AsyncStream<Data>.makeStream()
    self.outbox = outbox
    try worklet.start("app.bundle")

    let ipc = self.ipc
    Task.detached { for await line in lines { try? await ipc.write(line) } }  // one at a time, in order
    Task.detached { [weak self] in
      var rest = Data()
      for await chunk in ipc {
        rest.append(chunk)
        while let end = rest.firstIndex(of: 10) {
          let line = String(decoding: rest[rest.startIndex..<end], as: UTF8.self)
          rest = Data(rest[rest.index(after: end)...])
          await self?.deliver(line)
        }
      }
    }

    // Application Support is private to the app. Keep the identity out of backups.
    var dir = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
      .appendingPathComponent("evenly", isDirectory: true)
    try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true,
      attributes: [.protectionKey: FileProtectionType.completeUntilFirstUserAuthentication])
    var values = URLResourceValues()
    values.isExcludedFromBackup = true
    try dir.setResourceValues(values)
    let start = try JSONSerialization.data(withJSONObject: ["cmd": "init", "dir": dir.path])
    send(String(decoding: start, as: UTF8.self))
  }

  private func deliver(_ line: String) { onLine?(line) }

  public func send(_ line: String) { outbox.yield(Data((line + "\n").utf8)) }

  public func sleep() {
    send(#"{"cmd":"sleep"}"#)
    worklet.suspend(linger: 5000)  // a few seconds to finish sending, then iOS pauses us
  }

  public func wake() {
    worklet.resume()
    send(#"{"cmd":"wake"}"#)
  }
}

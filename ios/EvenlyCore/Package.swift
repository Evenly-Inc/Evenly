// swift-tools-version: 6.1
import PackageDescription

// Runs the shared JavaScript core on the JavaScriptCore engine that iOS already has.
// The alternative engine, V8, needs a memory entitlement that free Apple accounts may not get.
//
// BareKit and BareKitBridge are copied unchanged from holepunchto/bare-kit-swift 2.6.1 (Apache-2.0, see licences/).
// That package offers both engines, and Xcode then tries to build two frameworks with the same name. Here there is one.
let package = Package(
  name: "EvenlyCore",
  platforms: [.iOS(.v16)],
  products: [.library(name: "EvenlyCore", targets: ["EvenlyCore"])],
  targets: [
    .binaryTarget(
      name: "BareKitJavaScriptCoreFramework",
      url: "https://github.com/holepunchto/bare-kit-swift/releases/download/v2.6.1/BareKit.JavaScriptCore.xcframework.zip",
      checksum: "bc02164d4642be2c0f82824901243d7b105cd30bdae4efc231a74173c3d96183"),
    .target(name: "BareKitBridge", dependencies: ["BareKitJavaScriptCoreFramework"]),
    .target(name: "BareKit", dependencies: ["BareKitBridge"]),
    .target(name: "EvenlyCore", dependencies: ["BareKit"], swiftSettings: [.swiftLanguageMode(.v5)]),
  ]
)

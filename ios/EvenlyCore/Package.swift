// swift-tools-version: 6.1
import PackageDescription

// Runs the shared JavaScript core on the JavaScriptCore engine that iOS already has.
// The alternative engine, V8, needs a memory entitlement that free Apple accounts may not get.
let package = Package(
  name: "EvenlyCore",
  platforms: [.iOS(.v16)],
  products: [.library(name: "EvenlyCore", targets: ["EvenlyCore"])],
  dependencies: [
    .package(url: "https://github.com/holepunchto/bare-kit-swift", exact: "2.6.1", traits: ["JavaScriptCore"])
  ],
  targets: [
    .target(
      name: "EvenlyCore", dependencies: [.product(name: "BareKit", package: "bare-kit-swift")],
      swiftSettings: [.swiftLanguageMode(.v5)])
  ]
)

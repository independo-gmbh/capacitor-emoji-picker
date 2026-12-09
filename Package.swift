// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "IndependoCapacitorEmojiPicker",
    platforms: [.iOS(.v16)],
    products: [
        .library(
            name: "IndependoCapacitorEmojiPicker",
            targets: ["EmojiPicker"])
    ],
    dependencies: [
        .package(url: "https://github.com/ionic-team/capacitor.git", from: "9.0.0")
    ],
    targets: [
        .target(
            name: "EmojiPicker",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor")
            ],
            path: "ios/Sources/EmojiPicker",
            resources: [.copy("PrivacyInfo.xcprivacy")]),
        .testTarget(
            name: "EmojiPickerTests",
            dependencies: ["EmojiPicker"],
            path: "ios/Tests/EmojiPickerTests")
    ]
)

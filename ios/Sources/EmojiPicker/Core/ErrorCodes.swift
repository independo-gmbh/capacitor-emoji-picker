import Foundation

/// Canonical error codes surfaced by the EmojiPicker plugin, identical on web, Android and iOS.
enum ErrorCodes {
    /// A `present()` call was made while a picker was already active.
    static let alreadyPresenting = "ALREADY_PRESENTING"
    /// The native picker UI could not be presented (e.g. no active view controller, emoji input
    /// mode unavailable); distinct from user cancellation.
    static let nativeUnavailable = "NATIVE_UNAVAILABLE"
    /// The web picker code or its emoji dataset failed to load, or the web bridge did not respond.
    static let webUnavailable = "WEB_UNAVAILABLE"
}

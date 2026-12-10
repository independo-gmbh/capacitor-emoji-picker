import Foundation

/// Close-button configuration for a single `present()` call. Only consulted by presenters that
/// render their own close affordance (currently iOS's native presenter); ignored elsewhere.
struct EmojiCloseButtonOptions {
    /// `"xSmall"`, `"small"`, `"medium"`, or `"large"`.
    let size: String
    /// `"left"`, `"center"`, or `"right"`.
    let position: String
    let hidden: Bool
}

/// Backdrop configuration for a single `present()` call, mirroring Android's
/// `EmojiBackdropOptions` POJO.
struct EmojiBackdropOptions {
    /// Validated `#RGB`/`#RRGGBB`/`#RRGGBBAA` hex string.
    let color: String
    /// Blur radius in px; bucketed to the nearest `UIBlurEffect.Style` (there is no continuous
    /// blur-radius API), see `DefaultEmojiKeyboardPresentationFactory`.
    let blur: Double

    /// Normalizes the raw `backdrop.blur` value from JS, the same way Android does: a finite
    /// number of zero or more is kept as is (fractional values included); anything else, such as a
    /// negative or non-finite number, a boolean, a string or a missing value, becomes `0`.
    static func sanitizedBlur(_ value: Any?) -> Double {
        guard let number = value as? NSNumber, CFGetTypeID(number) != CFBooleanGetTypeID() else {
            return 0
        }
        let blur = number.doubleValue
        return blur.isFinite && blur > 0 ? blur : 0
    }
}

/// Options for a single `present()` call, forwarded from the JS layer down to whichever
/// presenter/factory ends up handling it.
struct EmojiPickerPresentOptions {
    /// `"auto"` or `"web"`.
    let presentation: String
    let closeButton: EmojiCloseButtonOptions
    let backdrop: EmojiBackdropOptions
    /// Only consulted by presenters that render a close affordance; ignored elsewhere.
    let dismissOnBackdropTap: Bool
    /// `"system"`, `"light"`, or `"dark"`.
    let theme: String
    /// Locale for the web picker's emoji dataset, or `nil` for its default. The system emoji keyboard
    /// follows the device and ignores it.
    var locale: String?
    /// Starting skin tone (0-5) for the web picker, or `nil`. Ignored by the system emoji keyboard.
    var skinTone: Int?

    /// Locale codes as `emoji-picker-element-data` and `registerEmojiLocale` use them, e.g. `zh-hant`.
    private static let localePattern = try? NSRegularExpression(pattern: "^[A-Za-z0-9_-]{1,35}$")

    /// Returns the raw `locale` option if it looks like a locale code (letters, digits, `-`, `_`), else
    /// `nil`. The value is written into a hand-built JSON object inside a JS string literal (see
    /// `WebFallbackEmojiPickerPresenter`), so nothing else may pass.
    static func sanitizedLocale(_ value: Any?) -> String? {
        guard let locale = value as? String, let pattern = localePattern else { return nil }
        let range = NSRange(locale.startIndex..<locale.endIndex, in: locale)
        return pattern.firstMatch(in: locale, range: range) != nil ? locale : nil
    }

    /// Returns the raw `skinTone` option if it is a whole number from 0 to 5, else `nil`.
    static func sanitizedSkinTone(_ value: Any?) -> Int? {
        guard let number = value as? NSNumber, CFGetTypeID(number) != CFBooleanGetTypeID() else {
            return nil
        }
        let tone = number.doubleValue
        return (0...5).contains(tone) && tone.rounded() == tone ? Int(tone) : nil
    }
}

/// Performs the platform-specific presentation.
///
/// Kept separate from the Capacitor bridge and service so the native/system emoji keyboard
/// presentation (issue #5) can be implemented without touching plugin wiring or the
/// concurrency-guard logic.
protocol EmojiPickerPresenter {
    /// Presents the picker for the given options and reports the outcome.
    func present(options: EmojiPickerPresentOptions, completion: @escaping (Result<EmojiPickerResult, EmojiPickerError>) -> Void)
}

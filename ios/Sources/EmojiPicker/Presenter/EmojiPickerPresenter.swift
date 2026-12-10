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

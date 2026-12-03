import UIKit

/// A `UITextField` dedicated to emoji selection. Overrides `textInputMode` to force the system's
/// "emoji" keyboard input mode when available.
///
/// UNDOCUMENTED BEHAVIOR: `UIResponder.textInputMode` is a computed property Apple documents as
/// read-only ("the text input mode currently in use"), but overriding it to return a specific
/// `UITextInputMode` is a long-standing (iOS 8+) community technique to steer which keyboard
/// variant becomes active on `becomeFirstResponder()`. Apple does not document or guarantee this
/// keeps working. If a future iOS version stops honoring it, the verification performed by
/// `EmojiKeyboardContainerViewController` after `becomeFirstResponder()` will detect that the
/// active mode's `primaryLanguage` isn't `"emoji"` and the presenter settles `NATIVE_UNAVAILABLE`
/// instead of silently showing the wrong keyboard.
final class EmojiTextField: UITextField {
    override var textInputMode: UITextInputMode? {
        UITextInputMode.activeInputModes.first { $0.primaryLanguage == "emoji" } ?? super.textInputMode
    }
}

/// Real UIKit implementation of `EmojiKeyboardPresentationFactory`. Presents a small, transparent
/// view controller hosting an `EmojiTextField` whose only purpose is to surface the system emoji
/// keyboard and capture what the user types into it.
final class DefaultEmojiKeyboardPresentationFactory: EmojiKeyboardPresentationFactory {
    func create(
        hostViewController: UIViewController,
        options: EmojiPickerPresentOptions,
        listener: EmojiKeyboardPresentationListener
    ) -> EmojiKeyboardPresentationHandle {
        guard hostViewController.presentedViewController == nil else {
            // Presenting on top of an already-presented view controller would be silently
            // ignored/log-warned by UIKit; report unavailable instead of attempting it.
            listener.onUnavailable()
            return NoopHandle()
        }

        let container = EmojiKeyboardContainerViewController(
            listener: listener,
            closeButtonOptions: options.closeButton,
            backdropOptions: options.backdrop,
            dismissOnBackdropTap: options.dismissOnBackdropTap,
            theme: options.theme
        )
        container.modalPresentationStyle = .overFullScreen
        container.modalTransitionStyle = .crossDissolve
        // Themes the container's own view subtree (backdrop, close button tint) - separate from
        // `emojiField.keyboardAppearance` below, which is what the system emoji keyboard itself
        // (a separate window/process) actually honors.
        container.overrideUserInterfaceStyle = Self.resolveInterfaceStyle(options.theme)
        // Must happen AFTER modalPresentationStyle is set: reading `presentationController`
        // lazily creates and caches one matching whatever style was active at that moment. Doing
        // this in the view controller's own init (before this call sets .overFullScreen) caches a
        // default .pageSheet-style presentation controller - with its own opaque backdrop - that
        // the later style change does not replace, which was the actual cause of the white sheet
        // covering the screen regardless of what modalPresentationStyle/backgroundColor said.
        container.presentationController?.delegate = container
        hostViewController.present(container, animated: false)

        return ContainerHandle(container: container)
    }

    private struct NoopHandle: EmojiKeyboardPresentationHandle {
        func dismiss() {}
    }

    /// Maps the JS `theme` string to the container's own trait override. `"system"` (or any
    /// unrecognized value) leaves it `.unspecified`, following the app/OS setting as before.
    fileprivate static func resolveInterfaceStyle(_ theme: String) -> UIUserInterfaceStyle {
        switch theme {
        case "light": return .light
        case "dark": return .dark
        default: return .unspecified
        }
    }

    private final class ContainerHandle: EmojiKeyboardPresentationHandle {
        private weak var container: EmojiKeyboardContainerViewController?

        init(container: EmojiKeyboardContainerViewController) {
            self.container = container
        }

        func dismiss() {
            guard let container = container, container.presentingViewController != nil else { return }
            container.dismiss(animated: false)
        }
    }
}

/// Where the close button docks above the keyboard.
enum EmojiCloseButtonPosition: String {
    case left
    case center
    case right
}

/// The close button's size. Raw values match the wire format from `EmojiCloseButtonOptions.size`.
enum EmojiCloseButtonSize: String {
    case xSmall
    case small
    case medium
    case large

    var pointSize: CGFloat {
        switch self {
        case .xSmall: return 24
        case .small: return 32
        case .medium: return 48
        case .large: return 64
        }
    }

    /// Keeps the glyph proportional to the button - matches the 64pt/24pt ratio the button
    /// shipped with before sizing became configurable.
    var symbolPointSize: CGFloat {
        pointSize * 0.375
    }
}

/// Distinguishes real emoji characters from plain text, so input captured after the user manually
/// switches away from the forced emoji keyboard (there is no documented API to prevent that
/// switch) can be filtered out instead of being reported as a picked emoji.
extension Character {
    var isEmoji: Bool {
        isSimpleEmoji || isCombinedIntoEmoji
    }

    /// A single scalar that is itself presented as an emoji (excludes plain digits/punctuation
    /// that merely have the Unicode `Emoji` property for use in keycap sequences).
    private var isSimpleEmoji: Bool {
        guard let firstScalar = unicodeScalars.first else { return false }
        return firstScalar.properties.isEmojiPresentation || firstScalar.value > 0x238C
    }

    /// A multi-scalar grapheme cluster (ZWJ sequence, flag, skin-tone modifier, keycap) whose
    /// first scalar participates in emoji composition.
    private var isCombinedIntoEmoji: Bool {
        unicodeScalars.count > 1 && unicodeScalars.contains { $0.properties.isEmoji }
    }
}

package app.independo.capacitoremojipicker.core;

/**
 * Options for a single {@code present()} call, forwarded from the Capacitor bridge down to whichever
 * presenter ends up handling it. Mirrors the iOS `EmojiPickerPresentOptions` struct; every value is
 * already validated/defaulted by {@code EmojiPicker#present}.
 */
public final class EmojiPickerPresentOptions {
    /** {@code "auto"} or {@code "web"}. */
    public final String presentation;
    public final EmojiCloseButtonOptions closeButton;
    public final EmojiBackdropOptions backdrop;
    public final boolean dismissOnBackdropTap;
    /** {@code "system"}, {@code "light"}, or {@code "dark"}. */
    public final String theme;

    public EmojiPickerPresentOptions(
        String presentation,
        EmojiCloseButtonOptions closeButton,
        EmojiBackdropOptions backdrop,
        boolean dismissOnBackdropTap,
        String theme
    ) {
        this.presentation = presentation;
        this.closeButton = closeButton;
        this.backdrop = backdrop;
        this.dismissOnBackdropTap = dismissOnBackdropTap;
        this.theme = theme;
    }
}

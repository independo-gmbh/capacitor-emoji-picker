package app.independo.capacitoremojipicker.core;

import java.util.regex.Pattern;

/**
 * Options for a single {@code present()} call, forwarded from the Capacitor bridge down to whichever
 * presenter ends up handling it. Mirrors the iOS `EmojiPickerPresentOptions` struct; every value is
 * already validated/defaulted by {@code EmojiPicker#present}.
 */
public final class EmojiPickerPresentOptions {

    /** Locale codes as `emoji-picker-element-data` and `registerEmojiLocale` use them, e.g. {@code zh-hant}. */
    private static final Pattern LOCALE_PATTERN = Pattern.compile("^[A-Za-z0-9_-]{1,35}$");

    /** {@code "auto"} or {@code "web"}. */
    public final String presentation;
    public final EmojiCloseButtonOptions closeButton;
    public final EmojiBackdropOptions backdrop;
    public final boolean dismissOnBackdropTap;
    /** {@code "system"}, {@code "light"}, or {@code "dark"}. */
    public final String theme;
    /**
     * Locale for the web picker's emoji dataset, or {@code null} for its default. The native picker
     * follows the device locale and ignores it.
     */
    public final String locale;
    /** Starting skin tone (0-5) for the web picker, or {@code null}. Ignored by the native picker. */
    public final Integer skinTone;

    public EmojiPickerPresentOptions(
        String presentation,
        EmojiCloseButtonOptions closeButton,
        EmojiBackdropOptions backdrop,
        boolean dismissOnBackdropTap,
        String theme
    ) {
        this(presentation, closeButton, backdrop, dismissOnBackdropTap, theme, null, null);
    }

    public EmojiPickerPresentOptions(
        String presentation,
        EmojiCloseButtonOptions closeButton,
        EmojiBackdropOptions backdrop,
        boolean dismissOnBackdropTap,
        String theme,
        String locale,
        Integer skinTone
    ) {
        this.presentation = presentation;
        this.closeButton = closeButton;
        this.backdrop = backdrop;
        this.dismissOnBackdropTap = dismissOnBackdropTap;
        this.theme = theme;
        this.locale = locale;
        this.skinTone = skinTone;
    }

    /**
     * Returns the raw {@code locale} option if it looks like a locale code (letters, digits, {@code -},
     * {@code _}), else {@code null}. The value is written into a hand-built JSON object inside a JS
     * string literal (see {@code WebFallbackEmojiPickerPresenter}), so nothing else may pass.
     */
    public static String sanitizeLocale(Object value) {
        return value instanceof String && LOCALE_PATTERN.matcher((String) value).matches() ? (String) value : null;
    }

    /** Returns the raw {@code skinTone} option if it is a whole number from 0 to 5, else {@code null}. */
    public static Integer sanitizeSkinTone(Object value) {
        if (!(value instanceof Number)) {
            return null;
        }
        double tone = ((Number) value).doubleValue();
        return tone >= 0 && tone <= 5 && tone == Math.rint(tone) ? (int) tone : null;
    }
}

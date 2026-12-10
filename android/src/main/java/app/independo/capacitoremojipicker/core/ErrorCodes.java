package app.independo.capacitoremojipicker.core;

/** Canonical error codes surfaced by the EmojiPicker plugin, identical on web, Android and iOS. */
public final class ErrorCodes {

    /** A `present()` call was made while a picker was already active. */
    public static final String ALREADY_PRESENTING = "ALREADY_PRESENTING";
    /** The native picker UI could not be presented (e.g. no active Activity); distinct from user cancellation. */
    public static final String NATIVE_UNAVAILABLE = "NATIVE_UNAVAILABLE";
    /** The web picker code or its emoji dataset failed to load, or the web bridge did not respond. */
    public static final String WEB_UNAVAILABLE = "WEB_UNAVAILABLE";

    private ErrorCodes() {}
}

import { CapacitorException } from '@capacitor/core';
import type { ExceptionCode } from '@capacitor/core';

import type { EmojiPickerErrorCode } from '../definitions';

/** Canonical error codes surfaced by the EmojiPicker plugin, identical on web, Android and iOS. */
export const ErrorCodes: { readonly [K in EmojiPickerErrorCode]: K } = {
    /** A `present()` call was made while a picker was already active. */
    ALREADY_PRESENTING: 'ALREADY_PRESENTING',
    /** The native picker UI could not be presented; distinct from user cancellation. */
    NATIVE_UNAVAILABLE: 'NATIVE_UNAVAILABLE',
    /** The web picker code or its emoji dataset failed to load, or the native web bridge did not respond. */
    WEB_UNAVAILABLE: 'WEB_UNAVAILABLE',
};

/**
 * Creates the error `present()` rejects with on web. It has the same shape as a native rejection
 * in JS: a `CapacitorException` whose `code` and `message` are both the error code.
 */
export function createEmojiPickerError(code: EmojiPickerErrorCode): CapacitorException {
    // Capacitor types `code` as its own `ExceptionCode` enum; plugin-specific codes are plain
    // strings at runtime, the same as native `call.reject(code, code)` produces.
    return new CapacitorException(code, code as unknown as ExceptionCode);
}

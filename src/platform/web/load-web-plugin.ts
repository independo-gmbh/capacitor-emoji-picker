import { createEmojiPickerError, ErrorCodes } from '../../core/error-codes';
import type { EmojiPickerWeb } from '../../web';

/** The load in progress or done, shared by every caller; cleared after a failure. */
let loading: Promise<EmojiPickerWeb> | undefined;

/**
 * Loads the lazily bundled web implementation. A failed chunk load (for example the first open
 * while offline) rejects with `WEB_UNAVAILABLE` instead of the raw import error.
 *
 * Capacitor keeps the implementation only once a load has finished, so `present()` calls made
 * before that each ask for one. They share a single load and instance here, so the instance's
 * service can reject the overlapping call with `ALREADY_PRESENTING`. A failed load is not kept,
 * so the next call tries again.
 */
export function loadWebPlugin(): Promise<EmojiPickerWeb> {
    loading ??= importWebPlugin().catch((error: unknown) => {
        loading = undefined;
        throw error;
    });
    return loading;
}

async function importWebPlugin(): Promise<EmojiPickerWeb> {
    let module: typeof import('../../web');
    try {
        module = await import('../../web');
    } catch {
        throw createEmojiPickerError(ErrorCodes.WEB_UNAVAILABLE);
    }
    return new module.EmojiPickerWeb();
}

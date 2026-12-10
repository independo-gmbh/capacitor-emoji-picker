import { Capacitor } from '@capacitor/core';

import type { EmojiPickerErrorCode, EmojiPickerOptions } from '../../definitions';
import { ErrorCodes } from '../../core/error-codes';
import { WebEmojiPickerPresenter } from './WebEmojiPickerPresenter';

declare global {
    interface Window {
        __CapacitorEmojiPickerPresentWeb?: (requestId: string, optionsJson: string) => boolean;
        __CapacitorEmojiPickerDismissWeb?: (requestId: string) => void;
        CapacitorEmojiPickerAndroidBridge?: {
            onWebResult: (requestId: string, emoji: string | null, error: string | null) => void;
        };
        webkit?: {
            messageHandlers?: {
                capacitorEmojiPickerBridge?: {
                    postMessage: (message: { requestId: string; emoji: string | null; error: string | null }) => void;
                };
            };
        };
    }
}

/** Whether a native bridge object is present that can receive the result. */
function canReportResult(): boolean {
    return Boolean(window.CapacitorEmojiPickerAndroidBridge || window.webkit?.messageHandlers?.capacitorEmojiPickerBridge);
}

function reportResult(requestId: string, emoji: string | null, error: string | null): void {
    if (window.CapacitorEmojiPickerAndroidBridge) {
        window.CapacitorEmojiPickerAndroidBridge.onWebResult(requestId, emoji, error);
        return;
    }
    window.webkit?.messageHandlers?.capacitorEmojiPickerBridge?.postMessage({ requestId, emoji, error });
}

/**
 * Maps an error thrown by the web picker to the code reported to native. The web picker only
 * fails when its code or dataset cannot load, so every failure is `WEB_UNAVAILABLE`; a raw JS
 * error message is not a documented error code and must not leak to callers as if it were one.
 */
function toErrorCode(_error: unknown): EmojiPickerErrorCode {
    return ErrorCodes.WEB_UNAVAILABLE;
}

/**
 * Registers the native↔JS bridge iOS/Android use when a caller explicitly requests
 * `presentation: 'web'`: native evaluates `window.__CapacitorEmojiPickerPresentWeb` to run the
 * same bottom-sheet picker used in pure-browser contexts inside the app's own webview, and
 * this reports the outcome back over whichever platform bridge object is present. No-op outside
 * a native platform (there's nothing to report back to) and safe to call more than once.
 */
export function registerNativeWebBridge(createPresenter: () => WebEmojiPickerPresenter = () => new WebEmojiPickerPresenter()): void {
    if (!Capacitor.isNativePlatform() || window.__CapacitorEmojiPickerPresentWeb) {
        return;
    }

    const pending = new Map<string, AbortController>();

    // Returns `true` once a result is guaranteed to be reported back for `requestId`. Native treats
    // any other evaluation result (`false`, or an exception because this function is missing)
    // as `WEB_UNAVAILABLE` right away instead of waiting for a result that would never come.
    window.__CapacitorEmojiPickerPresentWeb = (requestId: string, optionsJson: string): boolean => {
        if (!canReportResult()) {
            return false;
        }
        try {
            const options: EmojiPickerOptions = optionsJson ? JSON.parse(optionsJson) : {};
            const controller = new AbortController();
            pending.set(requestId, controller);

            createPresenter()
                .present(options, { signal: controller.signal })
                .then((result) => {
                    pending.delete(requestId);
                    reportResult(requestId, result.emoji, null);
                })
                .catch((error: unknown) => {
                    pending.delete(requestId);
                    reportResult(requestId, null, toErrorCode(error));
                });
        } catch {
            reportResult(requestId, null, ErrorCodes.WEB_UNAVAILABLE);
        }
        return true;
    };

    window.__CapacitorEmojiPickerDismissWeb = (requestId: string) => {
        pending.get(requestId)?.abort();
        pending.delete(requestId);
    };
}

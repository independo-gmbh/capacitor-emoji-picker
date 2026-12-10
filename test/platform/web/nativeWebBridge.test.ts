import { Capacitor } from '@capacitor/core';

import type { EmojiPickerElement } from '../../../src/platform/web/WebEmojiPickerPresenter';
import { WebEmojiPickerPresenter } from '../../../src/platform/web/WebEmojiPickerPresenter';
import { registerNativeWebBridge } from '../../../src/platform/web/nativeWebBridge';

const ANIMATION_MS = 200;

// Encoding the real dataset reads it through a `FileReader`, which these fake timers would stall.
jest.mock('../../../src/platform/web/emoji-data-source', () => ({
    getEmojiDataSourceUrl: (locale: string) => Promise.resolve({ locale, url: `data:application/json;base64,${locale}` }),
}));

/**
 * `WebEmojiPickerPresenter.present()` has multiple internal `await`s before the dialog is
 * appended (picker creation, then data-source resolution), so draining a single microtask isn't
 * enough to reach that point.
 */
const flush = async (): Promise<void> => {
    for (let i = 0; i < 10; i += 1) {
        await Promise.resolve();
    }
};

async function advancePastCloseAnimation(): Promise<void> {
    jest.advanceTimersByTime(ANIMATION_MS);
    await flush();
}

function createFakePicker(): EmojiPickerElement {
    return document.createElement('emoji-picker') as unknown as EmojiPickerElement;
}

describe('registerNativeWebBridge', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        jest.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
        delete (window as unknown as Record<string, unknown>).__CapacitorEmojiPickerPresentWeb;
        delete (window as unknown as Record<string, unknown>).__CapacitorEmojiPickerDismissWeb;
        delete (window as unknown as Record<string, unknown>).CapacitorEmojiPickerAndroidBridge;
        delete (window as unknown as Record<string, unknown>).webkit;
    });

    afterEach(() => {
        jest.useRealTimers();
        jest.restoreAllMocks();
        document.body.innerHTML = '';
    });

    it('does not register bridge functions outside a native platform', () => {
        (Capacitor.isNativePlatform as jest.Mock).mockReturnValue(false);

        registerNativeWebBridge();

        expect(window.__CapacitorEmojiPickerPresentWeb).toBeUndefined();
    });

    it('reports the selected emoji back through the Android bridge object', async () => {
        const picker = createFakePicker();
        const onWebResult = jest.fn();
        (window as unknown as Record<string, unknown>).CapacitorEmojiPickerAndroidBridge = { onWebResult };

        registerNativeWebBridge(() => new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(picker) }));
        window.__CapacitorEmojiPickerPresentWeb?.('req-1', JSON.stringify({ dismissOnBackdropTap: true }));
        await flush();

        picker.dispatchEvent(new CustomEvent('emoji-click', { detail: { unicode: '😀' } }));
        await advancePastCloseAnimation();
        await flush();

        expect(onWebResult).toHaveBeenCalledWith('req-1', '😀', null);
    });

    it('reports a null emoji through the iOS message handler when dismissed via the dismiss bridge function', async () => {
        const picker = createFakePicker();
        const postMessage = jest.fn();
        (window as unknown as Record<string, unknown>).webkit = { messageHandlers: { capacitorEmojiPickerBridge: { postMessage } } };

        registerNativeWebBridge(() => new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(picker) }));
        window.__CapacitorEmojiPickerPresentWeb?.('req-2', JSON.stringify({}));
        await flush();

        window.__CapacitorEmojiPickerDismissWeb?.('req-2');
        await advancePastCloseAnimation();
        await flush();

        expect(postMessage).toHaveBeenCalledWith({ requestId: 'req-2', emoji: null, error: null });
    });

    it('reports WEB_UNAVAILABLE when the picker element fails to load', async () => {
        const onWebResult = jest.fn();
        (window as unknown as Record<string, unknown>).CapacitorEmojiPickerAndroidBridge = { onWebResult };

        registerNativeWebBridge(
            () => new WebEmojiPickerPresenter({ createPickerElement: () => Promise.reject(new Error('boom')) })
        );
        window.__CapacitorEmojiPickerPresentWeb?.('req-3', JSON.stringify({}));
        await flush();
        await flush();
        await flush();

        expect(onWebResult).toHaveBeenCalledWith('req-3', null, 'WEB_UNAVAILABLE');
    });

    it('reports WEB_UNAVAILABLE synchronously without throwing when given malformed JSON', () => {
        const onWebResult = jest.fn();
        (window as unknown as Record<string, unknown>).CapacitorEmojiPickerAndroidBridge = { onWebResult };

        registerNativeWebBridge();

        expect(() => window.__CapacitorEmojiPickerPresentWeb?.('req-4', 'not valid json')).not.toThrow();
        expect(onWebResult).toHaveBeenCalledWith('req-4', null, 'WEB_UNAVAILABLE');
    });

    it('maps an unknown error message to WEB_UNAVAILABLE', async () => {
        const onWebResult = jest.fn();
        (window as unknown as Record<string, unknown>).CapacitorEmojiPickerAndroidBridge = { onWebResult };
        const presenter = new WebEmojiPickerPresenter();
        jest.spyOn(presenter, 'present').mockRejectedValue(new Error('boom'));

        registerNativeWebBridge(() => presenter);
        window.__CapacitorEmojiPickerPresentWeb?.('req-5', JSON.stringify({}));
        await flush();

        expect(onWebResult).toHaveBeenCalledWith('req-5', null, 'WEB_UNAVAILABLE');
    });

    it('acknowledges a started presentation by returning true', () => {
        (window as unknown as Record<string, unknown>).CapacitorEmojiPickerAndroidBridge = { onWebResult: jest.fn() };
        registerNativeWebBridge(() => new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(createFakePicker()) }));

        expect(window.__CapacitorEmojiPickerPresentWeb?.('req-6', JSON.stringify({}))).toBe(true);
    });

    it('returns false and opens nothing when no native bridge can receive the result', async () => {
        const present = jest.fn();
        registerNativeWebBridge(() => ({ present }) as unknown as WebEmojiPickerPresenter);

        expect(window.__CapacitorEmojiPickerPresentWeb?.('req-7', JSON.stringify({}))).toBe(false);
        await flush();
        expect(present).not.toHaveBeenCalled();
    });

    it('passes the locale and skin tone native forwards on to the web picker', () => {
        (window as unknown as Record<string, unknown>).CapacitorEmojiPickerAndroidBridge = { onWebResult: jest.fn() };
        const present = jest.fn(() => new Promise(() => undefined));
        registerNativeWebBridge(() => ({ present }) as unknown as WebEmojiPickerPresenter);

        window.__CapacitorEmojiPickerPresentWeb?.('req-8', JSON.stringify({ theme: 'dark', locale: 'de', skinTone: 2 }));

        expect(present).toHaveBeenCalledWith(expect.objectContaining({ locale: 'de', skinTone: 2 }), expect.anything());
    });

    it('is idempotent across multiple calls', () => {
        registerNativeWebBridge();
        const firstFn = window.__CapacitorEmojiPickerPresentWeb;
        registerNativeWebBridge();

        expect(window.__CapacitorEmojiPickerPresentWeb).toBe(firstFn);
    });
});

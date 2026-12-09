import { ErrorCodes } from '../../../src/core/error-codes';
import type { EmojiPickerElement } from '../../../src/platform/web/WebEmojiPickerPresenter';
import { WebEmojiPickerPresenter } from '../../../src/platform/web/WebEmojiPickerPresenter';

const ANIMATION_MS = 200;

// Encoding the real dataset reads it through a `FileReader`, which these fake timers would stall.
jest.mock('../../../src/platform/web/emoji-data-source', () => ({
    getEmojiDataSourceUrl: (locale: string) => Promise.resolve({ locale, url: `data:application/json;base64,${locale}` }),
}));

function createFakePicker(): EmojiPickerElement {
    return document.createElement('emoji-picker') as unknown as EmojiPickerElement;
}

function dialogCount(): number {
    return document.body.children.length;
}

/**
 * `present()` now has two internal `await`s before the dialog is appended (picker creation, then
 * data-source resolution), so draining a single microtask isn't enough to reach that point.
 */
const flush = async (): Promise<void> => {
    for (let i = 0; i < 10; i += 1) {
        await Promise.resolve();
    }
};

/** Advances past the presenter's close-animation timer and lets its `finish` microtask run. */
async function advancePastCloseAnimation(): Promise<void> {
    jest.advanceTimersByTime(ANIMATION_MS);
    await flush();
}

describe('WebEmojiPickerPresenter', () => {
    beforeEach(() => {
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
        document.body.innerHTML = '';
    });

    it('resolves with the selected unicode and removes the dialog', async () => {
        const picker = createFakePicker();
        const presenter = new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(picker) });

        const resultPromise = presenter.present();
        await flush();
        picker.dispatchEvent(new CustomEvent('emoji-click', { detail: { unicode: '👍🏽' } }));
        await advancePastCloseAnimation();

        await expect(resultPromise).resolves.toEqual({ emoji: '👍🏽' });
        expect(dialogCount()).toBe(0);
    });

    it('passes through multi-code-point emoji unchanged', async () => {
        const picker = createFakePicker();
        const presenter = new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(picker) });

        const resultPromise = presenter.present();
        await flush();
        picker.dispatchEvent(new CustomEvent('emoji-click', { detail: { unicode: '🏳️‍🌈' } }));
        await advancePastCloseAnimation();

        await expect(resultPromise).resolves.toEqual({ emoji: '🏳️‍🌈' });
    });

    it('resolves with a null emoji exactly once when the backdrop is tapped', async () => {
        const picker = createFakePicker();
        const presenter = new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(picker) });

        const resultPromise = presenter.present();
        await flush();

        const dialog = document.body.firstElementChild as HTMLElement;
        dialog.dispatchEvent(new Event('pointerdown'));
        dialog.dispatchEvent(new MouseEvent('click'));
        // A second tap after dismissal must not throw or resolve a second time.
        dialog.dispatchEvent(new Event('pointerdown'));
        dialog.dispatchEvent(new MouseEvent('click'));
        await advancePastCloseAnimation();

        await expect(resultPromise).resolves.toEqual({ emoji: null });
        expect(dialogCount()).toBe(0);
    });

    it('does not dismiss on backdrop tap when dismissOnBackdropTap is false', async () => {
        const picker = createFakePicker();
        const presenter = new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(picker) });

        const resultPromise = presenter.present({ dismissOnBackdropTap: false });
        await flush();

        const dialog = document.body.firstElementChild as HTMLElement;
        dialog.dispatchEvent(new Event('pointerdown'));
        dialog.dispatchEvent(new MouseEvent('click'));
        await flush();

        // Still open: the backdrop tap must not have dismissed it.
        expect(dialogCount()).toBe(1);

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        await advancePastCloseAnimation();

        await expect(resultPromise).resolves.toEqual({ emoji: null });
    });

    it('resolves with a null emoji when Escape is pressed', async () => {
        const picker = createFakePicker();
        const presenter = new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(picker) });

        const resultPromise = presenter.present();
        await flush();
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        await advancePastCloseAnimation();

        await expect(resultPromise).resolves.toEqual({ emoji: null });
        expect(dialogCount()).toBe(0);
    });

    it('does not leave stale DOM nodes across repeated open/close cycles', async () => {
        for (let i = 0; i < 3; i += 1) {
            const picker = createFakePicker();
            const presenter = new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(picker) });
            const resultPromise = presenter.present();
            await flush();
            picker.dispatchEvent(new CustomEvent('emoji-click', { detail: { unicode: '😀' } }));
            await advancePastCloseAnimation();
            await resultPromise;
        }

        expect(dialogCount()).toBe(0);
    });

    describe('theme', () => {
        function mockPrefersDark(matches: boolean): void {
            (window.matchMedia as unknown as jest.Mock) = jest.fn().mockReturnValue({ matches } as MediaQueryList);
        }

        afterEach(() => {
            jest.restoreAllMocks();
        });

        it('resolves system theme to dark when the OS prefers dark', async () => {
            mockPrefersDark(true);
            const picker = createFakePicker();
            const presenter = new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(picker) });

            const resultPromise = presenter.present({ theme: 'system' });
            await flush();

            const dialog = document.body.firstElementChild as HTMLElement;
            expect(picker.classList.contains('dark')).toBe(true);
            expect(dialog.classList.contains('emoji-picker-sheet--dark')).toBe(true);

            picker.dispatchEvent(new CustomEvent('emoji-click', { detail: { unicode: '😀' } }));
            await advancePastCloseAnimation();
            await resultPromise;
        });

        it('resolves system theme (the default) to light when the OS prefers light', async () => {
            mockPrefersDark(false);
            const picker = createFakePicker();
            const presenter = new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(picker) });

            const resultPromise = presenter.present();
            await flush();

            const dialog = document.body.firstElementChild as HTMLElement;
            expect(picker.classList.contains('light')).toBe(true);
            expect(dialog.classList.contains('emoji-picker-sheet--light')).toBe(true);

            picker.dispatchEvent(new CustomEvent('emoji-click', { detail: { unicode: '😀' } }));
            await advancePastCloseAnimation();
            await resultPromise;
        });

        it('forces dark theme regardless of the OS preference', async () => {
            mockPrefersDark(false);
            const picker = createFakePicker();
            const presenter = new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(picker) });

            const resultPromise = presenter.present({ theme: 'dark' });
            await flush();

            const dialog = document.body.firstElementChild as HTMLElement;
            expect(picker.classList.contains('dark')).toBe(true);
            expect(dialog.classList.contains('emoji-picker-sheet--dark')).toBe(true);

            picker.dispatchEvent(new CustomEvent('emoji-click', { detail: { unicode: '😀' } }));
            await advancePastCloseAnimation();
            await resultPromise;
        });

        it('sets an explicit dark background on the picker rather than the unreliable Canvas keyword', async () => {
            const picker = createFakePicker();
            const presenter = new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(picker) });

            const resultPromise = presenter.present({ theme: 'dark' });
            await flush();
            expect(picker.style.getPropertyValue('--background')).toBe('#222');

            picker.dispatchEvent(new CustomEvent('emoji-click', { detail: { unicode: '😀' } }));
            await advancePastCloseAnimation();
            await resultPromise;
        });

        it('sets an explicit light background on the picker rather than the unreliable Canvas keyword', async () => {
            const picker = createFakePicker();
            const presenter = new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(picker) });

            const resultPromise = presenter.present({ theme: 'light' });
            await flush();
            expect(picker.style.getPropertyValue('--background')).toBe('#fff');

            picker.dispatchEvent(new CustomEvent('emoji-click', { detail: { unicode: '😀' } }));
            await advancePastCloseAnimation();
            await resultPromise;
        });

        it('forces light theme regardless of the OS preference', async () => {
            mockPrefersDark(true);
            const picker = createFakePicker();
            const presenter = new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(picker) });

            const resultPromise = presenter.present({ theme: 'light' });
            await flush();

            const dialog = document.body.firstElementChild as HTMLElement;
            expect(picker.classList.contains('light')).toBe(true);
            expect(dialog.classList.contains('emoji-picker-sheet--light')).toBe(true);

            picker.dispatchEvent(new CustomEvent('emoji-click', { detail: { unicode: '😀' } }));
            await advancePastCloseAnimation();
            await resultPromise;
        });
    });

    it('sets the bundled data source on the picker element', async () => {
        const picker = createFakePicker();
        const presenter = new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(picker) });

        const resultPromise = presenter.present();
        await flush();
        expect(picker.dataSource).toBe('data:application/json;base64,en');

        picker.dispatchEvent(new CustomEvent('emoji-click', { detail: { unicode: '😀' } }));
        await advancePastCloseAnimation();
        await resultPromise;
    });

    it('sets dialog accessibility attributes on the sheet', async () => {
        const picker = createFakePicker();
        const presenter = new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(picker) });

        const resultPromise = presenter.present();
        await flush();

        const dialog = document.body.firstElementChild as HTMLElement;
        expect(dialog.tagName).toBe('DIALOG');
        expect(dialog.getAttribute('role')).toBe('dialog');
        expect(dialog.getAttribute('aria-modal')).toBe('true');
        expect(dialog.getAttribute('aria-label')).toBeTruthy();

        picker.dispatchEvent(new CustomEvent('emoji-click', { detail: { unicode: '😀' } }));
        await advancePastCloseAnimation();
        await resultPromise;
    });

    it('restores focus to the previously focused element after dismissal', async () => {
        const trigger = document.createElement('button');
        document.body.appendChild(trigger);
        trigger.focus();
        expect(document.activeElement).toBe(trigger);

        const picker = createFakePicker();
        const presenter = new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(picker) });

        const resultPromise = presenter.present();
        await flush();

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        await advancePastCloseAnimation();

        await expect(resultPromise).resolves.toEqual({ emoji: null });
        expect(document.activeElement).toBe(trigger);
    });

    it('rejects with WEB_UNAVAILABLE when createPickerElement fails', async () => {
        const presenter = new WebEmojiPickerPresenter({
            createPickerElement: () => Promise.reject(new Error('chunk load failed')),
        });

        await expect(presenter.present()).rejects.toMatchObject({ code: ErrorCodes.WEB_UNAVAILABLE });
    });

    it('rejects with WEB_UNAVAILABLE and closes the sheet when the emoji database fails to load', async () => {
        const picker = Object.assign(createFakePicker(), {
            database: { ready: () => Promise.reject(new Error('IndexedDB unavailable')) },
        });
        const presenter = new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(picker) });

        const resultPromise = presenter.present();
        const outcome = expect(resultPromise).rejects.toMatchObject({ code: ErrorCodes.WEB_UNAVAILABLE });
        await flush();
        await advancePastCloseAnimation();

        await outcome;
        expect(dialogCount()).toBe(0);
    });

    it('keeps the sheet open while the emoji database loads successfully', async () => {
        const picker = Object.assign(createFakePicker(), { database: { ready: () => Promise.resolve() } });
        const presenter = new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(picker) });

        const resultPromise = presenter.present();
        await flush();
        await advancePastCloseAnimation();

        expect(document.querySelector('dialog')).not.toBeNull();
        picker.dispatchEvent(new CustomEvent('emoji-click', { detail: { unicode: '😀' } }));
        await advancePastCloseAnimation();
        await expect(resultPromise).resolves.toEqual({ emoji: '😀' });
    });

    it('rejects with WEB_UNAVAILABLE when the data source fails to load', async () => {
        const presenter = new WebEmojiPickerPresenter({
            createPickerElement: () => Promise.resolve(createFakePicker()),
            getDataSourceUrl: () => Promise.reject(new Error('dataset chunk failed')),
        });

        await expect(presenter.present()).rejects.toMatchObject({ code: ErrorCodes.WEB_UNAVAILABLE });
    });

    it('rejects with WEB_UNAVAILABLE when seeding the skin tone fails', async () => {
        const presenter = new WebEmojiPickerPresenter({
            createPickerElement: () => Promise.resolve(createFakePicker()),
            seedSkinTone: () => Promise.reject(new Error('database chunk failed')),
        });

        await expect(presenter.present({ skinTone: 2 })).rejects.toMatchObject({ code: ErrorCodes.WEB_UNAVAILABLE });
    });

    it('requires pointerdown and click to both originate on the dialog before dismissing', async () => {
        const picker = createFakePicker();
        const presenter = new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(picker) });

        const resultPromise = presenter.present();
        await flush();

        const dialog = document.body.firstElementChild as HTMLElement;

        // Simulate a drag-select gesture that starts on the picker (not the dialog chrome) and
        // releases over the dialog: pointerdown target is the picker, click target is the dialog.
        const pointerDownEvent = new Event('pointerdown');
        Object.defineProperty(pointerDownEvent, 'target', { value: picker });
        dialog.dispatchEvent(pointerDownEvent);

        const clickEvent = new MouseEvent('click');
        Object.defineProperty(clickEvent, 'target', { value: dialog });
        dialog.dispatchEvent(clickEvent);
        await flush();

        // Should not have dismissed.
        expect(dialogCount()).toBe(1);

        picker.dispatchEvent(new CustomEvent('emoji-click', { detail: { unicode: '😀' } }));
        await advancePastCloseAnimation();
        await resultPromise;
    });

    it('renders a close button by default and dismisses when it is clicked', async () => {
        const picker = createFakePicker();
        const presenter = new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(picker) });

        const resultPromise = presenter.present();
        await flush();

        const dialog = document.body.firstElementChild as HTMLElement;
        const closeButton = dialog.querySelector<HTMLButtonElement>('.emoji-picker-sheet__close');
        expect(closeButton).not.toBeNull();
        expect(closeButton?.getAttribute('aria-label')).toBe('Close');

        closeButton?.click();
        await advancePastCloseAnimation();

        await expect(resultPromise).resolves.toEqual({ emoji: null });
    });

    it('omits the close button when closeButton.hidden is true', async () => {
        const picker = createFakePicker();
        const presenter = new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(picker) });

        const resultPromise = presenter.present({ closeButton: { hidden: true } });
        await flush();

        const dialog = document.body.firstElementChild as HTMLElement;
        expect(dialog.querySelector('.emoji-picker-sheet__close')).toBeNull();

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        await advancePastCloseAnimation();
        await resultPromise;
    });

    it('forces backdrop-tap dismissal on when closeButton.hidden is true, even if dismissOnBackdropTap is false', async () => {
        const picker = createFakePicker();
        const presenter = new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(picker) });

        const resultPromise = presenter.present({ dismissOnBackdropTap: false, closeButton: { hidden: true } });
        await flush();

        const dialog = document.body.firstElementChild as HTMLElement;
        dialog.dispatchEvent(new Event('pointerdown'));
        dialog.dispatchEvent(new MouseEvent('click'));
        await advancePastCloseAnimation();

        await expect(resultPromise).resolves.toEqual({ emoji: null });
    });

    it('sizes and positions the close button per closeButton options', async () => {
        const picker = createFakePicker();
        const presenter = new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(picker) });

        const resultPromise = presenter.present({ closeButton: { size: 'large', position: 'left' } });
        await flush();

        const dialog = document.body.firstElementChild as HTMLElement;
        const header = dialog.querySelector<HTMLElement>('.emoji-picker-sheet__header');
        const closeButton = dialog.querySelector<HTMLButtonElement>('.emoji-picker-sheet__close');
        expect(header?.style.justifyContent).toBe('flex-start');
        expect(closeButton?.style.width).toBe('64px');
        expect(closeButton?.style.height).toBe('64px');

        closeButton?.click();
        await advancePastCloseAnimation();
        await resultPromise;
    });

    describe('backdrop', () => {
        function backdropRuleFor(dialog: HTMLElement): string {
            const backdropClass = Array.from(dialog.classList).find((c) => c.startsWith('emoji-picker-backdrop-'));
            const style = Array.from(document.head.querySelectorAll('style')).find((s) =>
                s.textContent?.includes(`.${backdropClass}::backdrop`)
            );
            return style?.textContent ?? '';
        }

        it('defaults to the standard color with no blur', async () => {
            const picker = createFakePicker();
            const presenter = new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(picker) });

            const resultPromise = presenter.present();
            await flush();

            const dialog = document.body.firstElementChild as HTMLElement;
            const rule = backdropRuleFor(dialog);
            expect(rule).toContain('background: #00000066;');
            // Explicit `none`, not omitted: some browsers apply their own default dialog backdrop
            // blur that would otherwise leak through when the caller doesn't request one.
            expect(rule).toContain('backdrop-filter: none;');

            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
            await advancePastCloseAnimation();
            await resultPromise;
        });

        it('applies a caller-provided color and blur', async () => {
            const picker = createFakePicker();
            const presenter = new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(picker) });

            const resultPromise = presenter.present({ backdrop: { color: '#112233aa', blur: 8 } });
            await flush();

            const dialog = document.body.firstElementChild as HTMLElement;
            const rule = backdropRuleFor(dialog);
            expect(rule).toContain('background: #112233aa;');
            expect(rule).toContain('backdrop-filter: blur(8px);');

            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
            await advancePastCloseAnimation();
            await resultPromise;
        });

        it('falls back to the default color on an invalid value', async () => {
            const picker = createFakePicker();
            const presenter = new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(picker) });

            const resultPromise = presenter.present({ backdrop: { color: 'not-a-color' } });
            await flush();

            const dialog = document.body.firstElementChild as HTMLElement;
            expect(backdropRuleFor(dialog)).toContain('background: #00000066;');

            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
            await advancePastCloseAnimation();
            await resultPromise;
        });

        it('removes the injected backdrop style once the picker closes', async () => {
            const picker = createFakePicker();
            const presenter = new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(picker) });

            const resultPromise = presenter.present();
            await flush();

            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
            await advancePastCloseAnimation();
            await resultPromise;

            expect(document.head.querySelector(`style:not(#${'emoji-picker-sheet-styles'})`)).toBeNull();
        });
    });

    it('settles with a null emoji when the abort signal fires', async () => {
        const picker = createFakePicker();
        const presenter = new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(picker) });
        const controller = new AbortController();

        const resultPromise = presenter.present({}, { signal: controller.signal });
        await flush();
        controller.abort();
        await advancePastCloseAnimation();

        await expect(resultPromise).resolves.toEqual({ emoji: null });
        expect(dialogCount()).toBe(0);
    });

    it('never opens the dialog when the signal is already aborted', async () => {
        const picker = createFakePicker();
        const presenter = new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(picker) });
        const controller = new AbortController();
        controller.abort();

        const result = await presenter.present({}, { signal: controller.signal });

        expect(result).toEqual({ emoji: null });
        expect(dialogCount()).toBe(0);
    });

    it('defaults to the "en" locale and sets it on the picker element', async () => {
        const picker = createFakePicker();
        const presenter = new WebEmojiPickerPresenter({
            createPickerElement: () => Promise.resolve(picker),
            getDataSourceUrl: (locale) => Promise.resolve({ locale, url: `data:${locale}` }),
        });

        presenter.present();
        await flush();

        expect(picker.locale).toBe('en');
        expect(picker.dataSource).toBe('data:en');
    });

    it('sets a custom locale on the picker element', async () => {
        const picker = createFakePicker();
        const presenter = new WebEmojiPickerPresenter({
            createPickerElement: () => Promise.resolve(picker),
            getDataSourceUrl: (locale) => Promise.resolve({ locale, url: `data:${locale}` }),
        });

        presenter.present({ locale: 'de' });
        await flush();

        expect(picker.locale).toBe('de');
        expect(picker.dataSource).toBe('data:de');
    });

    it('seeds the preferred skin tone before creating the picker when skinTone is set', async () => {
        const picker = createFakePicker();
        const seedSkinTone = jest.fn().mockResolvedValue(undefined);
        const createPickerElement = jest.fn().mockResolvedValue(picker);
        const presenter = new WebEmojiPickerPresenter({ createPickerElement, seedSkinTone });

        presenter.present({ locale: 'de', skinTone: 4 });
        await flush();

        expect(seedSkinTone).toHaveBeenCalledWith('de', 4, 'data:application/json;base64,de');
        expect(seedSkinTone.mock.invocationCallOrder[0]).toBeLessThan(createPickerElement.mock.invocationCallOrder[0]);
    });

    it('does not seed a skin tone when the option is omitted', async () => {
        const picker = createFakePicker();
        const seedSkinTone = jest.fn().mockResolvedValue(undefined);
        const presenter = new WebEmojiPickerPresenter({ createPickerElement: () => Promise.resolve(picker), seedSkinTone });

        presenter.present();
        await flush();

        expect(seedSkinTone).not.toHaveBeenCalled();
    });

    it('uses the locale the data source actually serves for the picker and the skin-tone seed', async () => {
        const picker = createFakePicker();
        const seedSkinTone = jest.fn().mockResolvedValue(undefined);
        const presenter = new WebEmojiPickerPresenter({
            createPickerElement: () => Promise.resolve(picker),
            seedSkinTone,
            // 'de' is not registered and the CDN is unreachable, so the resolver served 'en'.
            getDataSourceUrl: () => Promise.resolve({ locale: 'en', url: 'data:en' }),
        });

        presenter.present({ locale: 'de', skinTone: 3 });
        await flush();

        expect(picker.locale).toBe('en');
        expect(seedSkinTone).toHaveBeenCalledWith('en', 3, 'data:en');
    });
});

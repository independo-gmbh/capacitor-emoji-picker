import type { getEmojiDataSourceUrl as GetEmojiDataSourceUrl, registerEmojiLocale as RegisterEmojiLocale } from '../../../src/platform/web/emoji-data-source';

/** Decodes the dataset a `data:application/json;base64,...` URL carries. */
function decodeDataUrl(url: string): unknown {
    const [header, payload] = url.split(',', 2);
    expect(header).toBe('data:application/json;base64');
    return JSON.parse(Buffer.from(payload, 'base64').toString('utf8'));
}

describe('getEmojiDataSourceUrl', () => {
    let getEmojiDataSourceUrl: typeof GetEmojiDataSourceUrl;
    let registerEmojiLocale: typeof RegisterEmojiLocale;

    beforeEach(async () => {
        jest.resetModules();
        ({ getEmojiDataSourceUrl, registerEmojiLocale } = await import('../../../src/platform/web/emoji-data-source'));

        (global.fetch as unknown) = jest.fn();
    });

    it('creates and caches a data URL per locale for the default (bundled) locale', async () => {
        const { default: bundled } = await import('emoji-picker-element-data/en/emojibase/data.json');
        const encode = jest.spyOn(FileReader.prototype, 'readAsDataURL');

        const first = (await getEmojiDataSourceUrl()).url;
        const second = (await getEmojiDataSourceUrl('en')).url;

        expect(decodeDataUrl(first)).toEqual(bundled);
        expect(second).toBe(first);
        expect(encode).toHaveBeenCalledTimes(1);
        expect(fetch).not.toHaveBeenCalled();
        encode.mockRestore();
    });

    it('prefers a registered locale over the en fallback', async () => {
        registerEmojiLocale('xx', [{ fake: true, annotation: 'grinning face', emoji: '😀' }]);

        const url = (await getEmojiDataSourceUrl('xx')).url;

        expect(decodeDataUrl(url)).toEqual([{ fake: true, annotation: 'grinning face', emoji: '😀' }]);
        expect(fetch).not.toHaveBeenCalled();
    });

    it('gives the same dataset the same URL, and a re-registered dataset a new one', async () => {
        registerEmojiLocale('xx', [{ version: 1 }]);
        const first = (await getEmojiDataSourceUrl('xx')).url;
        registerEmojiLocale('xx', [{ version: 1 }]);
        const same = (await getEmojiDataSourceUrl('xx')).url;
        registerEmojiLocale('xx', [{ version: 2 }]);
        const changed = (await getEmojiDataSourceUrl('xx')).url;

        expect(same).toBe(first);
        expect(changed).not.toBe(first);
        expect(decodeDataUrl(changed)).toEqual([{ version: 2 }]);
    });

    it('reports the locale it actually serves', async () => {
        registerEmojiLocale('xx', [{ fake: true }]);

        expect((await getEmojiDataSourceUrl('xx')).locale).toBe('xx');
        expect((await getEmojiDataSourceUrl()).locale).toBe('en');
    });

    /** A locale loader shaped like the published `locales/<code>` modules. */
    const loaderFor = <L extends 'pt'>(locale: L, load: () => Promise<unknown>) => Object.assign(jest.fn(load), { locale });

    it('registers a locale loader and loads it only on first use', async () => {
        const loader = loaderFor('pt', () => Promise.resolve([{ emoji: '😀' }]));

        registerEmojiLocale(loader);
        expect(loader).not.toHaveBeenCalled();

        const first = await getEmojiDataSourceUrl('pt');
        const second = await getEmojiDataSourceUrl('pt');

        expect(first.locale).toBe('pt');
        expect(decodeDataUrl(first.url)).toEqual([{ emoji: '😀' }]);
        expect(second).toBe(first);
        expect(loader).toHaveBeenCalledTimes(1);
    });

    it('falls back to en when a registered loader rejects', async () => {
        registerEmojiLocale(loaderFor('pt', () => Promise.reject(new Error('chunk failed'))));

        const resolved = await getEmojiDataSourceUrl('pt');

        expect(resolved.locale).toBe('en');
    });

    it('does not cache a failed loader, so the next present retries it', async () => {
        const loader = loaderFor('pt', () => Promise.resolve([{ emoji: '😀' }]));
        loader.mockRejectedValueOnce(new Error('offline'));
        registerEmojiLocale(loader);

        expect((await getEmojiDataSourceUrl('pt')).locale).toBe('en');
        const retried = await getEmojiDataSourceUrl('pt');

        expect(retried.locale).toBe('pt');
        expect(decodeDataUrl(retried.url)).toEqual([{ emoji: '😀' }]);
        expect(loader).toHaveBeenCalledTimes(2);
    });

    it('re-registering replaces a loaded locale', async () => {
        registerEmojiLocale(loaderFor('pt', () => Promise.resolve([{ version: 1 }])));
        await getEmojiDataSourceUrl('pt');

        registerEmojiLocale('pt', [{ version: 2 }]);

        expect(decodeDataUrl((await getEmojiDataSourceUrl('pt')).url)).toEqual([{ version: 2 }]);
    });

    it('does not cache a load that a newer registration replaced while it was pending', async () => {
        let finishOldLoad: (data: unknown) => void = () => undefined;
        registerEmojiLocale(loaderFor('pt', () => new Promise((resolve) => (finishOldLoad = resolve))));

        const inFlight = getEmojiDataSourceUrl('pt');
        await Promise.resolve();
        registerEmojiLocale('pt', [{ version: 'replacement' }]);
        finishOldLoad([{ version: 'old' }]);

        expect(decodeDataUrl((await inFlight).url)).toEqual([{ version: 'replacement' }]);
        expect(decodeDataUrl((await getEmojiDataSourceUrl('pt')).url)).toEqual([{ version: 'replacement' }]);
    });

    it('serves a data: URL even when fetching data: URLs would fail', async () => {
        (fetch as jest.Mock).mockRejectedValue(new TypeError('Failed to fetch'));

        const { url, locale } = await getEmojiDataSourceUrl('en');

        expect(url.startsWith('data:application/json;base64,')).toBe(true);
        expect(locale).toBe('en');
    });

    it('falls back to en for an unregistered locale without any network request', async () => {
        const { default: bundled } = await import('emoji-picker-element-data/en/emojibase/data.json');

        const resolved = await getEmojiDataSourceUrl('de');
        const en = await getEmojiDataSourceUrl('en');

        expect(resolved.locale).toBe('en');
        expect(resolved.url).toBe(en.url);
        expect(decodeDataUrl(resolved.url)).toEqual(bundled);
        expect(fetch).not.toHaveBeenCalled();
    });

});

describe('bundled en dataset loading', () => {
    it('is not loaded until the en dataset is resolved', async () => {
        jest.resetModules();
        (global.fetch as unknown) = jest.fn().mockResolvedValue({ ok: true, status: 200 });
        const loaded = jest.fn();
        jest.doMock('emoji-picker-element-data/en/emojibase/data.json', () => {
            loaded();
            return { __esModule: true, default: [{ emoji: '😀' }] };
        });
        const { getEmojiDataSourceUrl, registerEmojiLocale } = await import('../../../src/platform/web/emoji-data-source');
        registerEmojiLocale('xx', [{ fake: true }]);
        await getEmojiDataSourceUrl('xx');
        expect(loaded).not.toHaveBeenCalled();

        await getEmojiDataSourceUrl('en');
        expect(loaded).toHaveBeenCalledTimes(1);
        jest.dontMock('emoji-picker-element-data/en/emojibase/data.json');
    });
});

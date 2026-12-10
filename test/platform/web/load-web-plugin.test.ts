describe('loadWebPlugin', () => {
    beforeEach(() => {
        jest.resetModules();
    });

    afterEach(() => {
        jest.dontMock('../../../src/web');
    });

    const importLoader = async () => (await import('../../../src/platform/web/load-web-plugin')).loadWebPlugin;

    it('rejects with WEB_UNAVAILABLE when the web implementation chunk fails to load', async () => {
        jest.doMock('../../../src/web', () => {
            throw new Error('Failed to fetch dynamically imported module');
        });
        const loadWebPlugin = await importLoader();

        await expect(loadWebPlugin()).rejects.toMatchObject({ code: 'WEB_UNAVAILABLE', message: 'WEB_UNAVAILABLE' });
    });

    it('shares one instance between loads that start before the first one finishes', async () => {
        const constructed = jest.fn();
        jest.doMock('../../../src/web', () => ({
            EmojiPickerWeb: class {
                public constructor() {
                    constructed();
                }
            },
        }));
        const loadWebPlugin = await importLoader();

        const [first, second] = await Promise.all([loadWebPlugin(), loadWebPlugin()]);

        expect(second).toBe(first);
        expect(constructed).toHaveBeenCalledTimes(1);
    });

    it('loads again after a failed load', async () => {
        let attempts = 0;
        jest.doMock('../../../src/web', () => {
            attempts += 1;
            if (attempts === 1) {
                throw new Error('offline');
            }
            return { EmojiPickerWeb: class {} };
        });
        const loadWebPlugin = await importLoader();

        await expect(loadWebPlugin()).rejects.toMatchObject({ code: 'WEB_UNAVAILABLE' });
        await expect(loadWebPlugin()).resolves.toBeDefined();
    });
});

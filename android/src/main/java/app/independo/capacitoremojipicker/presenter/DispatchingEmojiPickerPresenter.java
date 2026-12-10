package app.independo.capacitoremojipicker.presenter;

import app.independo.capacitoremojipicker.core.EmojiPickerCallback;
import app.independo.capacitoremojipicker.core.EmojiPickerPresentOptions;
import app.independo.capacitoremojipicker.core.EmojiPickerResult;
import app.independo.capacitoremojipicker.core.ErrorCodes;

/**
 * Picks between the native and web-fallback presenters by {@code presentation}, so {@code
 * EmojiPickerService}'s single concurrency guard covers both paths uniformly - from its point of
 * view this is just another {@link EmojiPickerPresenter}.
 *
 * {@code "web"} goes straight to the web presenter. Anything else is {@code "auto"}: the native
 * picker first, then the web picker if native reports {@code NATIVE_UNAVAILABLE}. A dismissal
 * ({@code emoji == null}) and every other outcome are passed through, so cancellation never
 * triggers the fallback.
 */
public class DispatchingEmojiPickerPresenter implements EmojiPickerPresenter {

    private final EmojiPickerPresenter nativePresenter;
    private final EmojiPickerPresenter webFallbackPresenter;

    public DispatchingEmojiPickerPresenter(EmojiPickerPresenter nativePresenter, EmojiPickerPresenter webFallbackPresenter) {
        this.nativePresenter = nativePresenter;
        this.webFallbackPresenter = webFallbackPresenter;
    }

    @Override
    public void present(EmojiPickerPresentOptions options, EmojiPickerCallback callback) {
        if ("web".equals(options.presentation)) {
            webFallbackPresenter.present(options, callback);
            return;
        }

        nativePresenter.present(
            options,
            new EmojiPickerCallback() {
                @Override
                public void onResult(EmojiPickerResult result) {
                    callback.onResult(result);
                }

                @Override
                public void onError(String code) {
                    if (ErrorCodes.NATIVE_UNAVAILABLE.equals(code)) {
                        webFallbackPresenter.present(options, callback);
                    } else {
                        callback.onError(code);
                    }
                }
            }
        );
    }
}

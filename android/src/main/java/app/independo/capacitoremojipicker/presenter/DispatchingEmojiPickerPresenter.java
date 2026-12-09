package app.independo.capacitoremojipicker.presenter;

import app.independo.capacitoremojipicker.core.EmojiBackdropOptions;
import app.independo.capacitoremojipicker.core.EmojiCloseButtonOptions;
import app.independo.capacitoremojipicker.core.EmojiPickerCallback;
import app.independo.capacitoremojipicker.core.EmojiPickerPresentOptions;

/**
 * Picks between the native and web-fallback presenters by {@code presentation}, so {@code
 * EmojiPickerService}'s single concurrency guard covers both paths uniformly - from its point of
 * view this is just another {@link EmojiPickerPresenter}.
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
        EmojiPickerPresenter target = "web".equals(options.presentation) ? webFallbackPresenter : nativePresenter;
        target.present(options, callback);
    }
}

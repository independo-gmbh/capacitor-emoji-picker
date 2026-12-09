package app.independo.capacitoremojipicker.presenter;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

import app.independo.capacitoremojipicker.core.EmojiPickerCallback;
import app.independo.capacitoremojipicker.core.EmojiPickerPresentOptions;
import app.independo.capacitoremojipicker.core.EmojiPickerResult;
import app.independo.capacitoremojipicker.core.ErrorCodes;
import org.junit.Test;

public class DispatchingEmojiPickerPresenterTest {

    /** Settles every call synchronously with either an emoji result or an error code. */
    private static class RecordingPresenter implements EmojiPickerPresenter {
        private final String emoji;
        private final String errorCode;
        int callCount;

        static RecordingPresenter resolving(String emoji) {
            return new RecordingPresenter(emoji, null);
        }

        static RecordingPresenter failing(String errorCode) {
            return new RecordingPresenter(null, errorCode);
        }

        private RecordingPresenter(String emoji, String errorCode) {
            this.emoji = emoji;
            this.errorCode = errorCode;
        }

        @Override
        public void present(EmojiPickerPresentOptions options, EmojiPickerCallback callback) {
            callCount++;
            if (errorCode != null) {
                callback.onError(errorCode);
            } else {
                callback.onResult(new EmojiPickerResult(emoji));
            }
        }
    }

    private static class CapturingCallback implements EmojiPickerCallback {
        int callCount;
        String emoji;
        String errorCode;

        @Override
        public void onResult(EmojiPickerResult result) {
            callCount++;
            emoji = result.getEmoji();
        }

        @Override
        public void onError(String code) {
            callCount++;
            errorCode = code;
        }
    }

    private static EmojiPickerPresentOptions options(String presentation) {
        return new EmojiPickerPresentOptions(presentation, null, null, true, "system");
    }

    @Test
    public void routesAutoToTheNativePresenter() {
        RecordingPresenter nativePresenter = RecordingPresenter.resolving("😀");
        RecordingPresenter webFallbackPresenter = RecordingPresenter.resolving("🎉");
        CapturingCallback callback = new CapturingCallback();

        new DispatchingEmojiPickerPresenter(nativePresenter, webFallbackPresenter).present(options("auto"), callback);

        assertEquals(1, nativePresenter.callCount);
        assertEquals(0, webFallbackPresenter.callCount);
        assertEquals("😀", callback.emoji);
    }

    @Test
    public void routesWebToTheWebFallbackPresenter() {
        RecordingPresenter nativePresenter = RecordingPresenter.resolving("😀");
        RecordingPresenter webFallbackPresenter = RecordingPresenter.resolving("🎉");
        CapturingCallback callback = new CapturingCallback();

        new DispatchingEmojiPickerPresenter(nativePresenter, webFallbackPresenter).present(options("web"), callback);

        assertEquals(0, nativePresenter.callCount);
        assertEquals(1, webFallbackPresenter.callCount);
        assertEquals("🎉", callback.emoji);
    }

    @Test
    public void autoFallsBackToWebWhenNativeIsUnavailable() {
        RecordingPresenter nativePresenter = RecordingPresenter.failing(ErrorCodes.NATIVE_UNAVAILABLE);
        RecordingPresenter webFallbackPresenter = RecordingPresenter.resolving("😀");
        CapturingCallback callback = new CapturingCallback();

        new DispatchingEmojiPickerPresenter(nativePresenter, webFallbackPresenter).present(options("auto"), callback);

        assertEquals(1, nativePresenter.callCount);
        assertEquals(1, webFallbackPresenter.callCount);
        assertEquals(1, callback.callCount);
        assertEquals("😀", callback.emoji);
        assertNull(callback.errorCode);
    }

    @Test
    public void autoDoesNotFallBackOnCancellation() {
        RecordingPresenter nativePresenter = RecordingPresenter.resolving(null);
        RecordingPresenter webFallbackPresenter = RecordingPresenter.resolving("😀");
        CapturingCallback callback = new CapturingCallback();

        new DispatchingEmojiPickerPresenter(nativePresenter, webFallbackPresenter).present(options("auto"), callback);

        assertEquals(0, webFallbackPresenter.callCount);
        assertEquals(1, callback.callCount);
        assertNull(callback.emoji);
        assertNull(callback.errorCode);
    }

    @Test
    public void autoReportsTheWebErrorWhenTheFallbackFails() {
        RecordingPresenter nativePresenter = RecordingPresenter.failing(ErrorCodes.NATIVE_UNAVAILABLE);
        RecordingPresenter webFallbackPresenter = RecordingPresenter.failing(ErrorCodes.WEB_UNAVAILABLE);
        CapturingCallback callback = new CapturingCallback();

        new DispatchingEmojiPickerPresenter(nativePresenter, webFallbackPresenter).present(options("auto"), callback);

        assertEquals(1, callback.callCount);
        assertEquals(ErrorCodes.WEB_UNAVAILABLE, callback.errorCode);
    }

    @Test
    public void webDoesNotFallBackToNative() {
        RecordingPresenter nativePresenter = RecordingPresenter.resolving("😀");
        RecordingPresenter webFallbackPresenter = RecordingPresenter.failing(ErrorCodes.WEB_UNAVAILABLE);
        CapturingCallback callback = new CapturingCallback();

        new DispatchingEmojiPickerPresenter(nativePresenter, webFallbackPresenter).present(options("web"), callback);

        assertEquals(0, nativePresenter.callCount);
        assertEquals(ErrorCodes.WEB_UNAVAILABLE, callback.errorCode);
    }

    @Test
    public void unknownPresentationIsTreatedAsAuto() {
        RecordingPresenter nativePresenter = RecordingPresenter.failing(ErrorCodes.NATIVE_UNAVAILABLE);
        RecordingPresenter webFallbackPresenter = RecordingPresenter.resolving("😀");
        CapturingCallback callback = new CapturingCallback();

        new DispatchingEmojiPickerPresenter(nativePresenter, webFallbackPresenter).present(options("native"), callback);

        assertEquals(1, nativePresenter.callCount);
        assertEquals(1, webFallbackPresenter.callCount);
        assertEquals("😀", callback.emoji);
    }
}

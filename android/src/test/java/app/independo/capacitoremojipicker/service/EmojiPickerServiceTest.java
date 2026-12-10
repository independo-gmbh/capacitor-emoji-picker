package app.independo.capacitoremojipicker.service;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

import app.independo.capacitoremojipicker.core.EmojiBackdropOptions;
import app.independo.capacitoremojipicker.core.EmojiCloseButtonOptions;
import app.independo.capacitoremojipicker.core.EmojiPickerCallback;
import app.independo.capacitoremojipicker.core.EmojiPickerPresentOptions;
import app.independo.capacitoremojipicker.core.EmojiPickerResult;
import app.independo.capacitoremojipicker.core.ErrorCodes;
import app.independo.capacitoremojipicker.presenter.DispatchingEmojiPickerPresenter;
import app.independo.capacitoremojipicker.presenter.EmojiPickerPresenter;
import org.junit.Test;

public class EmojiPickerServiceTest {

    /** A presenter that never calls back, simulating a picker that is still active. */
    private static class PendingPresenter implements EmojiPickerPresenter {
        EmojiPickerCallback capturedCallback;
        EmojiBackdropOptions capturedBackdrop;

        @Override
        public void present(EmojiPickerPresentOptions options, EmojiPickerCallback callback) {
            this.capturedCallback = callback;
            this.capturedBackdrop = options.backdrop;
        }
    }

    @Test
    public void secondConcurrentPresentIsRejected() {
        PendingPresenter presenter = new PendingPresenter();
        EmojiPickerService service = new EmojiPickerService(presenter);

        service.present(new EmojiPickerPresentOptions("auto", null, null, true, "system"), new EmojiPickerCallback() {
            @Override
            public void onResult(EmojiPickerResult result) {}

            @Override
            public void onError(String code) {}
        });

        String[] secondCallErrorCode = new String[1];
        service.present(new EmojiPickerPresentOptions("auto", null, null, true, "system"), new EmojiPickerCallback() {
            @Override
            public void onResult(EmojiPickerResult result) {}

            @Override
            public void onError(String code) {
                secondCallErrorCode[0] = code;
            }
        });

        assertEquals(ErrorCodes.ALREADY_PRESENTING, secondCallErrorCode[0]);
    }

    @Test
    public void presentAfterCompletionIsAllowedAgain() {
        PendingPresenter presenter = new PendingPresenter();
        EmojiPickerService service = new EmojiPickerService(presenter);

        String[] firstResultEmoji = new String[1];
        service.present(new EmojiPickerPresentOptions("auto", null, null, true, "system"), new EmojiPickerCallback() {
            @Override
            public void onResult(EmojiPickerResult result) {
                firstResultEmoji[0] = result.getEmoji();
            }

            @Override
            public void onError(String code) {}
        });

        presenter.capturedCallback.onResult(new EmojiPickerResult("😀"));
        assertEquals("😀", firstResultEmoji[0]);

        String[] secondErrorCode = new String[1];
        service.present(new EmojiPickerPresentOptions("auto", null, null, true, "system"), new EmojiPickerCallback() {
            @Override
            public void onResult(EmojiPickerResult result) {}

            @Override
            public void onError(String code) {
                secondErrorCode[0] = code;
            }
        });

        assertNull(secondErrorCode[0]);
    }

    @Test
    public void forwardsBackdropOptionsToThePresenter() {
        PendingPresenter presenter = new PendingPresenter();
        EmojiPickerService service = new EmojiPickerService(presenter);
        EmojiBackdropOptions backdrop = new EmojiBackdropOptions("#112233aa", 8);

        service.present(new EmojiPickerPresentOptions("auto", null, backdrop, true, "system"), new EmojiPickerCallback() {
            @Override
            public void onResult(EmojiPickerResult result) {}

            @Override
            public void onError(String code) {}
        });

        assertEquals(backdrop, presenter.capturedBackdrop);
    }

    /** A native presenter that reports NATIVE_UNAVAILABLE asynchronously, when the test fires it. */
    private static class DeferredUnavailablePresenter implements EmojiPickerPresenter {
        EmojiPickerCallback capturedCallback;

        @Override
        public void present(EmojiPickerPresentOptions options, EmojiPickerCallback callback) {
            this.capturedCallback = callback;
        }
    }

    private static class RecordingCallback implements EmojiPickerCallback {
        String emoji;
        String errorCode;

        @Override
        public void onResult(EmojiPickerResult result) {
            emoji = result.getEmoji();
        }

        @Override
        public void onError(String code) {
            errorCode = code;
        }
    }

    @Test
    public void autoFallbackKeepsTheServiceBusyUntilTheWebResult() {
        DeferredUnavailablePresenter nativePresenter = new DeferredUnavailablePresenter();
        PendingPresenter webFallbackPresenter = new PendingPresenter();
        EmojiPickerService service = new EmojiPickerService(
            new DispatchingEmojiPickerPresenter(nativePresenter, webFallbackPresenter)
        );
        EmojiPickerPresentOptions auto = new EmojiPickerPresentOptions("auto", null, null, true, "system");

        RecordingCallback first = new RecordingCallback();
        service.present(auto, first);
        nativePresenter.capturedCallback.onError(ErrorCodes.NATIVE_UNAVAILABLE);

        RecordingCallback second = new RecordingCallback();
        service.present(auto, second);
        assertEquals(ErrorCodes.ALREADY_PRESENTING, second.errorCode);
        assertNull(first.errorCode);

        webFallbackPresenter.capturedCallback.onResult(new EmojiPickerResult("😀"));
        assertEquals("😀", first.emoji);

        RecordingCallback third = new RecordingCallback();
        service.present(auto, third);
        assertNull(third.errorCode);
    }
}

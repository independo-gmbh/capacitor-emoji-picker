package app.independo.capacitoremojipicker.presenter;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import android.app.Activity;
import androidx.lifecycle.DefaultLifecycleObserver;
import androidx.lifecycle.Lifecycle;
import androidx.lifecycle.LifecycleObserver;
import androidx.lifecycle.LifecycleOwner;
import app.independo.capacitoremojipicker.core.EmojiBackdropOptions;
import app.independo.capacitoremojipicker.core.EmojiCloseButtonOptions;
import app.independo.capacitoremojipicker.core.EmojiPickerCallback;
import app.independo.capacitoremojipicker.core.EmojiPickerPresentOptions;
import app.independo.capacitoremojipicker.core.EmojiPickerResult;
import app.independo.capacitoremojipicker.core.ErrorCodes;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;
import org.junit.Test;

public class WebFallbackEmojiPickerPresenterTest {

    /** Captures every script evaluated instead of touching a real WebView. */
    private static class FakeJsEvaluator implements WebFallbackEmojiPickerPresenter.JsEvaluator {
        final List<String> evaluated = new ArrayList<>();
        final List<Consumer<String>> onEvaluatedCallbacks = new ArrayList<>();

        @Override
        public void eval(String js, Consumer<String> onEvaluated) {
            evaluated.add(js);
            onEvaluatedCallbacks.add(onEvaluated);
        }

        /** Simulates the JS entry point at the given index acknowledging that it started. */
        void fireEvalCompleted(int index) {
            fireEvalCompletedWith(index, "true");
        }

        /**
         * Simulates the script at the given index finishing with the given JSON-encoded result, as
         * `WebView#evaluateJavascript` reports it ("null" when the script threw).
         */
        void fireEvalCompletedWith(int index, String value) {
            onEvaluatedCallbacks.get(index).accept(value);
        }
    }

    /** Runs/cancels "delayed" work synchronously on demand instead of touching a real Handler. */
    private static class FakeScheduler implements WebFallbackEmojiPickerPresenter.Scheduler {
        Runnable scheduled;
        boolean cancelled;

        @Override
        public void postDelayed(Runnable runnable, long delayMillis) {
            scheduled = runnable;
        }

        @Override
        public void cancel(Runnable runnable) {
            if (runnable == scheduled) {
                cancelled = true;
            }
        }

        /** Mirrors real {@code Handler} semantics: a cancelled runnable never fires. */
        void fireTimeout() {
            if (!cancelled) {
                scheduled.run();
            }
        }
    }

    /** A minimal {@link Lifecycle} that just captures the observer instead of touching a real one. */
    private static class FakeLifecycle extends Lifecycle {
        LifecycleObserver observer;

        @Override
        public void addObserver(LifecycleObserver observer) {
            this.observer = observer;
        }

        @Override
        public void removeObserver(LifecycleObserver observer) {
            if (observer == this.observer) {
                this.observer = null;
            }
        }

        @Override
        public State getCurrentState() {
            return State.RESUMED;
        }

        void firePause(LifecycleOwner owner) {
            ((DefaultLifecycleObserver) observer).onPause(owner);
        }

        void fireDestroy(LifecycleOwner owner) {
            ((DefaultLifecycleObserver) observer).onDestroy(owner);
        }
    }

    /** A fake {@code Activity} that is also a {@link LifecycleOwner}, driven manually by tests. */
    private static class FakeLifecycleOwnerActivity extends Activity implements LifecycleOwner {
        private final FakeLifecycle lifecycle = new FakeLifecycle();

        @Override
        public Lifecycle getLifecycle() {
            return lifecycle;
        }
    }

    /** Runs work synchronously instead of touching a real {@code Activity#runOnUiThread}. */
    private static final WebFallbackEmojiPickerPresenter.UiThreadDispatcher SYNCHRONOUS_UI_THREAD_DISPATCHER =
        (activity, work) -> work.run();

    private static class CapturingCallback implements EmojiPickerCallback {
        EmojiPickerResult result;
        String errorCode;
        int callCount;

        @Override
        public void onResult(EmojiPickerResult result) {
            this.result = result;
            callCount++;
        }

        @Override
        public void onError(String code) {
            this.errorCode = code;
            callCount++;
        }
    }

    private static final EmojiCloseButtonOptions CLOSE_BUTTON = new EmojiCloseButtonOptions("medium", "right", false);
    private static final EmojiBackdropOptions BACKDROP = new EmojiBackdropOptions("#00000066", 0);

    @Test
    public void evaluatesJsWithEncodedOptions() {
        FakeJsEvaluator evaluator = new FakeJsEvaluator();
        WebFallbackEmojiPickerPresenter presenter =
            new WebFallbackEmojiPickerPresenter(evaluator, () -> null, new FakeScheduler(), SYNCHRONOUS_UI_THREAD_DISPATCHER);

        presenter.present(new EmojiPickerPresentOptions("web", CLOSE_BUTTON, BACKDROP, true, "system"), new CapturingCallback());

        assertEquals(1, evaluator.evaluated.size());
        String js = evaluator.evaluated.get(0);
        assertTrue(js.contains("window.__CapacitorEmojiPickerPresentWeb("));
        assertTrue(js.contains("\"dismissOnBackdropTap\":true"));
        assertTrue(js.contains("\"size\":\"medium\""));
        assertTrue(js.contains("\"position\":\"right\""));
        assertTrue(js.contains("\"hidden\":false"));
        assertTrue(js.contains("\"color\":\"#00000066\""));
        assertTrue(js.contains("\"blur\":0.0"));
        assertTrue(js.contains("\"theme\":\"system\""));
    }

    @Test
    public void evaluatesJsWithTheForcedTheme() {
        FakeJsEvaluator evaluator = new FakeJsEvaluator();
        WebFallbackEmojiPickerPresenter presenter =
            new WebFallbackEmojiPickerPresenter(evaluator, () -> null, new FakeScheduler(), SYNCHRONOUS_UI_THREAD_DISPATCHER);

        presenter.present(new EmojiPickerPresentOptions("web", CLOSE_BUTTON, BACKDROP, true, "dark"), new CapturingCallback());

        assertTrue(evaluator.evaluated.get(0).contains("\"theme\":\"dark\""));
    }

    @Test
    public void onWebResultResolvesTheMatchingPendingCallback() {
        FakeJsEvaluator evaluator = new FakeJsEvaluator();
        WebFallbackEmojiPickerPresenter presenter =
            new WebFallbackEmojiPickerPresenter(evaluator, () -> null, new FakeScheduler(), SYNCHRONOUS_UI_THREAD_DISPATCHER);
        CapturingCallback callback = new CapturingCallback();

        presenter.present(new EmojiPickerPresentOptions("web", CLOSE_BUTTON, BACKDROP, true, "system"), callback);
        String js = evaluator.evaluated.get(0);
        String requestId = js.substring(js.indexOf("('") + 2, js.indexOf("',"));

        presenter.onWebResult(requestId, "😀", null);

        assertEquals(1, callback.callCount);
        assertEquals("😀", callback.result.getEmoji());
    }

    @Test
    public void onWebResultWithErrorCodeReportsError() {
        FakeJsEvaluator evaluator = new FakeJsEvaluator();
        WebFallbackEmojiPickerPresenter presenter =
            new WebFallbackEmojiPickerPresenter(evaluator, () -> null, new FakeScheduler(), SYNCHRONOUS_UI_THREAD_DISPATCHER);
        CapturingCallback callback = new CapturingCallback();

        presenter.present(new EmojiPickerPresentOptions("web", CLOSE_BUTTON, BACKDROP, true, "system"), callback);
        String js = evaluator.evaluated.get(0);
        String requestId = js.substring(js.indexOf("('") + 2, js.indexOf("',"));

        presenter.onWebResult(requestId, null, ErrorCodes.WEB_UNAVAILABLE);

        assertEquals(ErrorCodes.WEB_UNAVAILABLE, callback.errorCode);
    }

    @Test
    public void encodesLocaleAndSkinToneForTheWebPicker() {
        FakeJsEvaluator evaluator = new FakeJsEvaluator();
        WebFallbackEmojiPickerPresenter presenter =
            new WebFallbackEmojiPickerPresenter(evaluator, () -> null, new FakeScheduler(), SYNCHRONOUS_UI_THREAD_DISPATCHER);

        presenter.present(
            new EmojiPickerPresentOptions("web", CLOSE_BUTTON, BACKDROP, true, "system", "de", 2),
            new CapturingCallback()
        );

        String js = evaluator.evaluated.get(0);
        assertTrue(js.contains("\"locale\":\"de\""));
        assertTrue(js.contains("\"skinTone\":2"));
    }

    @Test
    public void omitsLocaleAndSkinToneWhenUnset() {
        FakeJsEvaluator evaluator = new FakeJsEvaluator();
        WebFallbackEmojiPickerPresenter presenter =
            new WebFallbackEmojiPickerPresenter(evaluator, () -> null, new FakeScheduler(), SYNCHRONOUS_UI_THREAD_DISPATCHER);

        presenter.present(new EmojiPickerPresentOptions("web", CLOSE_BUTTON, BACKDROP, true, "system"), new CapturingCallback());

        String js = evaluator.evaluated.get(0);
        assertTrue(!js.contains("locale"));
        assertTrue(!js.contains("skinTone"));
    }

    @Test
    public void encodesFractionalBlurUnchanged() {
        FakeJsEvaluator evaluator = new FakeJsEvaluator();
        WebFallbackEmojiPickerPresenter presenter =
            new WebFallbackEmojiPickerPresenter(evaluator, () -> null, new FakeScheduler(), SYNCHRONOUS_UI_THREAD_DISPATCHER);
        EmojiBackdropOptions backdrop = new EmojiBackdropOptions("#00000066", 8.5);

        presenter.present(new EmojiPickerPresentOptions("web", CLOSE_BUTTON, backdrop, true, "system"), new CapturingCallback());

        assertTrue(evaluator.evaluated.get(0).contains("\"blur\":8.5"));
    }

    @Test
    public void onWebResultMapsAnUndocumentedErrorCodeToWebUnavailable() {
        FakeJsEvaluator evaluator = new FakeJsEvaluator();
        WebFallbackEmojiPickerPresenter presenter =
            new WebFallbackEmojiPickerPresenter(evaluator, () -> null, new FakeScheduler(), SYNCHRONOUS_UI_THREAD_DISPATCHER);
        CapturingCallback callback = new CapturingCallback();

        presenter.present(new EmojiPickerPresentOptions("web", CLOSE_BUTTON, BACKDROP, true, "system"), callback);
        String js = evaluator.evaluated.get(0);
        String requestId = js.substring(js.indexOf("('") + 2, js.indexOf("',"));

        // e.g. a web bundle built against 1.x, shipped to a 9.x binary through a live update.
        presenter.onWebResult(requestId, null, "NOT_IMPLEMENTED");

        assertEquals(ErrorCodes.WEB_UNAVAILABLE, callback.errorCode);
    }

    @Test
    public void unmatchedRequestIdIsIgnored() {
        FakeJsEvaluator evaluator = new FakeJsEvaluator();
        WebFallbackEmojiPickerPresenter presenter =
            new WebFallbackEmojiPickerPresenter(evaluator, () -> null, new FakeScheduler(), SYNCHRONOUS_UI_THREAD_DISPATCHER);
        CapturingCallback callback = new CapturingCallback();

        presenter.present(new EmojiPickerPresentOptions("web", CLOSE_BUTTON, BACKDROP, true, "system"), callback);
        presenter.onWebResult("some-other-request-id", "😀", null);

        assertEquals(0, callback.callCount);
    }

    @Test
    public void resultAfterTimeoutIsIgnored() {
        FakeJsEvaluator evaluator = new FakeJsEvaluator();
        FakeScheduler scheduler = new FakeScheduler();
        WebFallbackEmojiPickerPresenter presenter = new WebFallbackEmojiPickerPresenter(evaluator, () -> null, scheduler, SYNCHRONOUS_UI_THREAD_DISPATCHER);
        CapturingCallback callback = new CapturingCallback();

        presenter.present(new EmojiPickerPresentOptions("web", CLOSE_BUTTON, BACKDROP, true, "system"), callback);
        String js = evaluator.evaluated.get(0);
        String requestId = js.substring(js.indexOf("('") + 2, js.indexOf("',"));

        // A genuine timeout (eval-completion callback never fired) is a bridge-liveness failure:
        // it defensively evaluates the JS dismiss call but settles as an error, not a success.
        scheduler.fireTimeout();
        assertEquals(1, callback.callCount);
        assertEquals(ErrorCodes.WEB_UNAVAILABLE, callback.errorCode);
        assertTrue(evaluator.evaluated.get(1).contains("__CapacitorEmojiPickerDismissWeb"));

        callback.callCount = 0;
        presenter.onWebResult(requestId, "😀", null);
        assertEquals(0, callback.callCount);
    }

    @Test
    public void evalCompletionCancelsTheTimeoutWithoutSettling() {
        FakeJsEvaluator evaluator = new FakeJsEvaluator();
        FakeScheduler scheduler = new FakeScheduler();
        WebFallbackEmojiPickerPresenter presenter = new WebFallbackEmojiPickerPresenter(evaluator, () -> null, scheduler, SYNCHRONOUS_UI_THREAD_DISPATCHER);
        CapturingCallback callback = new CapturingCallback();

        presenter.present(new EmojiPickerPresentOptions("web", CLOSE_BUTTON, BACKDROP, true, "system"), callback);

        evaluator.fireEvalCompleted(0);

        assertTrue(scheduler.cancelled);
        assertEquals(0, callback.callCount);

        // Even though the timeout would have fired by now in the old behavior, it must not -
        // simulating "the user took longer than the timeout to pick".
        scheduler.fireTimeout();
        assertEquals(0, callback.callCount);
    }

    @Test
    public void evaluationThatThrowsRejectsWebUnavailableRightAway() {
        FakeJsEvaluator evaluator = new FakeJsEvaluator();
        FakeScheduler scheduler = new FakeScheduler();
        WebFallbackEmojiPickerPresenter presenter = new WebFallbackEmojiPickerPresenter(evaluator, () -> null, scheduler, SYNCHRONOUS_UI_THREAD_DISPATCHER);
        CapturingCallback callback = new CapturingCallback();

        presenter.present(new EmojiPickerPresentOptions("web", CLOSE_BUTTON, BACKDROP, true, "system"), callback);
        // e.g. `__CapacitorEmojiPickerPresentWeb` is missing after a webview reload.
        evaluator.fireEvalCompletedWith(0, "null");

        assertEquals(1, callback.callCount);
        assertEquals(ErrorCodes.WEB_UNAVAILABLE, callback.errorCode);
        assertTrue(scheduler.cancelled);
    }

    @Test
    public void evaluationWithoutStartAcknowledgementRejectsWebUnavailableRightAway() {
        FakeJsEvaluator evaluator = new FakeJsEvaluator();
        FakeScheduler scheduler = new FakeScheduler();
        WebFallbackEmojiPickerPresenter presenter = new WebFallbackEmojiPickerPresenter(evaluator, () -> null, scheduler, SYNCHRONOUS_UI_THREAD_DISPATCHER);
        CapturingCallback callback = new CapturingCallback();

        presenter.present(new EmojiPickerPresentOptions("web", CLOSE_BUTTON, BACKDROP, true, "system"), callback);
        // The JS entry point exists but no return bridge can receive its result.
        evaluator.fireEvalCompletedWith(0, "false");

        assertEquals(1, callback.callCount);
        assertEquals(ErrorCodes.WEB_UNAVAILABLE, callback.errorCode);
    }

    @Test
    public void resultStillResolvesAfterEvalCompletionCancelsTheTimeout() {
        FakeJsEvaluator evaluator = new FakeJsEvaluator();
        FakeScheduler scheduler = new FakeScheduler();
        WebFallbackEmojiPickerPresenter presenter = new WebFallbackEmojiPickerPresenter(evaluator, () -> null, scheduler, SYNCHRONOUS_UI_THREAD_DISPATCHER);
        CapturingCallback callback = new CapturingCallback();

        presenter.present(new EmojiPickerPresentOptions("web", CLOSE_BUTTON, BACKDROP, true, "system"), callback);
        String js = evaluator.evaluated.get(0);
        String requestId = js.substring(js.indexOf("('") + 2, js.indexOf("',"));

        evaluator.fireEvalCompleted(0);
        scheduler.fireTimeout();
        assertEquals(0, callback.callCount);

        presenter.onWebResult(requestId, "😀", null);

        assertEquals(1, callback.callCount);
        assertEquals("😀", callback.result.getEmoji());
    }

    @Test
    public void successfulResultCancelsTheTimeout() {
        FakeJsEvaluator evaluator = new FakeJsEvaluator();
        FakeScheduler scheduler = new FakeScheduler();
        WebFallbackEmojiPickerPresenter presenter = new WebFallbackEmojiPickerPresenter(evaluator, () -> null, scheduler, SYNCHRONOUS_UI_THREAD_DISPATCHER);
        CapturingCallback callback = new CapturingCallback();

        presenter.present(new EmojiPickerPresentOptions("web", CLOSE_BUTTON, BACKDROP, true, "system"), callback);
        String js = evaluator.evaluated.get(0);
        String requestId = js.substring(js.indexOf("('") + 2, js.indexOf("',"));

        presenter.onWebResult(requestId, "😀", null);

        assertTrue(scheduler.cancelled);
    }

    @Test
    public void dismissEvaluatesDismissJsAndSettlesNull() {
        FakeJsEvaluator evaluator = new FakeJsEvaluator();
        WebFallbackEmojiPickerPresenter presenter =
            new WebFallbackEmojiPickerPresenter(evaluator, () -> null, new FakeScheduler(), SYNCHRONOUS_UI_THREAD_DISPATCHER);
        CapturingCallback callback = new CapturingCallback();

        presenter.present(new EmojiPickerPresentOptions("web", CLOSE_BUTTON, BACKDROP, true, "system"), callback);
        String js = evaluator.evaluated.get(0);
        String requestId = js.substring(js.indexOf("('") + 2, js.indexOf("',"));

        presenter.dismiss(requestId);

        assertTrue(evaluator.evaluated.get(1).contains("__CapacitorEmojiPickerDismissWeb"));
        assertEquals(1, callback.callCount);
        assertNull(callback.result.getEmoji());
    }

    @Test
    public void onPauseDismissesAPendingRequest() {
        FakeJsEvaluator evaluator = new FakeJsEvaluator();
        FakeLifecycleOwnerActivity activity = new FakeLifecycleOwnerActivity();
        WebFallbackEmojiPickerPresenter presenter =
            new WebFallbackEmojiPickerPresenter(evaluator, () -> activity, new FakeScheduler(), SYNCHRONOUS_UI_THREAD_DISPATCHER);
        CapturingCallback callback = new CapturingCallback();

        presenter.present(new EmojiPickerPresentOptions("web", CLOSE_BUTTON, BACKDROP, true, "system"), callback);
        ((FakeLifecycle) activity.getLifecycle()).firePause(activity);

        assertEquals(1, callback.callCount);
        assertNull(callback.result.getEmoji());
        assertTrue(evaluator.evaluated.get(1).contains("__CapacitorEmojiPickerDismissWeb"));
    }

    @Test
    public void onDestroyDismissesAPendingRequest() {
        FakeJsEvaluator evaluator = new FakeJsEvaluator();
        FakeLifecycleOwnerActivity activity = new FakeLifecycleOwnerActivity();
        WebFallbackEmojiPickerPresenter presenter =
            new WebFallbackEmojiPickerPresenter(evaluator, () -> activity, new FakeScheduler(), SYNCHRONOUS_UI_THREAD_DISPATCHER);
        CapturingCallback callback = new CapturingCallback();

        presenter.present(new EmojiPickerPresentOptions("web", CLOSE_BUTTON, BACKDROP, true, "system"), callback);
        ((FakeLifecycle) activity.getLifecycle()).fireDestroy(activity);

        assertEquals(1, callback.callCount);
        assertNull(callback.result.getEmoji());
        assertTrue(evaluator.evaluated.get(1).contains("__CapacitorEmojiPickerDismissWeb"));
    }
}

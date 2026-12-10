package app.independo.capacitoremojipicker.presenter;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import androidx.lifecycle.DefaultLifecycleObserver;
import androidx.lifecycle.LifecycleOwner;
import app.independo.capacitoremojipicker.core.EmojiBackdropOptions;
import app.independo.capacitoremojipicker.core.EmojiCloseButtonOptions;
import app.independo.capacitoremojipicker.core.EmojiPickerCallback;
import app.independo.capacitoremojipicker.core.EmojiPickerPresentOptions;
import app.independo.capacitoremojipicker.core.EmojiPickerResult;
import app.independo.capacitoremojipicker.core.ErrorCodes;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import java.util.function.Consumer;

/**
 * Presents the web bottom sheet inside the app's own Capacitor webview by evaluating JS there
 * (registered by {@code registerNativeWebBridge()} in the JS layer), and resolves once that JS
 * reports back via {@link #onWebResult}. Kept independent of any real {@code Bridge}/{@code
 * WebView} type so it stays unit-testable without the Android Gradle Plugin's mockable
 * {@code android.jar}: production wiring in {@code EmojiPicker#load()} supplies a {@link
 * JsEvaluator} backed by {@code Bridge#eval} and an {@link ActivityProvider}; tests supply fakes.
 */
public class WebFallbackEmojiPickerPresenter implements EmojiPickerPresenter {

    /**
     * Evaluates JS in the app's webview. Abstracts away the real Capacitor {@code Bridge}.
     * {@code onEvaluated} receives the script's result JSON-encoded, as
     * {@code WebView#evaluateJavascript} reports it ({@code "null"} when the script threw) - a
     * start signal, not a signal that the picker has settled.
     */
    public interface JsEvaluator {
        void eval(String js, Consumer<String> onEvaluated);
    }

    /** Supplies the current hosting Activity; returns null if none is available. */
    public interface ActivityProvider {
        Activity get();
    }

    /** Posts/cancels delayed work. Abstracts away {@code Handler} for tests. */
    interface Scheduler {
        void postDelayed(Runnable runnable, long delayMillis);
        void cancel(Runnable runnable);
    }

    /**
     * Hops onto the UI thread to run {@code work}. Abstracts away {@code Activity#runOnUiThread}
     * (a {@code final} method, so it can't be overridden by a test fake {@code Activity} subclass)
     * for tests.
     */
    interface UiThreadDispatcher {
        void runOnUiThread(Activity activity, Runnable work);
    }

    /** How long to wait for the JS side to report back before giving up. */
    static final long TIMEOUT_MILLIS = 3000;

    private final JsEvaluator jsEvaluator;
    private final ActivityProvider activityProvider;
    private final Scheduler scheduler;
    private final UiThreadDispatcher uiThreadDispatcher;
    private final Map<String, PendingRequest> pending = new HashMap<>();

    public WebFallbackEmojiPickerPresenter(JsEvaluator jsEvaluator, ActivityProvider activityProvider) {
        this(jsEvaluator, activityProvider, defaultScheduler(), defaultUiThreadDispatcher());
    }

    /** Package-private: lets tests inject a fake {@link Scheduler} and {@link UiThreadDispatcher}. */
    WebFallbackEmojiPickerPresenter(
        JsEvaluator jsEvaluator,
        ActivityProvider activityProvider,
        Scheduler scheduler,
        UiThreadDispatcher uiThreadDispatcher
    ) {
        this.jsEvaluator = jsEvaluator;
        this.activityProvider = activityProvider;
        this.scheduler = scheduler;
        this.uiThreadDispatcher = uiThreadDispatcher;
    }

    private static Scheduler defaultScheduler() {
        Handler handler = new Handler(Looper.getMainLooper());
        return new Scheduler() {
            @Override
            public void postDelayed(Runnable runnable, long delayMillis) {
                handler.postDelayed(runnable, delayMillis);
            }

            @Override
            public void cancel(Runnable runnable) {
                handler.removeCallbacks(runnable);
            }
        };
    }

    // Capacitor invokes @PluginMethod handlers on a background "CapacitorPlugins" thread, but
    // Lifecycle#addObserver() is a UI-thread-only API (mirrors the same hop
    // NativeEmojiPickerPresenter already does for its own UI-thread-only calls). Hop onto the UI
    // thread whenever we have a real Activity to hop through; a null Activity means there's no UI
    // to touch, so run synchronously (no Lifecycle to register against either way).
    private static UiThreadDispatcher defaultUiThreadDispatcher() {
        return (activity, work) -> {
            if (activity != null) {
                activity.runOnUiThread(work);
            } else {
                work.run();
            }
        };
    }

    @Override
    public void present(EmojiPickerPresentOptions options, EmojiPickerCallback callback) {
        Activity activity = activityProvider.get();
        uiThreadDispatcher.runOnUiThread(
            activity,
            () -> presentOnUiThread(activity, options, callback)
        );
    }

    private void presentOnUiThread(Activity activity, EmojiPickerPresentOptions options, EmojiPickerCallback callback) {
        String requestId = UUID.randomUUID().toString();

        // Genuine timeout - i.e. the eval-completion callback below never fired at all (extremely
        // rare: webview torn down mid-call, etc). This means the JS side never even started
        // processing the request, so it's a bridge-liveness failure, not a user dismissal:
        // defensively tell the JS side to close (in case the bridge partially works), but settle
        // as an error rather than reusing dismiss()'s success/null semantics.
        Runnable timeoutRunnable = () -> {
            jsEvaluator.eval("window.__CapacitorEmojiPickerDismissWeb && window.__CapacitorEmojiPickerDismissWeb('" + requestId + "')", value -> {});
            settle(requestId, null, ErrorCodes.WEB_UNAVAILABLE);
        };

        DefaultLifecycleObserver lifecycleObserver = null;
        LifecycleOwner lifecycleOwner = null;
        if (activity instanceof LifecycleOwner) {
            lifecycleOwner = (LifecycleOwner) activity;
            lifecycleObserver = new DefaultLifecycleObserver() {
                @Override
                public void onPause(LifecycleOwner owner) {
                    dismiss(requestId);
                }

                @Override
                public void onDestroy(LifecycleOwner owner) {
                    dismiss(requestId);
                }
            };
            lifecycleOwner.getLifecycle().addObserver(lifecycleObserver);
        }

        pending.put(requestId, new PendingRequest(callback, timeoutRunnable, lifecycleObserver, lifecycleOwner));
        scheduler.postDelayed(timeoutRunnable, TIMEOUT_MILLIS);

        // The JS entry point returns `true` once it has started and a result is guaranteed to come
        // back through onWebResult. That cancels the timeout WITHOUT settling the request. Any other
        // result - `false` (no return bridge), or "null" because the script threw (the entry point is
        // missing, e.g. after a webview reload) - means no result will ever arrive, so the request
        // settles as WEB_UNAVAILABLE right away instead of hanging.
        jsEvaluator.eval(
            "(typeof window.__CapacitorEmojiPickerPresentWeb === 'function' && window.__CapacitorEmojiPickerPresentWeb('"
                + requestId + "', '" + encodeOptionsBase64Free(options) + "') === true)",
            value -> {
                if ("true".equals(value)) {
                    scheduler.cancel(timeoutRunnable);
                } else {
                    settle(requestId, null, ErrorCodes.WEB_UNAVAILABLE);
                }
            }
        );
    }

    /**
     * Called by the JS-interface bridge object once the JS sheet settles. The web sheet only fails
     * when its code or dataset cannot load, so any error it reports becomes {@code WEB_UNAVAILABLE}:
     * a string from a web bundle of another plugin version (for example {@code NOT_IMPLEMENTED}
     * from 1.x, shipped through a live update) must not reach callers as an undocumented code.
     */
    public void onWebResult(String requestId, String emoji, String errorCode) {
        settle(requestId, emoji, errorCode != null ? ErrorCodes.WEB_UNAVAILABLE : null);
    }

    /** Force-dismisses a still-pending presentation (e.g. on Activity destruction/backgrounding). */
    public void dismiss(String requestId) {
        jsEvaluator.eval("window.__CapacitorEmojiPickerDismissWeb && window.__CapacitorEmojiPickerDismissWeb('" + requestId + "')", value -> {});
        settle(requestId, null, null);
    }

    private void settle(String requestId, String emoji, String errorCode) {
        PendingRequest request = pending.remove(requestId);
        if (request == null) {
            return;
        }
        scheduler.cancel(request.timeoutRunnable);
        if (request.lifecycleObserver != null && request.lifecycleOwner != null) {
            request.lifecycleOwner.getLifecycle().removeObserver(request.lifecycleObserver);
        }
        if (errorCode != null) {
            request.callback.onError(errorCode);
        } else {
            request.callback.onResult(new EmojiPickerResult(emoji));
        }
    }

    /**
     * Hand-rolled instead of a JSON library: `size`/`position`/`theme` are always one of a small
     * fixed set of ASCII enum values, `backdrop.color` is a hex string and `locale` a locale code,
     * both matched against a strict pattern, all validated/defaulted in {@code EmojiPicker#present},
     * never arbitrary user text, so plain string interpolation is safe here. This also sidesteps
     * `org.json`/`android.util.Base64` throwing under the mockable `android.jar` in plain JUnit
     * unit tests (see the plan's Global Constraints).
     */
    private static String encodeOptionsBase64Free(EmojiPickerPresentOptions options) {
        return "{"
            + "\"dismissOnBackdropTap\":" + options.dismissOnBackdropTap + ","
            + "\"closeButton\":{"
            + "\"size\":\"" + options.closeButton.size + "\","
            + "\"position\":\"" + options.closeButton.position + "\","
            + "\"hidden\":" + options.closeButton.hidden
            + "},"
            + "\"backdrop\":{"
            + "\"color\":\"" + options.backdrop.color + "\","
            + "\"blur\":" + options.backdrop.blur
            + "},"
            + "\"theme\":\"" + options.theme + "\""
            + (options.locale != null ? ",\"locale\":\"" + options.locale + "\"" : "")
            + (options.skinTone != null ? ",\"skinTone\":" + options.skinTone : "")
            + "}";
    }

    private static final class PendingRequest {
        final EmojiPickerCallback callback;
        final Runnable timeoutRunnable;
        final DefaultLifecycleObserver lifecycleObserver;
        final LifecycleOwner lifecycleOwner;

        PendingRequest(
            EmojiPickerCallback callback,
            Runnable timeoutRunnable,
            DefaultLifecycleObserver lifecycleObserver,
            LifecycleOwner lifecycleOwner
        ) {
            this.callback = callback;
            this.timeoutRunnable = timeoutRunnable;
            this.lifecycleObserver = lifecycleObserver;
            this.lifecycleOwner = lifecycleOwner;
        }
    }
}

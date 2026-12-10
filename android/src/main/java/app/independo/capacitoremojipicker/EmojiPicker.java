package app.independo.capacitoremojipicker;

import android.webkit.ValueCallback;
import app.independo.capacitoremojipicker.core.EmojiBackdropOptions;
import app.independo.capacitoremojipicker.core.EmojiCloseButtonOptions;
import app.independo.capacitoremojipicker.core.EmojiPickerCallback;
import app.independo.capacitoremojipicker.core.EmojiPickerPresentOptions;
import app.independo.capacitoremojipicker.core.EmojiPickerResult;
import app.independo.capacitoremojipicker.presenter.DefaultEmojiPickerDialogFactory;
import app.independo.capacitoremojipicker.presenter.DispatchingEmojiPickerPresenter;
import app.independo.capacitoremojipicker.presenter.EmojiPickerPresenter;
import app.independo.capacitoremojipicker.presenter.NativeEmojiPickerPresenter;
import app.independo.capacitoremojipicker.presenter.WebFallbackEmojiPickerPresenter;
import app.independo.capacitoremojipicker.service.EmojiPickerService;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.regex.Pattern;
import org.json.JSONObject;

/** Capacitor bridge for the EmojiPicker plugin. */
@CapacitorPlugin(name = "EmojiPicker")
public class EmojiPicker extends Plugin {

    private static final Set<String> VALID_CLOSE_BUTTON_SIZES =
        new HashSet<>(Arrays.asList("xSmall", "small", "medium", "large"));
    private static final Set<String> VALID_CLOSE_BUTTON_POSITIONS =
        new HashSet<>(Arrays.asList("left", "center", "right"));
    private static final Set<String> VALID_THEMES = new HashSet<>(Arrays.asList("system", "light", "dark"));
    private static final Pattern HEX_COLOR_PATTERN = Pattern.compile("^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$");
    private static final String DEFAULT_BACKDROP_COLOR = "#00000066";

    /** Service layer that owns presentation flow and concurrency guarding. */
    private EmojiPickerService service;

    @Override
    public void load() {
        super.load();
        EmojiPickerPresenter nativePresenter =
            new NativeEmojiPickerPresenter(this::getActivity, new DefaultEmojiPickerDialogFactory());
        WebFallbackEmojiPickerPresenter webFallbackPresenter = new WebFallbackEmojiPickerPresenter(
            (js, onEvaluated) -> getBridge().eval(js, (ValueCallback<String>) onEvaluated::accept),
            this::getActivity
        );
        getBridge().getWebView().addJavascriptInterface(
            new EmojiPickerWebBridgeInterface(webFallbackPresenter),
            "CapacitorEmojiPickerAndroidBridge"
        );
        service = new EmojiPickerService(new DispatchingEmojiPickerPresenter(nativePresenter, webFallbackPresenter));
    }

    /** Presents the emoji picker. */
    @PluginMethod
    public void present(PluginCall call) {
        String presentation = call.getString("presentation", "auto");
        boolean dismissOnBackdropTap = call.getBoolean("dismissOnBackdropTap", true);
        JSObject closeButtonObject = call.getObject("closeButton");
        String size = closeButtonObject != null ? closeButtonObject.getString("size", "medium") : "medium";
        String position = closeButtonObject != null ? closeButtonObject.getString("position", "right") : "right";
        EmojiCloseButtonOptions closeButton = new EmojiCloseButtonOptions(
            VALID_CLOSE_BUTTON_SIZES.contains(size) ? size : "medium",
            VALID_CLOSE_BUTTON_POSITIONS.contains(position) ? position : "right",
            closeButtonObject != null && closeButtonObject.optBoolean("hidden", false)
        );
        JSObject backdropObject = call.getObject("backdrop");
        String backdropColor = backdropObject != null ? backdropObject.getString("color", DEFAULT_BACKDROP_COLOR) : DEFAULT_BACKDROP_COLOR;
        EmojiBackdropOptions backdrop = new EmojiBackdropOptions(
            backdropColor != null && HEX_COLOR_PATTERN.matcher(backdropColor).matches() ? backdropColor : DEFAULT_BACKDROP_COLOR,
            EmojiBackdropOptions.sanitizeBlur(backdropObject != null ? backdropObject.opt("blur") : null)
        );
        String theme = call.getString("theme", "system");
        EmojiPickerPresentOptions options = new EmojiPickerPresentOptions(
            presentation,
            closeButton,
            backdrop,
            dismissOnBackdropTap,
            VALID_THEMES.contains(theme) ? theme : "system",
            // Only the web picker uses these; the native picker follows the device settings.
            EmojiPickerPresentOptions.sanitizeLocale(call.getData().opt("locale")),
            EmojiPickerPresentOptions.sanitizeSkinTone(call.getData().opt("skinTone"))
        );
        service.present(
            options,
            new EmojiPickerCallback() {
                @Override
                public void onResult(EmojiPickerResult result) {
                    call.resolve(buildResultObject(result));
                }

                @Override
                public void onError(String code) {
                    call.reject(code, code);
                }
            }
        );
    }

    /**
     * Builds the JS result. {@code JSObject} extends {@code JSONObject}, where {@code put(name, null)} removes the key,
     * so a dismissal must be written as {@code JSONObject.NULL} for JS to receive {@code {emoji: null}}.
     */
    static JSObject buildResultObject(EmojiPickerResult result) {
        JSObject ret = new JSObject();
        String emoji = result.getEmoji();
        ret.put("emoji", emoji != null ? emoji : JSONObject.NULL);
        return ret;
    }
}

// De app zelf: het spel beeldvullend en liggend, het scherm blijft aan, en de terugknop sluit wat openstaat of opent het menu.
package app.jwh.opencity;

import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.InputDevice;
import android.view.KeyCharacterMap;
import android.view.KeyEvent;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.activity.OnBackPressedCallback;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    /** NG.terug() doet in het spel zelf wat de terugknop hoort te doen en zegt wat: 'dicht' (een scherm gesloten), 'menu' (menu geopend)
        of 'buiten' (hoofdmenu). Is die er niet (nog aan het laden, ouder spel), dan kijkt de app zelf en drukt op Esc: 'esc', 'oudmenu', 'buiten'. */
    private static final String STAND = "(function(){if(window.NG&&NG.terug)return NG.terug();"
        + "if(document.querySelector('dialog[open]'))return 'esc';"
        + "if(document.body.classList.contains('start'))return 'buiten';"
        + "var m=document.getElementById('menu');return m&&!m.hidden?'oudmenu':'esc'})()";
    private static final long NOG_EEN_KEER = 2500;
    private long gevraagd;
    private Toast melding;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        Window w = getWindow();
        w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) { // ook in de rand naast de camera tekenen; het spel houdt zijn knoppen zelf binnen de veilige randen
            WindowManager.LayoutParams p = w.getAttributes();
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            w.setAttributes(p);
        }
        WindowCompat.setDecorFitsSystemWindows(w, false);
        // beeldvullend schuift het beeld niet vanzelf op voor het toetsenbord: dan viel het invulveld erachter
        View inhoud = findViewById(android.R.id.content);
        ViewCompat.setOnApplyWindowInsetsListener(inhoud, (v, i) -> {
            v.setPadding(0, 0, 0, i.getInsets(WindowInsetsCompat.Type.ime()).bottom);
            return i;
        });
        beeldvullend();
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() { terug(); }
        });
    }

    /** status- en navigatiebalk weg; met een veeg komen ze even terug */
    private void beeldvullend() {
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        c.hide(WindowInsetsCompat.Type.systemBars());
    }

    @Override
    public void onWindowFocusChanged(boolean aan) {
        super.onWindowFocusChanged(aan);
        if (aan) beeldvullend(); // na een melding of het toetsenbord staan de balken er soms weer
    }

    private void terug() {
        WebView wv = getBridge().getWebView();
        // twee keer kort na elkaar: weg, zonder het spel nog iets te laten doen
        if (gevraagd > 0 && SystemClock.uptimeMillis() - gevraagd < NOG_EEN_KEER) { weg(); return; }
        wv.evaluateJavascript(STAND, uit -> {
            if ("\"buiten\"".equals(uit) || "\"menu\"".equals(uit) || "\"oudmenu\"".equals(uit)) {
                gevraagd = SystemClock.uptimeMillis();
                melding = Toast.makeText(this, "Nog een keer terug om af te sluiten", Toast.LENGTH_SHORT);
                melding.show();
            }
            if ("\"esc\"".equals(uit) || "\"oudmenu\"".equals(uit)) esc(wv);
        });
    }

    /** de app naar de achtergrond: wie terugkomt, speelt verder zonder opnieuw te laden */
    private void weg() {
        gevraagd = 0;
        if (melding != null) melding.cancel();
        moveTaskToBack(true);
    }

    /** een echte Esc-toets (met scancode, anders is event.code leeg): zo sluiten ook de dialoogvensters van de pagina */
    private void esc(WebView wv) {
        wv.requestFocus();
        long t = SystemClock.uptimeMillis();
        for (int a : new int[] { KeyEvent.ACTION_DOWN, KeyEvent.ACTION_UP })
            wv.dispatchKeyEvent(new KeyEvent(t, t, a, KeyEvent.KEYCODE_ESCAPE, 0, 0, KeyCharacterMap.VIRTUAL_KEYBOARD, 1, 0, InputDevice.SOURCE_KEYBOARD));
    }

    // op de achtergrond staat de pagina stil (ook het geluid); bij terugkomen gaat alles verder waar het was
    @Override
    public void onPause() {
        super.onPause();
        getBridge().getWebView().onPause();
    }

    @Override
    public void onResume() {
        super.onResume();
        getBridge().getWebView().onResume();
    }
}

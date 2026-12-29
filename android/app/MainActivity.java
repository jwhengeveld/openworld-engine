// De app zelf, de schil om het spel: kiest per bestand tussen de APK en de bijgewerkte versie (Versies.java), het spel beeldvullend en liggend, het scherm blijft aan, en de terugknop sluit wat openstaat of opent het menu.
package app.jwh.opencity;

import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.InputDevice;
import android.view.KeyCharacterMap;
import android.view.KeyEvent;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.activity.OnBackPressedCallback;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

public class MainActivity extends BridgeActivity {
    /** NG.terug() doet in het spel zelf wat de terugknop hoort te doen en zegt wat: 'dicht' (een scherm gesloten), 'menu' (menu geopend)
        of 'buiten' (hoofdmenu). Is die er niet (nog aan het laden, ouder spel), dan kijkt de app zelf en drukt op Esc: 'esc', 'oudmenu', 'buiten'. */
    private static final String STAND = "(function(){if(window.NG&&NG.terug)return NG.terug();"
        + "if(document.querySelector('dialog[open]'))return 'esc';"
        + "if(document.body.classList.contains('start'))return 'buiten';"
        + "var m=document.getElementById('menu');return m&&!m.hidden?'oudmenu':'esc'})()";
    private static final long NOG_EEN_KEER = 2500;
    /** elke zoveel tijd kijken of een bijgewerkte versie draait; doet een nieuwe versie het na VIER_MINUTEN in beeld nog niet, dan gaat hij eraf */
    private static final long KIJK = 3000, VIER_MINUTEN = 240_000;
    private static final Map<String, String> SOORT = new HashMap<>();
    static {
        String[] s = { "html", "text/html", "js", "application/javascript", "css", "text/css", "json", "application/json", "txt", "text/plain",
            "svg", "image/svg+xml", "png", "image/png", "jpg", "image/jpeg", "jpeg", "image/jpeg", "webp", "image/webp", "mp3", "audio/mpeg",
            "ogg", "audio/ogg", "woff2", "font/woff2", "wasm", "application/wasm" };
        for (int i = 0; i < s.length; i += 2) SOORT.put(s[i], s[i + 1]);
    }

    Versies versies;
    private final Handler klok = new Handler(Looper.getMainLooper());
    private volatile boolean gestart, pagina; // de pagina van deze start is er (en niet meer die van daarvoor)
    private volatile long inBeeld; // hoe lang deze start al in beeld is
    private int goedGezien;
    private long gevraagd;
    private Toast melding;

    @Override
    protected void onCreate(Bundle b) {
        versies = new Versies(new File(getFilesDir(), "spel"), bouw(), getResources().getStringArray(R.array.schil_bronnen));
        registerPlugin(Schil.class);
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

    /** het kenmerk van deze APK: verandert bij elke installatie */
    private String bouw() {
        try {
            PackageInfo p = getPackageManager().getPackageInfo(getPackageName(), 0);
            return p.versionName + "-" + p.lastUpdateTime;
        } catch (PackageManager.NameNotFoundException e) {
            return "onbekend";
        }
    }

    // ---- het spel zelf: wat bijgewerkt is komt uit de eigen opslag, de rest via Capacitor uit de APK

    @Override
    protected void load() {
        super.load();
        WebView wv = getBridge().getWebView();
        wv.stopLoading(); // Capacitor begon al; opnieuw, nu met onze eigen kijk op de bestanden
        getBridge().setWebViewClient(new BridgeWebViewClient(getBridge()) {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest vraag) {
                WebResourceResponse a = uitVersie(vraag);
                return a != null ? a : super.shouldInterceptRequest(view, vraag);
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap icoon) {
                super.onPageStarted(view, url, icoon);
                pagina = true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                pagina = true; // oudere webweergaven melden het begin te vroeg
            }
        });
        wv.loadUrl(getBridge().getAppUrl());
    }

    private WebResourceResponse uitVersie(WebResourceRequest vraag) {
        Uri u = vraag.getUrl();
        String pad = u.getPath();
        if (pad == null || !getBridge().getHost().equalsIgnoreCase(u.getHost())) return null;
        pad = pad.equals("/") ? "index.html" : pad.substring(1);
        // een nieuwe start, ook bij herladen: alleen hier wisselt de versie. Twee keer gevraagd zonder dat er een pagina kwam is één start
        if (vraag.isForMainFrame() && pad.equals("index.html") && (!gestart || pagina)) {
            gestart = true;
            pagina = false;
            inBeeld = 0;
            versies.start();
        }
        File f = versies.zoek(pad);
        if (f == null) return null;
        Map<String, String> koppen = new HashMap<>();
        koppen.put("Cache-Control", "no-cache"); // zoals Capacitor zelf: na een wissel nooit het oude bestand uit het geheugen
        try {
            InputStream s = new FileInputStream(f);
            if (pad.equals("index.html")) s = getBridge().getLocalServer().getJavaScriptInjectedStream(s);
            String soort = SOORT.get(pad.substring(pad.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT));
            String deel = vraag.getRequestHeaders().get("Range");
            if (deel != null && deel.matches("bytes=\\d+-\\d*")) { // de webweergave slaat het begin zelf over
                String[] d = deel.substring(6).split("-");
                koppen.put("Accept-Ranges", "bytes");
                koppen.put("Content-Range", "bytes " + d[0] + "-" + (d.length > 1 ? d[1] : "" + (f.length() - 1)) + "/" + f.length());
            }
            boolean stuk = koppen.containsKey("Content-Range");
            return new WebResourceResponse(soort == null ? "application/octet-stream" : soort, null, stuk ? 206 : 200, stuk ? "Partial Content" : "OK", koppen, s);
        } catch (IOException e) { // tijdens het spelen verdwenen: niet stil een ander bestand uit de APK geven, bij de volgende start valt hij terug
            return new WebResourceResponse("text/plain", null, 404, "Not Found", koppen, new ByteArrayInputStream(new byte[0]));
        }
    }

    /** window.ready en window.ngErr zijn de afspraak met het spel: twee keer kijken achter elkaar klaar en geen fout, dan is de versie goed */
    private final Runnable kijk = new Runnable() {
        @Override
        public void run() {
            klok.postDelayed(this, KIJK);
            if (!versies.wachtOpStart() || !pagina) {
                goedGezien = 0;
                return;
            }
            inBeeld += KIJK;
            if (inBeeld > VIER_MINUTEN && versies.opProef()) {
                versies.opgeven();
                getBridge().getWebView().loadUrl(getBridge().getAppUrl());
                return;
            }
            getBridge().getWebView().evaluateJavascript("!!window.ready&&!window.ngErr", uit -> {
                goedGezien = "true".equals(uit) && pagina ? goedGezien + 1 : 0;
                if (goedGezien > 1) versies.goed();
            });
        }
    };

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

    /** knoppen van een controller zijn voor de pagina (Gamepad API). Wat zij niet gebruikt, maakt Android anders zelf tot 'terug' of 'OK' */
    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        boolean nietGebruikt = !super.dispatchKeyEvent(e);
        return !nietGebruikt || KeyEvent.isGamepadButton(e.getKeyCode());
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
        klok.removeCallbacks(kijk);
        versies.weg(inBeeld / 1000);
        getBridge().getWebView().onPause();
    }

    @Override
    public void onResume() {
        super.onResume();
        getBridge().getWebView().onResume();
        versies.weerTerug();
        klok.postDelayed(kijk, KIJK);
    }
}

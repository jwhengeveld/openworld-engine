// Wat het spel aan de schil kan vragen om zichzelf bij te werken (game/engine/kern/bron/app.js). Kiezen, vragen en tonen doet het spel zelf,
// zodat dat mee kan veranderen zonder nieuwe APK; hier staat alleen wat een webpagina niet kan: bewaren, ophalen en nakijken.
package app.jwh.opencity;

import android.content.Context;
import android.net.ConnectivityManager;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;

@CapacitorPlugin(name = "Schil")
public class Schil extends Plugin {
    /** Omhoog als het spel iets nieuws van de app nodig heeft (een plugin, een recht). Zet dan ook "schil" in game/engine/versie.json; zie android/README.md */
    static final int VERSIE = 1;

    private interface Werk {
        void doe(JSObject uit) throws Exception;
    }

    private final ExecutorService rij = Executors.newFixedThreadPool(4);

    private Versies versies() {
        return ((MainActivity) getActivity()).versies;
    }

    private void doe(PluginCall call, Werk w) {
        rij.execute(() -> {
            try {
                JSObject uit = new JSObject();
                w.doe(uit);
                call.resolve(uit);
            } catch (Exception e) {
                call.reject(e.getMessage() == null ? e.toString() : e.getMessage());
            }
        });
    }

    /** welke versie draait er, wat staat er klaar, en hoe staat het toestel ervoor */
    @PluginMethod
    public void stand(PluginCall call) {
        doe(call, uit -> {
            Versies v = versies();
            uit.put("schil", VERSIE);
            uit.put("beschrijving", v.beschrijving());
            uit.put("actief", v.naamVan("actief"));
            uit.put("klaar", v.naamVan("klaar"));
            uit.put("geweigerd", v.wat("geweigerd"));
            uit.put("melding", v.melding());
            uit.put("ruimte", v.ruimte());
            ConnectivityManager c = (ConnectivityManager) getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
            uit.put("mobiel", c != null && c.isActiveNetworkMetered());
        });
    }

    @PluginMethod
    public void lees(PluginCall call) {
        doe(call, uit -> uit.put("tekst", versies().leesNet(call.getString("adres", ""), Math.min(call.getInt("max", 65536), 8 << 20))));
    }

    /** bestanden: [[hash, grootte], …]; geeft de hashes die er al zijn */
    @PluginMethod
    public void heeft(PluginCall call) {
        doe(call, uit -> {
            JSArray er = new JSArray();
            JSONArray L = call.getArray("bestanden");
            for (int i = 0; i < L.length(); i++) {
                JSONArray b = L.getJSONArray(i);
                if (versies().heeft(b.getString(0), b.getLong(1))) er.put(b.getString(0));
            }
            uit.put("er", er);
        });
    }

    @PluginMethod
    public void haal(PluginCall call) {
        doe(call, uit -> {
            JSONArray a = call.getArray("adressen");
            String[] adressen = new String[a.length()];
            for (int i = 0; i < adressen.length; i++) adressen[i] = a.getString(i);
            versies().haal(adressen, call.getString("hash", ""), call.getInt("grootte", -1));
        });
    }

    /** regels: "pad\tgrootte\thash" per regel, alleen wat anders is dan in de APK */
    @PluginMethod
    public void zetKlaar(PluginCall call) {
        doe(call, uit -> versies().zetKlaar(call.getString("naam", ""), call.getString("regels", ""), call.getString("beschrijving", "")));
    }
}

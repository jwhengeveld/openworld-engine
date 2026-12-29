// De versies van het spel op het toestel. De APK bevat een volledige versie; hier staan alleen de bestanden die sindsdien veranderd zijn, elk onder
// zijn SHA-256. Een versie is een lijst (pad, grootte, controlegetal); wat er niet in staat komt uit de APK. Wisselen is dus één regel in stand.txt.
// Gewone Java zonder Android, zodat tools/test/los/appschil.test.mjs het zonder toestel kan nakijken. Dit zit in de schil: houd het klein.
package app.jwh.opencity;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Properties;
import java.util.Set;
import java.util.UUID;

final class Versies {
    /** zo vaak mag een versie achter elkaar niet starten: een nieuwe, en een die het hier al eens gedaan heeft */
    private static final int NIEUW = 3, BEKEND = 6;
    private static final long GROOTSTE = 64L << 20;

    private static final class Regel {
        final long grootte;
        final String hash;

        Regel(long grootte, String hash) {
            this.grootte = grootte;
            this.hash = hash;
        }
    }

    private final File map, bestanden, sets;
    private final String[] bronnen;
    private final Properties stand = new Properties();
    private volatile Map<String, Regel> kaart = Collections.emptyMap();
    private boolean afgetrokken, draait;

    /** `bouw` is het kenmerk van de APK: hoort wat er staat bij een andere APK, dan begint het toestel weer bij de versie uit de APK */
    Versies(File map, String bouw, String[] bronnen) {
        this.map = map;
        this.bronnen = bronnen;
        bestanden = new File(map, "bestanden");
        sets = new File(map, "sets");
        bestanden.mkdirs();
        sets.mkdirs();
        try (InputStream i = new FileInputStream(new File(map, "stand.txt"))) {
            stand.load(i);
        } catch (IOException | IllegalArgumentException e) {
            stand.clear(); // eerste keer, of beschadigd: gewoon de APK
        }
        if (!bouw.equals(stand.getProperty("bouw"))) {
            stand.clear();
            stand.setProperty("bouw", bouw);
        }
    }

    synchronized String wat(String naam) {
        return stand.getProperty(naam, "");
    }

    private boolean goedgekeurd() {
        return "ja".equals(wat("goed"));
    }

    private int pogingen() {
        try {
            return Integer.parseInt(wat("pogingen"));
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    private void zet(String naam, Object waarde) {
        stand.setProperty(naam, String.valueOf(waarde));
    }

    private void bewaar() {
        try {
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            stand.store(b, null);
            schrijf(new File(map, "stand.txt"), b.toByteArray());
        } catch (IOException e) {
            // volle schijf: dan geldt de vorige stand, en die klopt nog
        }
    }

    /** eerst ernaast, dan in één keer op zijn plaats: na een stroomstoring staat er het oude of het nieuwe, nooit iets halfs */
    private void schrijf(File doel, byte[] inhoud) throws IOException {
        File t = new File(map, UUID.randomUUID() + ".deel");
        try (FileOutputStream o = new FileOutputStream(t)) {
            o.write(inhoud);
            o.getFD().sync();
        }
        zetNeer(t, doel);
    }

    private static void zetNeer(File van, File naar) throws IOException {
        if (!van.renameTo(naar)) {
            van.delete();
            throw new IOException("bewaren lukt niet");
        }
    }

    // ---- starten en terugvallen

    /** elke keer dat de pagina begint: neemt een klaargezette versie in gebruik, telt de poging en kiest waar de bestanden vandaan komen */
    synchronized void start() {
        String klaar = wat("klaar");
        if (!klaar.isEmpty()) {
            if (volledig(klaar)) {
                if (goedgekeurd() || wat("actief").isEmpty()) zet("vorige", wat("actief"));
                zet("actief", klaar);
                zet("goed", "nee");
                zet("pogingen", 0);
            }
            zet("klaar", "");
        }
        if (!wat("actief").isEmpty()) {
            if (!volledig(wat("actief"))) terug("kwijt");
            else if (pogingen() >= (goedgekeurd() ? BEKEND : NIEUW)) terug("start");
        }
        afgetrokken = draait = false;
        if (!wat("actief").isEmpty()) zet("pogingen", pogingen() + 1);
        Map<String, Regel> k = wat("actief").isEmpty() ? null : lees(wat("actief"));
        kaart = k == null ? Collections.<String, Regel>emptyMap() : k;
        bewaar();
    }

    /** het spel draait: deze versie is goed */
    synchronized void goed() {
        draait = true;
        if (wat("actief").isEmpty() || (goedgekeurd() && pogingen() == 0)) return;
        zet("goed", "ja");
        zet("pogingen", 0);
        bewaar();
    }

    /** loopt er een versie die het hier nog nooit gedaan heeft? */
    synchronized boolean opProef() {
        return !draait && !wat("actief").isEmpty() && !goedgekeurd();
    }

    synchronized boolean wachtOpStart() {
        return !draait && !wat("actief").isEmpty();
    }

    /** de speler gaat weg voordat het spel er was: na korte tijd (6 of 45 seconden) zegt dat niets over de versie, dus telt de poging niet */
    synchronized void weg(long secondenBezig) {
        if (!wachtOpStart() || afgetrokken || secondenBezig >= (goedgekeurd() ? 45 : 6)) return;
        afgetrokken = true;
        zet("pogingen", Math.max(0, pogingen() - 1));
        bewaar();
    }

    synchronized void weerTerug() {
        if (!afgetrokken) return;
        afgetrokken = false;
        zet("pogingen", pogingen() + 1);
        bewaar();
    }

    /** de versie die nu op proef draait opgeven; de pagina moet daarna opnieuw beginnen */
    synchronized void opgeven() {
        if (!opProef()) return;
        terug("start");
        bewaar();
    }

    private void terug(String reden) {
        String weg = wat("actief"), vorige = goedgekeurd() ? "" : wat("vorige");
        // een nieuwe versie die het hier niet doet bieden we niet vanzelf nog eens aan
        if (reden.equals("start") && !goedgekeurd()) zet("geweigerd", naam(weg));
        zet("melding", reden + " " + naam(weg));
        zet("actief", !vorige.isEmpty() && volledig(vorige) ? vorige : "");
        zet("vorige", "");
        zet("goed", "ja");
        zet("pogingen", 0);
    }

    /** wat er sinds de vorige keer misging, één keer: "start <naam>", "kwijt <naam>" of leeg */
    synchronized String melding() {
        String m = wat("melding");
        if (!m.isEmpty()) {
            zet("melding", "");
            bewaar();
        }
        return m;
    }

    // ---- een versie: sets/<id>.txt met op de eerste regel de naam en dan per regel pad, grootte en hash; sets/<id>.json voor het spel zelf

    private File set(String id, String soort) {
        return new File(sets, id + soort);
    }

    private static String tekst(File f) throws IOException {
        try (InputStream i = new FileInputStream(f)) {
            return new String(alles(i, 16 << 20), StandardCharsets.UTF_8);
        }
    }

    private String naam(String id) {
        try {
            return tekst(set(id, ".txt")).split("\n", 2)[0];
        } catch (IOException e) {
            return "";
        }
    }

    synchronized String naamVan(String wat) {
        return wat(wat).isEmpty() ? "" : naam(wat(wat));
    }

    synchronized String beschrijving() {
        try {
            return wat("actief").isEmpty() ? "" : tekst(set(wat("actief"), ".json"));
        } catch (IOException e) {
            return "";
        }
    }

    private static Map<String, Regel> ontleed(String t) {
        Map<String, Regel> uit = new HashMap<>();
        String[] regels = t.split("\n");
        for (int i = 1; i < regels.length; i++) {
            String[] d = regels[i].split("\t");
            if (d.length != 3 || !d[2].matches("[0-9a-f]{64}") || !d[1].matches("\\d{1,9}")) return null;
            if (d[0].isEmpty() || d[0].startsWith("/") || d[0].contains("..") || d[0].contains("\\")) return null;
            uit.put(d[0], new Regel(Long.parseLong(d[1]), d[2]));
        }
        return uit;
    }

    private Map<String, Regel> lees(String id) {
        try {
            return ontleed(tekst(set(id, ".txt")));
        } catch (IOException e) {
            return null;
        }
    }

    private boolean volledig(String id) {
        return set(id, ".json").exists() && volledig(lees(id));
    }

    private boolean volledig(Map<String, Regel> k) {
        if (k == null) return false;
        for (Regel r : k.values()) if (!heeft(r.hash, r.grootte)) return false;
        return true;
    }

    /** zet een versie klaar voor de volgende start; alle bestanden moeten er al zijn. Ruimt daarna op wat bij geen enkele versie meer hoort */
    synchronized void zetKlaar(String naam, String regels, String beschrijving) throws IOException {
        if (naam.isEmpty() || naam.length() > 400 || naam.contains("\n")) throw new IOException("geen goede naam");
        String t = naam + "\n" + regels;
        Map<String, Regel> k = ontleed(t);
        if (!volledig(k)) throw new IOException("de versie is niet compleet");
        String id = hex(sha().digest((t + beschrijving).getBytes(StandardCharsets.UTF_8)));
        if (id.equals(wat("actief"))) return;
        schrijf(set(id, ".txt"), t.getBytes(StandardCharsets.UTF_8));
        schrijf(set(id, ".json"), beschrijving.getBytes(StandardCharsets.UTF_8));
        zet("klaar", id);
        bewaar();
        ruimOp();
    }

    private void ruimOp() {
        Set<String> houd = new HashSet<>();
        for (String w : new String[] { "actief", "vorige", "klaar" }) {
            Map<String, Regel> k = wat(w).isEmpty() ? null : lees(wat(w));
            if (k == null) continue;
            houd.add(wat(w));
            for (Regel r : k.values()) houd.add(r.hash);
        }
        for (File f : lijst(bestanden)) if (!houd.contains(f.getName())) f.delete();
        for (File f : lijst(sets)) if (!houd.contains(f.getName().replaceAll("\\..*", ""))) f.delete();
        for (File f : lijst(map)) if (f.getName().endsWith(".deel") && System.currentTimeMillis() - f.lastModified() > 3600_000L) f.delete();
    }

    private static File[] lijst(File m) {
        File[] l = m.listFiles();
        return l == null ? new File[0] : l;
    }

    // ---- bestanden

    /** het bestand voor een pad van het spel, of null als dat uit de APK komt */
    File zoek(String pad) {
        Regel r = kaart.get(pad);
        return r == null ? null : new File(bestanden, r.hash);
    }

    boolean heeft(String hash, long grootte) {
        return hash.matches("[0-9a-f]{64}") && new File(bestanden, hash).length() == grootte && new File(bestanden, hash).exists();
    }

    /** alleen de vaste bronnen uit de APK; elk eindigt op een schuine streep, dus de host ligt vast */
    private boolean mag(String adres) {
        if (adres.contains("..") || adres.contains("\\") || adres.toLowerCase(java.util.Locale.ROOT).contains("%2e")) return false;
        for (String b : bronnen) if (adres.startsWith(b)) return true;
        return false;
    }

    private HttpURLConnection open(String adres) throws IOException {
        if (!mag(adres)) throw new IOException("deze bron mag niet");
        HttpURLConnection c = (HttpURLConnection) new URL(adres).openConnection();
        c.setConnectTimeout(15_000);
        c.setReadTimeout(30_000);
        c.setInstanceFollowRedirects(false); // een doorverwijzing kan ergens anders heen gaan
        c.setUseCaches(false);
        if (c.getResponseCode() != 200) {
            int code = c.getResponseCode();
            c.disconnect();
            throw new IOException("antwoord " + code);
        }
        return c;
    }

    /** een kleine tekst van een van de bronnen */
    String leesNet(String adres, int max) throws IOException {
        HttpURLConnection c = open(adres);
        try (InputStream i = c.getInputStream()) {
            return new String(alles(i, max), StandardCharsets.UTF_8);
        } finally {
            c.disconnect();
        }
    }

    /** haalt één bestand op bij het eerste adres waar het klopt */
    void haal(String[] adressen, String hash, long grootte) throws IOException {
        if (!hash.matches("[0-9a-f]{64}") || grootte < 0 || grootte > GROOTSTE) throw new IOException("geen goede regel");
        if (heeft(hash, grootte)) return;
        IOException fout = new IOException("geen adres");
        for (String a : adressen)
            try {
                haalEen(a, hash, grootte);
                return;
            } catch (IOException e) {
                fout = e;
            }
        throw fout;
    }

    private void haalEen(String adres, String hash, long grootte) throws IOException {
        File t = new File(map, UUID.randomUUID() + ".deel");
        HttpURLConnection c = open(adres);
        try {
            MessageDigest d = sha();
            long n = 0;
            try (InputStream i = c.getInputStream(); FileOutputStream o = new FileOutputStream(t)) {
                byte[] b = new byte[64 << 10];
                for (int k; (k = i.read(b)) > 0; ) {
                    if ((n += k) > grootte) throw new IOException("groter dan de lijst zegt");
                    d.update(b, 0, k);
                    o.write(b, 0, k);
                }
                o.getFD().sync();
            }
            if (n != grootte) throw new IOException("kleiner dan de lijst zegt");
            if (!hex(d.digest()).equals(hash)) throw new IOException("het controlegetal klopt niet");
            zetNeer(t, new File(bestanden, hash));
        } finally {
            t.delete();
            c.disconnect();
        }
    }

    long ruimte() {
        return map.getUsableSpace();
    }

    private static byte[] alles(InputStream i, int max) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] b = new byte[16 << 10];
        for (int k; (k = i.read(b)) > 0; ) {
            if (o.size() + k > max) throw new IOException("te groot");
            o.write(b, 0, k);
        }
        return o.toByteArray();
    }

    private static MessageDigest sha() {
        try {
            return MessageDigest.getInstance("SHA-256");
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private static String hex(byte[] b) {
        StringBuilder s = new StringBuilder();
        for (byte x : b) s.append(Character.forDigit((x >> 4) & 15, 16)).append(Character.forDigit(x & 15, 16));
        return s.toString();
    }
}

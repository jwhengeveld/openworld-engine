// Laat tools/test/los/appbij.test.mjs de echte bestandskant van de Android-schil (android/app/Versies.java) gebruiken zonder toestel.
// Eén opdracht per regel: de map van het toestel, de opdracht en de rest, elk in base64 met spaties ertussen; één antwoord per regel: "+" of "-" en een tekst in base64.
package app.jwh.opencity;

import java.io.BufferedReader;
import java.io.File;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;

final class Proef {
    public static void main(String[] a) throws Exception {
        Map<String, Versies> toestellen = new HashMap<>();
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
        for (String r; (r = in.readLine()) != null; ) {
            String[] alles = r.split(" ", -1), d = new String[alles.length - 1];
            String map = new String(Base64.getDecoder().decode(alles[0]), StandardCharsets.UTF_8);
            Versies v = toestellen.get(map);
            for (int i = 0; i < d.length; i++) d[i] = new String(Base64.getDecoder().decode(alles[i + 1]), StandardCharsets.UTF_8);
            String uit = "", teken = "+";
            try {
                switch (d[0]) {
                    // een nieuwe start van de app: alles komt weer van de schijf
                    case "open": toestellen.put(map, new Versies(new File(map), d[1], d[2].split(" "))); break;
                    case "start": v.start(); break;
                    case "goed": v.goed(); break;
                    case "weg": v.weg(Long.parseLong(d[1])); break;
                    case "weerTerug": v.weerTerug(); break;
                    case "opgeven": v.opgeven(); break;
                    case "opProef": uit = "" + v.opProef(); break;
                    case "zoek": uit = v.zoek(d[1]) == null ? "" : v.zoek(d[1]).getPath(); break;
                    case "wat": uit = v.wat(d[1]); break;
                    case "naam": uit = v.naamVan(d[1]); break;
                    case "beschrijving": uit = v.beschrijving(); break;
                    case "melding": uit = v.melding(); break;
                    case "lees": uit = v.leesNet(d[1], Integer.parseInt(d[2])); break;
                    case "heeft": uit = "" + v.heeft(d[1], Long.parseLong(d[2])); break;
                    case "haal": v.haal(d[1].split(" "), d[2], Long.parseLong(d[3])); break;
                    case "zetKlaar": v.zetKlaar(d[1], d[2], d[3]); break;
                    default: throw new IllegalArgumentException(d[0]);
                }
            } catch (Exception e) {
                teken = "-";
                uit = String.valueOf(e.getMessage());
            }
            System.out.println(teken + Base64.getEncoder().encodeToString(uit.getBytes(StandardCharsets.UTF_8)));
        }
    }
}

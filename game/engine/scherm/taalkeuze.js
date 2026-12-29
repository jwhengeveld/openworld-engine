// De taalkeuze op het startscherm en bij Instellingen: een knop per taal die compleet is, elk met zijn eigen naam. Na een keuze begint het spel opnieuw, want
// borden, geluid en kaarten in het geheugen zijn in de oude taal gemaakt.
import { KLAAR, TALEN, taal, zetTaal } from '../kern/taal/taal.js';

/** vult elk vak met data-taalkeuze */
export function toonTaalkeuze() {
  for (const vak of document.querySelectorAll('[data-taalkeuze]'))
    vak.replaceChildren(
      ...KLAAR.map(code => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = TALEN[code];
        b.lang = code;
        b.setAttribute('aria-pressed', code === taal() ? 'true' : 'false');
        b.onclick = async () => {
          if (code === taal()) return;
          await zetTaal(code);
          location.reload();
        };
        return b;
      })
    );
}

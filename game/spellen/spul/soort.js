// Meldt een voorwerp aan met een naam in de taal van de speler: ding.<id> uit taal/.
import { soort as meld } from '../../engine/leven/spul/spul.js';
import { t } from './taal/index.js';

export const soort = (id, o) =>
  Object.defineProperty(meld(id, o), 'naam', { get: () => t('ding.' + id), enumerable: true, configurable: true });

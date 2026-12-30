// {{NAAM}}: alles waaraan je op straat ziet in welk land je bent. Wat elk veld doet staat in docs/LANDEN.md van de engine. Wat je weglaat blijft algemeen.
export default {
  id: '{{ID}}'.slice(5), // de landcode in kleine letters
  rijdt: 'rechts',
  kenteken: { vlak: '#f1f1ee', letter: '#111111', patronen: ['LL DDD LL'] },
  lichten: { paal: '#94979a', kast: '#222325' },
  naambord: { vlak: '#0b3a8c', letter: '#ffffff', rand: '#ffffff' },
};

# Van bronmodel naar spelmodel

Hulpscripts waarmee de voertuigen en mensen zijn omgezet. Vul eerst de paden in: `WERKMAP` (map voor tussenbestanden) en `ROCKETBOX` (kopie van microsoft/Microsoft-Rocketbox).

- `ua.py`, `uamesh.py`: lezen van CARLA-voertuigen. `kit/wagen.py`: detailniveaus, texturen en inpakken.
- `bl/mens.py`: skelet, huid en bewegingen uit FBX (draait met de Python-module `bpy`). `kit/mens.py`: detailniveaus, texturen en `beweeg.bin`.
- `bl/bouw.py`, `bl/bus.py`: zelfgemaakte modellen, zoals de bus.

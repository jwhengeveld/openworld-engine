# Van bronmodel naar spelmodel

Hulpscripts waarmee de voertuigen en mensen zijn omgezet. Vul eerst de paden in: `WERKMAP` (map voor tussenbestanden) en `ROCKETBOX` (kopie van microsoft/Microsoft-Rocketbox).

- `ua.py`, `uamesh.py`: lezen van CARLA-voertuigen. `kit/wagen.py`: detailniveaus, texturen en inpakken.
- `kit/ambu.py`: maakt de ambulance (`game/data/w_ambu.bin`) uit de bestelbus: langer, hoger, met zorgruimte, achterdeuren en lampen. Draaien met `UIT=<pad naar game>`; heeft geen brontexturen nodig.
- `motor/motor.py`: maakt de motor en de helm (`game/data/w_motor.bin`) uit vormen in code (`motor/vorm`, naar Tampere 2027, MIT). Nodig: `three` en `meshoptimizer` in `npm/`, en in Python numpy en embreex.
- `bl/mens.py`: skelet, huid en bewegingen uit FBX (draait met de Python-module `bpy`). `kit/mens.py`: detailniveaus, texturen en `beweeg.bin`.
- `bl/bouw.py`, `bl/bus.py`: zelfgemaakte modellen, zoals de bus.

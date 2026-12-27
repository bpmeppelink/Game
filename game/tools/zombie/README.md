# Zombie maken

Bouwt een zombie als eigen 3D-model: lichaam uit het CC0-basislichaam van MakeHuman, kleren, pet en
haar uit eigen berekening, het gezicht op maat van een referentiefoto. Alle uiterlijken hebben
hetzelfde skelet (`B` in geo.py), dus `src/engine/zombie.js` beweegt ze allemaal.

    git clone --depth 1 https://github.com/makehumancommunity/makehuman
    pip install numpy scipy opencv-python-headless
    npm i @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions meshoptimizer   # plus toktx (KTX-Software 4.4)
    MH_DATA=…/makehuman/makehuman/data ZOMBIE_REF=foto.jpg ./build.sh dreads

- `headfit.py`: lijst `P` met punten op het model en dezelfde punten op de foto (uitsnede van 340x360
  vanaf 320,70, vier keer vergroot). Andere foto: deze punten en de uitsnede aanpassen.
- `head.py`: leeftijd, gewicht en uitdrukking. `python3 head.py` tekent het hoofd met een raster.
- `geo.py`: vorm van colbert, shirt, broek, schoenen, pet en dreadlocks. `python3 geo.py` tekent het model.
- `tex.py`: stof, bloed, huid, reliëf en schaduw; schrijft het ruwe model.
- `pack.mjs`: verkleint het voor de telefoon.

Referentiefoto's nooit in de repo zetten.

## De zombies van buiten

`buiten.py` maakt `terras1`, `terras2`, `terras3`, `trompet` en `stoel` (de dikke man in de draaistoel binnen). Kleding en haar staan bovenin in `L`; het
gezicht en de huid zijn verzonnen en berekend, er komt geen foto bij kijken. Hij gebruikt stukken van
`geo.py` en `tex.py`: verander je daar de tussenkopjes, kijk dan of dit nog werkt.

    MH_DATA=…/makehuman/makehuman/data ZOMBIE_OUT=/tmp/zombie/ python3 buiten.py terras1   # ook een voorbeeldplaatje
    node pack.mjs /tmp/zombie/terras1.glb ../../public/zombie/terras1.glb 0.45 <map van KTX-Software>

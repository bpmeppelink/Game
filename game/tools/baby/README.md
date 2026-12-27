# Zombiebaby maken

Eigen 3D-model voor het einde: lijfje uit het CC0-basislichaam van MakeHuman (babyvorm), hansop en jutelap
als gesimuleerde stof, matras en kussen, alle kleuren zelf geschilderd. Er zit geen foto in.

    git clone --depth 1 https://github.com/makehumancommunity/makehuman
    pip install numpy scipy opencv-python-headless
    npm i @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions meshoptimizer   # plus toktx (KTX-Software 4.4)
    export MH_DATA=…/makehuman/makehuman/data ZOMBIE_OUT=/tmp/baby/; mkdir -p $ZOMBIE_OUT
    (cd ../zombie && g++ -O3 -fopenmp -ffast-math -shared -fPIC rast.cpp -o rast.so); g++ -O3 -ffast-math -march=native -shared -fPIC cloth.cpp -o cloth.so
    python3 tex.py && node pack.mjs /tmp/baby/baby.glb ../../public/ending/baby.glb [map van KTX-Software]

- `body.py`: gezicht en uitdrukking, mond open en dicht. `shape.py`: houding, tanden, stof, kussen. `view.py` tekent de vorm.
- `tex.py`: huid, bloed, vuil, schaduw en het wegschrijven. Vormverandering `open` = mond; botten: head, arm, fore, hand (L/R).
- `paint.py <map>`: afgebladderde verf van het ledikant (wieg_d, wieg_n, wieg_a), daarna `../encode.sh`.

#!/bin/bash
# PNG -> KTX2 (blijft gecomprimeerd in het geheugen van de telefoon). encode.sh <png-map> <uitvoermap>
# Vereist: toktx uit KTX-Software.
one() { f=$1; b=$(basename "$f" .png); o=$2/$b.ktx2
  case $b in
    brick_n|flora_n|gelakt_n|verf_n|klinker_n|stoep_n|plaster_n|flaking_n|plinth_n) toktx --lower_left_maps_to_s0t0 --t2 --genmipmap --assign_oetf linear --assign_primaries none --encode uastc --uastc_quality 1 --uastc_rdo_l 1.5 --uastc_rdo_d 2048 --zcmp 19 "$o" "$f";;
    *_n) toktx --lower_left_maps_to_s0t0 --t2 --resize 512x512 --genmipmap --assign_oetf linear --assign_primaries none --encode uastc --uastc_quality 2 --uastc_rdo_l 1.5 --uastc_rdo_d 2048 --zcmp 19 "$o" "$f";;
    klinker_a|stoep_a) toktx --lower_left_maps_to_s0t0 --t2 --genmipmap --assign_oetf linear --assign_primaries none --encode uastc --uastc_quality 1 --uastc_rdo_l 2 --uastc_rdo_d 2048 --zcmp 19 "$o" "$f";;
    noise_x) toktx --lower_left_maps_to_s0t0 --t2 --genmipmap --assign_oetf linear --assign_primaries none --encode uastc --uastc_quality 1 --uastc_rdo_l 1 --zcmp 19 "$o" "$f";;
    *_a|*_x) toktx --lower_left_maps_to_s0t0 --t2 --genmipmap --assign_oetf linear --assign_primaries none --encode etc1s --clevel 2 --qlevel 160 "$o" "$f";;
    *) toktx --lower_left_maps_to_s0t0 --t2 --genmipmap --assign_oetf srgb --encode etc1s --clevel 2 --qlevel 200 "$o" "$f";;
  esac; }
export -f one; mkdir -p "$2"
find "$1" -name '*.png' | xargs -P 4 -I{} bash -c 'one {} '"$2"

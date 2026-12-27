#!/bin/bash
# build.sh <uiterlijk>   maakt public/zombie/<uiterlijk>.glb (zie README.md)
set -e
cd "$(dirname "$0")"; export ZOMBIE_OUT=${ZOMBIE_OUT:-/tmp/zombie/}; mkdir -p "$ZOMBIE_OUT" ../../public/zombie
g++ -O3 -fopenmp -ffast-math -shared -fPIC rast.cpp -o rast.so
python3 tex.py "$ZOMBIE_OUT/$1"
node pack.mjs "$ZOMBIE_OUT/$1.glb" "../../public/zombie/$1.glb" 0.62 $KTX_HOME

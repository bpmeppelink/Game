// Maakt public/props/*.glb uit CC0-modellen van Poly Haven: minder driehoeken, KTX2-texturen.
// Gebruik: node props.mjs <map met modellen> <uitvoermap>   (npm: @gltf-transform/*, meshoptimizer, sharp; toktx in PATH)
import { NodeIO, PropertyType } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRTextureBasisu, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { weld, simplify, prune, dedup, mergeDocuments, unpartition, flatten, reorder, quantize } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp'; import fs from 'fs'; import path from 'path'; import os from 'os'; import { execFile } from 'child_process'; import { promisify } from 'util';
const run = promisify(execFile); const [,, SRC, OUT, ONLY] = process.argv;
// kleurverloop naar een andere kleur (cognac leer zoals op de foto's)
const cognac = { a: [38, 17, 8], b: [214, 128, 70], g: 0.62 }, darkOak = { a: [22, 12, 7], b: [120, 74, 46], g: 1.1 };
const P = {
  binnen: {
    sofa_02: { t: 2700, x: 1024, ramp: cognac }, Ottoman_01: { t: 2500, x: 512, ramp: cognac }, mid_century_lounge_chair: { t: 5000, x: 1024 },
    modern_wooden_cabinet: { t: 5000, x: 1024 }, ceiling_fan: { t: 4000, x: 512 }, television_02: { t: 1500, x: 512 }, boombox: { t: 3500, x: 512 },
    potted_plant_02: { t: 16000, x: 512 }, potted_plant_04: { t: 3000, x: 256 }, planter_pot_clay: { t: 900, x: 256 }, dry_branches_medium_01: { t: 3500, x: 512 },
    throw_pillows_01: { t: 2400, x: 512, ramp: { a: [30, 44, 60], b: [120, 150, 176], g: 1 } }, mantel_clock_01: { t: 3500, x: 512 }, wall_clock: { t: 1500, x: 256 }, Ukulele_01: { t: 4500, x: 512 },
    fancy_picture_frame_01: { t: 900, x: 512 }, fancy_picture_frame_02: { t: 4000, x: 512 }, hanging_picture_frame_03: { t: 3000, x: 512 }, postcard_set_01: { t: 2700, x: 1024 },
    dining_chair_02: { t: 5000, x: 512 }, wooden_bookshelf_worn: { t: 3000, x: 1024 }, book_encyclopedia_set_01: { t: 9000, x: 512 }, hanging_industrial_lamp: { t: 4000, x: 512 },
    ceramic_vase_01: { t: 900, x: 128 }, wicker_basket_01: { t: 5000, x: 512 }, side_table_01: { t: 1500, x: 512 }, vintage_suitcase: { t: 5000, x: 512 },
    electric_stove: { t: 5000, x: 1024 }, pot_enamel_01: { t: 2500, x: 256 }, brass_pan_01: { t: 1500, x: 256 }, vintage_electric_kettle: { t: 3500, x: 256 }, all_purpose_cleaner: { t: 1500, x: 256 },
    bleach_bottle: { t: 1200, x: 256 }, russian_food_cans_01: { t: 1300, x: 256 }, wine_bottles_01: { t: 5000, x: 256 }, wooden_cutting_board: { t: 700, x: 256 }, tea_set_01: { t: 7000, x: 256 }, vintage_microwave: { t: 3000, x: 512 },
    wooden_bowl_01: { t: 1800, x: 256 }, painted_wooden_nightstand: { t: 470, x: 512 }, alarm_clock_01: { t: 2500, x: 256 }, folding_wooden_stool: { t: 2500, x: 256 }, wooden_stool_01: { t: 2500, x: 512 },
    cardboard_box_01: { t: 2500, x: 512 }, trashbag: { t: 3500, x: 512 }, rubber_duck_toy: { t: 1500, x: 256 }, plunger: { t: 900, x: 256 }, power_box_01: { t: 5000, x: 512 },
    rubber_boots: { t: 3000, x: 256, n: /boots_dirt/ }, plastic_broom: { t: 3000, x: 256 }, dustpan: { t: 1200, x: 256 }, industrial_wall_lamp: { t: 3000, x: 256 }, street_rat: { t: 4000, x: 512 }, desk_lamp_arm_01: { t: 5000, x: 256 }, stationery_supplies: { t: 1500, x: 256 },
  },
  buiten: {
    covered_car: { t: 9000, x: 1024 }, utility_box_02: { t: 3000, x: 512 }, metal_trash_can: { t: 4500, x: 512, n: /rust/ }, water_manhole_cover: { t: 1500, x: 512 }, old_tyre: { t: 1200, x: 256 },
    weed_plant_02: { t: 5000, x: 512 }, nettle_plant: { t: 9000, x: 512 }, shrub_04: { t: 12000, x: 512 }, concrete_road_barrier_02: { t: 2500, x: 512 }, outdoor_table_chair_set_01: { t: 7000, x: 512, ramp: darkOak, rampMat: /./ },
    plastic_crate_02: { t: 3000, x: 256 }, fern_02: { t: 5000, x: 512 }, dead_tree_trunk_02: { t: 3000, x: 512 },
  },
};
await MeshoptSimplifier.ready; await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'props-'));
const tris = (d) => d.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((s, p) => s + (p.getIndices() || p.getAttribute('POSITION')).getCount() / 3, 0);
let id = 0;
async function prop(name, c) {
  const doc = await io.read(path.join(SRC, name, name + '.gltf')); const root = doc.getRoot(); const buf = root.listBuffers()[0];
  await doc.transform(flatten());
  if (c.n) for (const n of root.listNodes()) if (n.getMesh() && !c.n.test(n.getName())) n.dispose();
  await doc.transform(prune({ keepAttributes: false }), weld());
  const t0 = tris(doc); if (t0 > c.t) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: c.t / t0, error: 0.02 }));
  // één knooppunt met de naam van het model
  const scene = root.listScenes()[0]; const top = doc.createNode(name);
  for (const n of scene.listChildren()) { scene.removeChild(n); top.addChild(n); } scene.addChild(top);
  const colours = new Set(root.listMaterials().map((m) => m.getBaseColorTexture()).filter(Boolean)); const normals = new Set(root.listMaterials().map((m) => m.getNormalTexture()).filter(Boolean));
  for (const m of root.listMaterials()) m.setName(name + '/' + m.getName());
  await Promise.all(root.listTextures().map(async (t) => {
    const col = colours.has(t), nor = normals.has(t); const src = path.join(tmp, `${id++}`);
    const size = col ? c.x : Math.max(128, c.x / 2);
    let img = sharp(Buffer.from(t.getImage())); const meta = await img.metadata(); const alpha = meta.hasAlpha && !(await img.stats()).isOpaque;
    img = img.resize(size, size, { fit: 'fill' }); img = alpha ? img.ensureAlpha() : img.removeAlpha();
    let { data, info } = await img.raw().toBuffer({ resolveWithObject: true }); const ch = info.channels;
    if (ch < 3) { const o = Buffer.alloc(info.width * info.height * 3); for (let i = 0; i < info.width * info.height; i++) o.fill(data[i * ch], i * 3, i * 3 + 3); data = o; info.channels = 3; }
    const k = info.channels;
    if (col && c.ramp) for (let i = 0; i < data.length; i += k) { const l = Math.min(1, Math.pow((0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2]) / 255, c.ramp.g)); for (let q = 0; q < 3; q++) data[i + q] = c.ramp.a[q] + (c.ramp.b[q] - c.ramp.a[q]) * l; }
    if (col) { const a = [0, 0, 0]; let w = 0; for (let i = 0; i < data.length; i += k * 7) { const o = k > 3 ? data[i + 3] / 255 : 1; w += o; for (let q = 0; q < 3; q++) a[q] += o * Math.pow(data[i + q] / 255, 2.2); } for (const m of root.listMaterials()) if (m.getBaseColorTexture() === t) m.setExtras({ avg: a.map((v) => +(v / w).toFixed(4)) }); }
    await sharp(data, { raw: { width: info.width, height: info.height, channels: k } }).png().toFile(src + '.png');
    await run('toktx', ['--t2', '--genmipmap', '--assign_oetf', col ? 'srgb' : 'linear', '--assign_primaries', col ? 'bt709' : 'none', '--encode', 'etc1s', '--clevel', '2', '--qlevel', nor ? '255' : '180', src + '.ktx2', src + '.png']);
    t.setImage(fs.readFileSync(src + '.ktx2')).setMimeType('image/ktx2').setURI('');
  }));
  console.log(name, Math.round(t0), '->', Math.round(tris(doc)));
  return doc;
}
fs.mkdirSync(OUT, { recursive: true });
for (const [pack, list] of Object.entries(P)) {
  if (ONLY && pack !== ONLY) continue;
  const names = Object.keys(list), docs = {}; let i = 0;
  await Promise.all([0, 1, 2, 3].map(async () => { while (i < names.length) { const n = names[i++]; docs[n] = await prop(n, list[n]); } }));
  const main = docs[names[0]];
  for (const n of names.slice(1)) mergeDocuments(main, docs[n]);
  const root = main.getRoot(); const [s0, ...rest] = root.listScenes();
  for (const s of rest) { for (const c of s.listChildren()) { s.removeChild(c); s0.addChild(c); } s.dispose(); }
  main.createExtension(KHRTextureBasisu).setRequired(true);
  await main.transform(dedup({ propertyTypes: [PropertyType.ACCESSOR, PropertyType.TEXTURE] }), prune({ keepExtras: true }), unpartition(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14 }));
  main.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  await io.write(path.join(OUT, pack + '.glb'), main);
  console.log(pack, (fs.statSync(path.join(OUT, pack + '.glb')).size / 1e6).toFixed(1), 'MB', Math.round(tris(main)), 'driehoeken');
}

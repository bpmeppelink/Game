// Verkleint het ruwe model voor de telefoon.  node pack.mjs <ruw.glb> <uit.glb> [map met toktx]
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS, KHRTextureBasisu } from '@gltf-transform/extensions'; import { weld, simplifyPrimitive, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'; import { execFile } from 'node:child_process'; import { promisify } from 'node:util'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const [,, src, out, ktx = ''] = process.argv, run = promisify(execFile), KEEP = { body: 0.42, bed: 0.4 }; // het gezicht blijft zoals het is
await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder }), doc = await io.read(src);
await doc.transform(weld());
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) if (KEEP[m.getName()]) simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: KEEP[m.getName()], error: 0.004, lockBorder: false });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'zb')), env = { ...process.env, LD_LIBRARY_PATH: ktx ? path.join(ktx, 'lib') : '' }, bin = ktx ? path.join(ktx, 'bin/toktx') : 'toktx';
doc.createExtension(KHRTextureBasisu).setRequired(true);
await Promise.all(doc.getRoot().listTextures().map(async (t) => {
  const n = t.getName(), f = path.join(tmp, n + '.png'), o = f.replace('.png', '.ktx2'); fs.writeFileSync(f, t.getImage());
  const lin = ['--assign_oetf', 'linear', '--assign_primaries', 'none'], a = n.endsWith('nrm') ? [...lin, '--encode', 'uastc', '--uastc_quality', '1', '--uastc_rdo_l', '2.5', '--uastc_rdo_d', '2048', '--zcmp', '19', '--scale', '0.5']
    : n.endsWith('orm') ? [...lin, '--encode', 'etc1s', '--clevel', '2', '--qlevel', '160'] : ['--assign_oetf', 'srgb', '--encode', 'uastc', '--uastc_quality', '1', '--uastc_rdo_l', '2.5', '--uastc_rdo_d', '4096', '--zcmp', '19'];
  await run(bin, ['--t2', '--genmipmap', '--threads', '2', ...a, o, f], { env }); t.setImage(new Uint8Array(fs.readFileSync(o))).setMimeType('image/ktx2'); console.log(n, fs.statSync(o).size);
}));
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' })); await io.write(out, doc);
let n = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) n += p.getIndices().getCount() / 3; console.log(fs.statSync(out).size, 'bytes', n, 'driehoeken');

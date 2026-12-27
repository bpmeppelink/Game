// Maakt van het ruwe model een klein bestand voor de telefoon: minder driehoeken, ingepakte
// texturen (KTX2) en compacte getallen.  node pack.mjs <ruw.glb> <uit.glb> [deel driehoeken] [map met toktx]
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS, KHRTextureBasisu } from '@gltf-transform/extensions'; import { weld, simplify, reorder, quantize, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'; import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const [,, src, out, ratio = '0.62', ktx = ''] = process.argv;
await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(src); void reorder; void quantize;
await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: +ratio, error: 0.0012, lockBorder: false }));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'zk')), bin = ktx ? path.join(ktx, 'bin/toktx') : 'toktx', env = { ...process.env, LD_LIBRARY_PATH: ktx ? path.join(ktx, 'lib') : '' };
doc.createExtension(KHRTextureBasisu).setRequired(true);
for (const t of doc.getRoot().listTextures()) {
  const f = path.join(tmp, t.getName() + '.png'), o = f.replace('.png', '.ktx2'); fs.writeFileSync(f, t.getImage());
  const a = t.getName() === 'nrm' ? ['--assign_oetf', 'linear', '--assign_primaries', 'none', '--encode', 'uastc', '--uastc_quality', '1', '--uastc_rdo_l', '2.5', '--uastc_rdo_d', '2048', '--zcmp', '19', '--resize', '1024x1024']
    : t.getName() === 'orm' ? ['--assign_oetf', 'linear', '--assign_primaries', 'none', '--encode', 'etc1s', '--clevel', '2', '--qlevel', '160'] : ['--assign_oetf', 'srgb', '--encode', 'uastc', '--uastc_quality', '1', '--uastc_rdo_l', '2.5', '--uastc_rdo_d', '4096', '--zcmp', '19'];
  execFileSync(bin, ['--t2', '--genmipmap', ...a, o, f], { env, stdio: 'inherit' });
  t.setImage(new Uint8Array(fs.readFileSync(o))).setMimeType('image/ktx2'); console.log(t.getName(), fs.statSync(o).size);
}
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(out, doc); let n = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) n += p.getIndices().getCount() / 3; console.log(out, fs.statSync(out).size, 'bytes', n, 'driehoeken');

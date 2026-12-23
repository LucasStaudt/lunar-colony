"""Gera src/player/SuitMeshLow.ts a partir de src/player/SuitMesh.ts: o mesmo traje com menos triângulos.

O jogador usa o traje completo. A equipe usa este, porque em Collins há até sete pessoas na tela
e cada traje completo custa 24 mil triângulos, contados duas vezes por causa da sombra.

Uso (na raiz do projeto):  pip install fast-simplification numpy  &&  python tools/suit/make_low.py [fração]
"""
import json, sys
from pathlib import Path
import numpy as np, fast_simplification as fs

root = Path(__file__).resolve().parents[2]
keep = float(sys.argv[1]) if len(sys.argv) > 1 else .36
src = (root/'src/player/SuitMesh.ts').read_text(encoding='utf-8')
parts = json.loads(src[src.index('=[[')+1:src.rindex(']')+1])
out, before, after = [], 0, 0
for joint, key, coords, index in parts:
    if joint in ('pocket', 'shoot', 'flower', 'seed'): continue  # só o jogador usa
    v, f = np.array(coords, np.float32).reshape(-1, 3), np.array(index, np.int64).reshape(-1, 3)
    # Vértices iguais viram um só, senão a peça abre nas emendas.
    u, inv = np.unique(np.round(v, 5), axis=0, return_inverse=True)
    f = inv.reshape(-1)[f]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
    before += len(index)//3
    # Capacete e visor fazem a silhueta: perdem menos.
    k = min(1, keep*1.45) if joint == 'helmet' and key in ('shell', 'lens', 'brass') else keep
    target = max(24, int(len(f)*k))
    if len(f) > target:
        u, f = fs.simplify(u.astype(np.float32), f.astype(np.int32), target_count=target)
    after += len(f)
    out.append([joint, key, [round(float(x), 4) for x in np.asarray(u).reshape(-1)], [int(i) for i in np.asarray(f).reshape(-1)]])
text = '// Gerado por tools/suit/make_low.py a partir de SuitMesh.ts. Não editar à mão.\nexport const suitPartsLow:[string,string,number[],number[]][]=' + json.dumps(out, separators=(',', ':')) + ';\n'
(root/'src/player/SuitMeshLow.ts').write_text(text, encoding='utf-8')
print(f'{before} -> {after} triângulos, {len(text)//1024} KB')

# Coração por dentro: como o modelo é gerado

Entrada: `public/medicine/models/nih-hra-heart-interior-v1.glb` (NIH 3D / HRA, não alterado).
Saída: `public/medicine/models/flora-heart-interior-v2.glb`.

Roda com o Python do Blender 5.2, numa pasta de trabalho com estes arquivos e `PYTHONUTF8=1`:

1. `fatias.py` lê o modelo e grava `nih1.npz`.
2. `cav.py` e depois `cav2.py` tiram as quatro cavidades (`cav1.npz`). O segundo refaz só o ventrículo direito.
3. `campo.py -- 0.55` monta paredes, vasos, trabéculas, papilares e pectíneos (usa `detalhe.py`).
4. `malha.py -- 300000` simplifica, separa por estrutura, faz valvas e cordas (`valvas.py`) e grava `coracao.glb`.
5. `cena.py -- 5 1 0 foto.png` fotografa o corte (posição do corte, valvas de entrada e de saída de 0 a 1).

As medidas estão em milímetros, no mesmo espaço do modelo do NIH. O atributo `_OPEN` guarda a abertura das valvas e das cordas; `_TURN`, o giro da normal; `_SHADE`, sombra, endocárdio, anel fibroso e face de fora.

# Edição "vidro líquido" (quadro inteiro, pessoa recortada)

Primeiro vídeo: `2026-12-26` · Libertadores 2027 (99 s de gravação → 77,6 s).

O que muda em relação ao `modelo.html`: o quadro é 1080×1920 inteiro, a pessoa é recortada da parede e fica na
frente do campo do site, os painéis são de vidro translúcido e os discos do fundo trocam para as cores dos times.
Na abertura, na final e na despedida a parede de verdade volta e o texto passa atrás da cabeça.

Ordem (rodar numa pasta de trabalho fora do git, com `raw.mp4` e estes arquivos dentro; `build/` = index.html,
`img/`, `fontes/` com o Archivo e `escudos/` copiados de `midia/escudos/hd/`):

1. `cortes.py` corta voz e câmera nos mesmos quadros (os trechos mantidos estão em `seg`).
2. `matte2.py 0` e `matte2.py 1` recortam a pessoa (u2net_human_seg.onnx, do release v0.0.0 do rembg no GitHub, em
   `modelos/`). Leva ~40 min em 2 núcleos.
3. `falhas.py` mede os buracos do recorte e `conserta.py` cobre com os quadros vizinhos (o recorte erra quando a mão
   passa na frente da camisa; confira sempre). Guarde o original em `mj0/`.
4. `cen.js` monta no simulador o mesmo cenário narrado e `telas.py` fotografa o site com ele: as telas do vídeo são
   do site de verdade e batem com a fala. Os placares que não são citados saem da simulação.
5. `ev.py` exporta os eventos de som do `index.html`; `som.py` sintetiza efeitos e batucada, trata a voz e mixa.
6. `render.py 0` e `render.py 1` (servidor na porta 8790) geram as duas metades a 33 fps (1,1×, um quadro da
   gravação por quadro do vídeo). Junte pelo filtro `concat` com `setpts=N/33/TB` e confira que deu o mesmo número de
   quadros do corte: o `concat -c copy` perde 4 quadros.

No `index.html` o relógio `c` é o segundo da gravação já cortada; cada cena é `cena(início, fim, camada, monta)` e
cada som é `ev(c, tipo, ganho)`.

Cortes deste vídeo: pausas acima de ~0,3 s e a primeira tentativa do "muito obrigado aí pela..." (refeita em seguida).

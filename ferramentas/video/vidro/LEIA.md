# Edição "vidro líquido": como fazer

Nasceu no vídeo da Libertadores 2027 (26/12/2026, 99 s de gravação → 77,6 s), que o Jean aprovou ("ficou bom demais").
É a referência de acabamento dos vídeos do perfil. O `roteiro.js` daqui é esse vídeo inteiro: comece copiando dele.

| arquivo | para quê |
|---|---|
| `vidro.py` | todos os passos num comando só (`python vidro.py --help`) |
| `motor.js` | câmera, pessoa recortada, vidro, legenda, tremida, clarão, transições, player |
| `roteiro.js` | dados e cenas de um vídeo |
| `index.html` | visual (CSS) e painel do player |
| `som.py` | 26 efeitos, batucada e mixagem, tudo sintetizado |
| `cen.js` | exemplo: monta no simulador o mesmo cenário da fala, para as telas do site baterem |
| `img/` | telas do site usadas no exemplo |

## Passo a passo

```bash
P=~/w; mkdir -p $P; cp gravacao.mp4 $P/raw.mp4; V=ferramentas/video/vidro/vidro.py
python $V transcrever --pasta $P      # palavras com tempo, frases, pausas e um rascunho de seg.json
# edite $P/seg.json: tire instruções faladas, repetições e tropeços
python $V cortar --pasta $P           # imprime DURC, EMENDAS e a FALA já no tempo novo
cp ferramentas/video/vidro/roteiro.js $P/   # e reescreva: dados, FALA e cenas
python $V montar --pasta $P
python $V quadros 0.02 5 12 --pasta $P      # folha.jpg: olhe ANTES de recortar e renderizar
python $V recortar --pasta $P         # ~20 min para 85 s em 2 núcleos; rode em segundo plano enquanto escreve as cenas
python $V som --pasta $P
python $V render --pasta $P --player --saida final.mp4   # ~10 min; --de C --ate C refaz só um trecho
```

O player interativo é a pasta `build/` publicada como artifact (index.html, js, cam.mp4, mp3, fontes, img, escudos).
Os botões "Santos ou Boca" do painel são do exemplo: troque no `index.html` e no fim do `motor.js`, ou tire.

## Relógio

`c` é o segundo da gravação já cortada; o vídeo toca a 1,1×. Tudo é função de `c`: `P(c0, d)` vai de 0 a 1 em `d`
segundos a partir da palavra dita em `c0`; `mola`, `sai`, `ent` e `vai` são as curvas. Cena nova:
`cena(início, fim, camada, r => { monta; ev(c, 'som', ganho); return () => { desenha } }, 'Capítulo')`.
Camadas, de trás para a frente: campo, parede, `atras` (atrás da pessoa), `palco` (painéis), pessoa, `frente`, legenda.

Peças prontas: `vidro()`, `esc()` (escudo), `bate()` (cai na tela), `gota()` (painel que estica como gota), `quebra()`
(racha e cai: eliminado), `duelo()` (dois times), `onda()`, `sobe()`, `meio()` (texto que se ajusta à largura).

## O que fez o vídeo funcionar

1. **Primeiro quadro já é a manchete.** "simulei a Libertadores 2027" está na tela no quadro zero, com som de impacto.
   O número gigante passa atrás da cabeça: só o topo do cabelo cobre a base das letras, para continuar legível.
2. **Pessoa recortada na frente do campo.** Dá profundidade e deixa os escudos gigantes passarem atrás dela. Na
   abertura, na final e na despedida (`CHEIA`) a parede de verdade volta; a troca é um movimento só, de 0,4 s.
3. **Uma ideia por palavra.** Cada time entra quando o nome é dito, e o verbo vira ação: "passou" carimba, "morre"
   racha o escudo, "se engancharam" faz os dois se empurrarem, "difícil" treme em vermelho, "daqui a um ano" corre o
   calendário, "conta nos comentários" digita o comentário.
4. **Piada merece efeito.** "Leseira" derruba o cenário inteiro, tira a cor e faz o som de fita parando.
5. **Cena nova a cada 2 a 4 s** (17 trechos no miolo de 60 s) e a cor dos discos do fundo muda para a dos times: é ela
   que aparece desfocada dentro do vidro. Sem cor atrás, o vidro some.
6. **Pausa também é efeito.** A trilha cala antes do golpe (sorteio, "grupo da morte" com batimento cardíaco,
   "doideira", virada para a final).
7. **Menos é mais no impacto.** Tremida forte (40 px) só em 2 momentos; clarão em 6; o resto é carimbo e pop.
8. **Enquadramento.** Dividida: cabeça em y ~930 e escudo da camisa inteiro acima de y ~1880. Cheia: legenda no peito,
   entre a gola e o escudo. Painéis entre y 250 e 850, x 90 a 990.
9. **Emendas escondidas:** o zoom alterna 1,00 e 1,045 a cada corte e respira devagar.
10. **Legenda** palavra a palavra, até 17 letras por vez, a palavra dita em dourado, na emenda entre painel e cabeça.
11. **Som:** voz tratada em -15 LUFS; efeitos ~11 dB e batucada ~16 dB abaixo da voz (médias), com a trilha
    baixando quando ele fala. Mix final perto de -12,5 LUFS com pico abaixo de -0,5 dBFS.

## Verdade no que aparece

- Só entra o que foi dito ou o que o site mostra. Quando a fala não diz a fase ou a colocação, a tela também não diz.
- Tela do site é captura de verdade com o mesmo cenário (`cen.js` grava o estado; injete em `localStorage`, chave
  `tng.copas2027`, antes de abrir a página). Tela aleatória contradiz a fala.
- Se ele cita uma novidade do site, veja se está no `main` e avise se não estiver.
- Nomes e fatos contra os dados do site (potes, confrontos) e a web. Trecho mal ouvido na legenda vai para a lista de
  conferência da entrega.

## Armadilhas (custaram tempo nesta edição)

| sintoma | causa e saída |
|---|---|
| buraco na camisa | o recorte erra quando a mão passa na frente. `recortar` já conserta com os quadros vizinhos; olhe `recorte.jpg`. Se o enquadramento mudar, ajuste `--tronco` |
| boca fora de sincronia no meio | `concat -c copy` engole quadros. O render usa o filtro e confere a contagem |
| texto vazando do vidro | Archivo largo em itálico é ~20% mais largo do que parece: até 31 px para o endereço em 480 px, 50 px em 900 px. Confira o texto completo, não no meio da digitação |
| escudo escuro some no azul | o do Athletico leva contorno branco (regra no CSS); faça igual para outros |
| vidro perde o desfoque | `opacity`, `filter` ou máscara no pai do painel desligam o `backdrop-filter`. Anime a cena com `transform` |
| carimbo que ninguém lê | texto de impacto precisa de pelo menos ~0,7 s na tela; estique a cena se a fala for rápida |
| palavras com tempo ruim | Whisper não dá tempo por palavra; o Parakeet dá, mas erra nomes. Use o tempo de um e o texto do outro |
| vídeo com transparência no iPhone | não toca: cor e máscara vão lado a lado em `cam.mp4` e o WebGL junta |
| arquivo grande demais | 1080×1920 com CRF 16 deu 88 MB; o final sai em CRF 21 (~41 MB) sem perda visível |

O Claude não ouve: volume, sincronia e inteligibilidade são medidos (transcrever o mix de novo é um bom teste). Diga
isso na entrega e peça uma ouvida no celular.

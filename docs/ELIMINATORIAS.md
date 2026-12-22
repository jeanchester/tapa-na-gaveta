# Competições eliminatórias: desenho para a próxima versão

O simulador de hoje é do formato **liga** (Brasileirão). O núcleo (`shared/simulador-core.js`) foi
escrito para que outros formatos entrem sem mexer no que existe. Este documento diz como.

## 1. O que já serve para qualquer formato

| Peça | Onde | Serve para |
|---|---|---|
| `modelo(L, params)` → `prob(h, a)` com a matriz de placares | núcleo | qualquer jogo entre dois times |
| `amostrar(prob, rng)` | núcleo | sortear um placar inteiro |
| `rng(seed)` | núcleo | simulações reproduzíveis |
| `codificar` / `decodificar` (pares mandante × visitante) | núcleo | cenário por link (o par é único também num mata-mata de ida e volta) |
| Worker, revelação, imagem para compartilhar | `app/` | reaproveitados como estão |

## 2. Formatos novos

Cada competição ganha um arquivo de regras (como `shared/regras-brasileirao-2026.json`) com um
campo `formato` e as fases:

```jsonc
{
  "competicao": "Copa do Brasil 2027",
  "formato": "mata-mata",
  "fases": [
    { "id": "oitavas", "jogos": "ida-e-volta", "desempate": ["gols_agregado", "penaltis"] },
    { "id": "final",   "jogos": "ida-e-volta", "desempate": ["gols_agregado", "penaltis"] }
  ]
}
```

| Formato | Classificação | Simulação |
|---|---|---|
| `liga` (pronto) | `tabela()` com os critérios do regulamento | todos contra todos |
| `grupos` | uma `tabela()` por grupo + regra de quem passa (2 primeiros, melhores terceiros) | grupos e depois `mata-mata` |
| `mata-mata` | chave (quem enfrenta quem), agregado da ida e da volta | jogo único ou ida e volta; empate vai para os **pênaltis** |

**Pênaltis:** 50% para cada lado é honesto e simples; uma alternativa é dar 55% ao time mais forte
pelo modelo. A escolha fica anotada no arquivo de regras (`"penaltis": 0.5`).

Funções novas no núcleo (puras, testáveis no Node, como as de hoje):

- `chave(L, regras, placares)` → as fases com quem já passou, quem pode passar e os confrontos;
- `simularMataMata(L, regras, placares, M, rng)` → campeão e caminho de cada time;
- `monteCarlo` ganha um modo "mata-mata" que conta chegadas por fase (oitavas, quartas, semi,
  final, título), em vez de posições.

Na tela, o que muda é só a parte do meio: no lugar da tabela, uma chave que se preenche (e se
revela) fase a fase. Jogos, probabilidades, cenários, link e imagem continuam iguais.

## 3. Dados

A ESPN tem o mesmo formato de `scoreboard` para outras competições. Endpoints a conferir antes de
começar: `bra.copa_do_brazil` (Copa do Brasil) e `conmebol.libertadores` (Libertadores), com
`?dates=AAAAMM`. As fases e os pares de ida e volta precisam vir da própria resposta (o campo
`season.slug` ou as notas do jogo); se não vierem, a chave é montada à mão no arquivo de regras.

## 4. Proposta de próxima competição

**Copa do Brasil 2027**, por três motivos: é só mata-mata (exercita o formato novo sem a parte de
grupos), mexe com as torcidas de todos os estados e as fases finais coincidem com o meio do
Brasileirão, quando o simulador da liga está menos movimentado. A Libertadores 2027 vem depois,
reaproveitando `grupos` + `mata-mata`.

## 5. Primeiro mata-mata no ar: playoff da Série B 2026

`shared/regras-serie-b-2026.json` ganhou o bloco `playoff` (confrontos 3º × 6º e 4º × 5º, datas da
ida e da volta, `resultados` para placares reais à mão). Quando a fase de pontos corridos termina, a
página `#/simulador/serieb` vira o playoff:

- `playoff()` no núcleo cruza a matriz de placares da ida com a da volta (conta exata, sem sorteio).
  O pior colocado manda a ida; agregado empatado sobe o melhor colocado (sem pênalti).
- Cada confronto mostra a chance de subir e a de vencer os dois jogos, a barra separa a vitória no
  agregado, o **empate no agregado (hachurado, é de quem joga pelo empate)** e a vitória do outro.
- Com a ida preenchida, a frase diz o que cada lado precisa na volta. Palpites usam chaves `po-…` e o
  link de cenário vai em `?po=1-0.2-2._._`.
- Resultados reais: a página busca o scoreboard da ESPN dos meses do playoff e casa os jogos pelo
  par mandante × visitante a partir de 5 dias antes da ida (`ferramentas/baixar_espn.py` continua
  guardando só os pontos corridos).

## 6. Libertadores e Sul-Americana 2027

Rotas `#/libertadores` e `#/sulamericana` (`app/abas/copa.js`), núcleo em `shared/copas-core.js`, dados em
`dados/copas-2027.json`. As duas copas são um torneio só no aparelho (`tng.copas2027`), porque uma alimenta a
outra: quem cai na Fase 3 da Libertadores vai para o pote 4 da Sul-Americana, e os 3ºs dos grupos da
Libertadores jogam o playoff contra os 2ºs da Sul-Americana.

- **Prévia.** Libertadores em três fases de ida e volta, já com chaves e datas; Sul-Americana com 16 confrontos
  entre times do mesmo país. Agregado empatado vai para os pênaltis, sem gol fora. A chance de cada time chegar
  aos grupos é conta exata, somando os caminhos.
- **Sorteio.** Um time de cada pote por grupo, sem dois do mesmo país, com o campeão no Grupo A. Na
  Libertadores, quem vem da prévia está livre da regra do país. O que falta da prévia é preenchido pelas
  chances. O algoritmo volta atrás quando um grupo fica sem saída, então sempre termina.
- **Grupos.** O sorteio já monta os 96 jogos nas seis datas. Desempate: confronto direto, saldo, gols; no lugar
  dos cartões, a ordem dos potes.
- **Mata-mata.** Oitavas sorteadas (1º contra 2º na Libertadores; 1º contra vencedor do playoff na
  Sul-Americana), chave fixa dali em diante e final em jogo único.
- **Mexeu num placar que muda o confronto?** Só caem os palpites dos jogos cujos times mudaram.
- **Placares de verdade.** Vão à mão em `resultados`, por perna, sempre mandante primeiro:
  `{"E1i":[1,0],"E1v":[2,2]}` (`i` ida, `v` volta), e `penaltis` com quem passou. O placar oficial trava o
  campo para o torcedor. Ligar a ESPN (`conmebol.libertadores`) é o próximo passo, antes de 02/02/2027.
- **Depois do sorteio oficial dos grupos (17/03/2027)**, falta decidir como fixar os grupos de verdade; hoje o
  sorteio é sempre do torcedor.
- **Força dos clubes.** FootballDatabase (CC BY-SA 4.0, com crédito na página). Altitude não entra: Real
  Potosí, Bolívar e outros times de altitude ficam subestimados em casa.
- **Escudos.** `ferramentas/escudos_copas.py`, rodado pelo workflow `escudos-hd.yml`. O Estudiantes de Mérida
  não tem escudo na ESPN e aparece com a sigla.
- **O que vem do regulamento de 2026** e precisa ser conferido quando sair o de 2027: regras do sorteio dos
  grupos, critérios de desempate e mando das quartas em diante.

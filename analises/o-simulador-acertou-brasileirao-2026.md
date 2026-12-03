---
titulo: O simulador acertou? O que o modelo previu no Brasileirão 2026 e o que ele não viu
descricao: O título do Flamengo estava desenhado desde outubro, a queda do Inter também. O Botafogo tinha 1% de chance de cair em meados de novembro, e caiu. Prestação de contas.
data: 2026-12-03
autor: Jean
rodada: 38
rascunho: sim
---

Passamos a reta final do Brasileirão dizendo que tal time cai em tantos por cento das simulações e que tal outro precisa de tantos pontos. Com o campeonato encerrado, é justo olhar para trás e ver o que deu certo, o que deu errado e o que um modelo como o nosso simplesmente não consegue ver.

Uma coisa antes: o simulador não prevê o futuro, ele mede chances. Se ele diz que um time cai em 30% dos cenários, o certo é que esse time escape na maior parte das vezes, e caia de vez em quando. Um modelo que só acerta o que dá 90% é inútil, e um que nunca erra o que dá 1% está escondendo alguma coisa.

## Jogo a jogo

O simulador refaz a previsão de cada jogo desde abril usando só o que se sabia até a véspera dele, como se estivesse prevendo na hora. Foram 280 jogos. O resultado mais provável pelo modelo (vitória do mandante, empate ou vitória do visitante) aconteceu em 143 deles, 51%.

Parece pouco, e para efeito de comparação também é pouco: quem chutasse sempre o mandante acertaria 49%. O futebol brasileiro é assim, com muito empate (26% dos jogos neste ano) e muita zebra. O que importa mais é outra coisa: quando o modelo dizia que um time tinha 60% ou mais de chance de vencer, ele venceu em 24 de 39 jogos, 62%. Ou seja, quando o simulador estava confiante, estava certo na proporção que dizia. É isso que se espera de um modelo de probabilidades.

A reta final foi mais difícil: desde 14 de novembro, o resultado mais provável saiu em 18 de 41 jogos, 44%. Time brigando contra a queda vence jogo que não venceria em outubro, e time sem objetivo perde jogo que ganharia.

## O título

Esse foi fácil. Em 1º de outubro, o Flamengo era campeão em 82% das simulações e o Palmeiras em 18%. Em 1º de novembro, 83% a 17%. Em 14 de novembro, 88% a 12%. O Palmeiras ainda ganhou o primeiro turno com folga, mas o simulador olha a força de ataque e defesa, a campanha e a forma recente juntas, e desde outubro via o Flamengo como o time mais forte. O título ficou matemático em 24 de novembro.

## O rebaixamento

Aqui está a parte interessante. Olhando a chance de queda em quatro momentos:

- **1º de outubro**: Chapecoense e Remo praticamente rebaixados. Depois deles, Internacional (64%), Grêmio (61%), Corinthians (28%), Mirassol (18%), Vitória (16%), Vasco (10%) e Botafogo (3%).
- **1º de novembro**: Internacional (51%), Corinthians (43%), Mirassol (38%), Grêmio (33%), Vitória (17%) e Botafogo (9%).
- **14 de novembro**, antes da 35ª rodada: Grêmio (51%), Corinthians (46%), Vitória (46%), Internacional (35%), Mirassol (16%), Coritiba (5%) e Botafogo (1%).
- **Antes da última rodada**: Internacional (91%), Grêmio (58%), Botafogo (41%) e Mirassol (11%).

O Inter apareceu como candidato à queda durante quase toda a reta final e caiu. Grêmio, Corinthians, Vitória e Mirassol passaram semanas entre 15% e 60% e escaparam, o que também é o esperado: quando seis times disputam duas vagas, a maioria deles se salva.

O ponto fora da curva é o Botafogo.

## O que o modelo não viu

Em 14 de novembro, na [análise do rebaixamento](../reta-final-rebaixamento/), a gente falou de seis times ameaçados e o Botafogo não estava entre eles. O simulador dava 1% de chance de queda. Três semanas depois, ele caiu.

Não foi um erro de conta. Com o que o modelo sabia naquele dia, 1% era razoável: o Botafogo tinha 42 pontos, oito acima da zona, vinha de um primeiro turno de 26 pontos e criava chances de time de meio de tabela, como mostra o [Brasileirão pelo xG](../brasileirao-2026-pelo-xg/). O que aconteceu depois é o tipo de coisa que não está nos números de quem só olha resultados: o time desabou. Foram 8 pontos nos últimos dez jogos e só 1 nos quatro que faltavam a partir daquele dia, enquanto os concorrentes reagiam ao mesmo tempo.

Um modelo baseado em gols, mando de campo e forma recente aprende com atraso quando um time entra em crise, porque a crise só aparece nos números depois que vira resultado. Na véspera da última rodada, ele já tinha percebido: o Botafogo caía em 41% dos cenários. Mas aí já era tarde para quem estava olhando de fora.

Vale também o outro lado. Se o simulador desse 1% de chance de queda para dez times diferentes ao longo de um ano, o esperado seria que um deles caísse. Chance pequena não é chance zero, e o futebol tem o hábito de lembrar isso.

## O que fica para o ano que vem

Três coisas que a gente aprendeu e quer testar para 2027:

- **Forma recente pesa mais no fim.** A reta final é diferente do resto do campeonato. Dá para dar mais peso aos últimos jogos quando faltam poucas rodadas.
- **O xG ajuda a separar sorte de futebol.** Agora que temos o xG dos jogos, dá para usar as chances criadas no modelo, e não só os gols. Um time que cria e não converte, como o Botafogo, tende a voltar a fazer gol, ou a afundar se a crise for maior do que o azar. Saber em qual dos dois casos ele está é o difícil.
- **Mostrar a incerteza.** "1%" diz pouco para quem não está acostumado com probabilidade. Vamos trabalhar em jeitos melhores de mostrar o que é pouco provável sem ser impossível.

O simulador continua no ar, com a temporada inteira para refazer. Se você acha que o seu time merecia outro final, dá para testar.

{{simular BOT}}

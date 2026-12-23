# Como atualizar os eventos do radar

Só mudam em uma atualização: `events.json`, `status.json`, `fontes.json` e, se necessário, `img/`. Nunca altere `index.html`, `servico/` ou `ferramentas/`.

## O que entra
- Eventos presenciais em Florianópolis de **teatro, shows e exposições**. Vizinhas (São José, Palhoça) só para atração de destaque.
- Ficam de fora: festas de clube, baladas em Jurerê, música eletrônica de festa, programação de shopping, stand-up de bar, cursos, palestras, feiras e eventos infantis genéricos.
- Exceção: evento que o dono enviou por link entra e fica, mesmo fora do critério (ex.: Trip to Deep, Réveillon Bosque, Museu das Ilusões). A exceção vale só para o evento enviado, não para o gênero.
- Teatro é a categoria mais vazia: procure sempre (CIC/Teatro Ademir Rosa, TAC, Teatro Pedro Ivo, Teatro da UFSC, Sesc Prainha, Casa Vermelha, grupos locais).
- Em toda rodada, comece pelas fontes de `fontes.json` cuja nota começa com "Teatro.". No CIC e no TAC, leia o mês atual e os seis seguintes com `?iccaldate=AAAA-M-1`.
- Humor em teatro (CIC, Pedro Ivo, TAC) entra como `Teatro`. Humor em bar, clube de comédia ou centro de convenções fica de fora.

## Onde procurar
1. **Fontes de partida:** cultura.sc.gov.br/programacao (todas as páginas), fundacaoculturalbadesc.com/agenda, guiafloripa.com.br/agenda (teatro e espetáculos, shows, exposições), secarte.ufsc.br.
2. **Casas e venda:** Pensa no Evento (Franz Cabaret, John Bull), Sympla, Blueticket, Meaple, Articket, Shotgun, Livepass, Ticketmaster, Célula Showcase, Bugio, Sesc SC, Arena Opus, Stage Music Park, Museu Victor Meirelles, Fundação Hassis, Biblioteca Pública de SC, Museu de Florianópolis.
3. **Imprensa e agregadores:** De Olho na Ilha, NSC Total, TocaOnde, Songkick, Bandsintown.

## Fontes novas
`fontes.json` é o cadastro de fontes e cresce com o tempo. As listas acima são o ponto de partida.
- Em toda rodada, procure pelo menos uma fonte que ainda não esteja no cadastro: site ou agenda de teatro, centro cultural, museu, galeria, casa de show, grupo de teatro, universidade, prefeitura, produtora, bilheteria ou veículo local. Comece por teatro.
- Comece pelas referências do dono: cada link que ele enviou aponta para uma casa, uma produtora e uma bilheteria. Procure a agenda de cada uma e o que mais publicam na Grande Florianópolis.
- Pensa no Evento, Sympla e Blueticket só mostram preço no navegador. Para achar a venda de um evento visto em agregador, busque o nome da casa em pensanoevento.com.br/eventos/busca?q= e em blueticket.com.br/shows.
- Minha Entrada, Ticketmaster, Eventim e Shotgun recusam navegador automático. Não insista: busque a data no site da casa e horário e preço na imprensa.
- Caminhos: o local de um evento encontrado, links de agenda nas páginas visitadas, buscas por bairro ou por tipo de espaço.
- Só entra fonte que você abriu, que publica eventos presenciais da Grande Florianópolis e que teve programação nos últimos 6 meses. Use o endereço da página de agenda, não a página inicial, quando houver.
- Não entram: sites que exigem login, redes sociais, cópias de outros agregadores e páginas suspeitas.
- Campos: `nome, url, tipo, situacao, desde, visita, nota`. `tipo`: `oficial`, `venda`, `imprensa` ou `agregador`. `desde` é a data de entrada e `visita`, a última vez em que abriu e foi lida.
- Fonte que falhar em três rodadas seguidas ou parar de publicar vira `situacao: "pausada"`, com o motivo em `nota`. Nunca apague. Teste as pausadas uma vez por mês.
- Rodízio: visite as fontes ativas com `visita` mais antiga primeiro, sem deixar nenhuma mais de 7 dias sem leitura.

## Regras de verificação
- Abra a página de cada evento novo antes de incluir. Resultado de busca não basta.
- Data, horário, local e preço só entram se estiverem escritos na página. Não deduza. Sem horário: `"A confirmar"`. Sem preço: `inteira: null`.
- `ver`: `oficial` (site do espaço, do órgão ou do artista), `imprensa` (veículo, página de venda ou agregador), `confirmar` (só uma listagem, ou falta local ou horário).
- Reconfira os eventos futuros que já estão na lista, começando pelos próximos 30 dias e pelos `confirmar`: data, horário, local, preço, cancelamento e prorrogação.
- Todo evento futuro precisa ser reconferido pelo menos uma vez a cada 7 dias. Complete o que estiver faltando (horário, preço), troque link quebrado e prefira a página de venda ou oficial à imprensa.
- Se não conseguir abrir a página de um evento existente, deixe como está.

## Regras dos dados
- **Nunca apague um evento e nunca mude um `id`.** As marcações do dono dependem deles, e os eventos passados formam o histórico.
- Mesmo evento em datas distantes (ex.: Candlelight): um registro só, com a próxima data em `start` e `end` e as outras em `why`. Quando a data passar, mude para a seguinte.
- Cancelado: mantenha, comece `why` com "Cancelado: ", informe a fonte e atualize `updated`.
- Evento novo: `added` e `updated` com a data e hora de São Paulo, no formato `AAAA-MM-DDTHH:MM`.
- Evento existente: mude `updated` só se data, horário, local, preço ou situação mudou. Reescrever texto não conta.
- `id`: minúsculas, números e hífens, com a data no fim quando for show (`franz-dudu-fileti-15-01`).
- Sessões em dias diferentes: `time` começa com cada dia e hora, como `"Sáb 20h, dom 19h. 60 min. 14+"`. A página mostra os dois horários no resumo.
- Preço que varia por setor: `inteira` recebe a menor inteira, como `"a partir de R$ 150,00"`, e `pnote` lista os outros setores.
- `cat`: `Teatro`, `Show` ou `Exposição`. Exposição sem fim informado: `end: null`. Show de um dia: `end` igual a `start`.
- Campos: `id, name, cat, start, end, time, venue, area, why, url, src, ver, base, tags, added, updated, free, inteira, pnote`. `base` é a relevância de 1 a 5. `area` é o bairro, ou `Florianópolis` se não informado.
- Reaproveite nomes de local, bairros e tags que já existem.
- `why`: uma ou duas frases com fatos da página (quem, o quê, por que é diferente). Sem elogio vazio e sem copiar o texto da fonte.
- Texto em português do Brasil, sem travessão longo e sem emojis. Links sem `utm_`.
- **Fotos:** evento novo entra sem foto (a página desenha uma capa). Só reaproveite `photo`, `imgSrc`, `photoKind: "local"` e `photoPos` de outro evento do mesmo local. Não baixe fotos de artistas.

## status.json
- `conferido`: data da conferência (`AAAA-MM-DD`), mesmo quando nada mudou.
- `curadoria`: registro interno sobre a programação dos teatros (não aparece mais na página). Atualize quando deixar de ser verdade.

## Antes de enviar
Rode `python3 ferramentas/validar.py`. Se falhar, corrija os dados, não o validador. Se não der para corrigir, não envie nada e avise.

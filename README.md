# Radar cultural

Agenda de teatro, shows e exposições em Florianópolis.

- `index.html`: página
- `events.json`: lista de eventos
- `status.json`: data da última conferência
- `fontes.json`: cadastro de fontes consultadas
- `ATUALIZACAO.md` e `ferramentas/`: regras e trava das atualizações
- `img/`: imagens e favicon
- `servico/`: cópia do serviço de sincronização (Cloudflare Worker e tabelas do D1). Não é publicado a partir daqui.

## Perfis
Qualquer pessoa vê a agenda. Para usar as marcações em mais de um aparelho, cada uma cria um perfil (nome e código) com um link de convite, que só o dono gera no menu do perfil, no topo.
Quem esquece o código usa a chave reserva (criada no menu do perfil, vale uma vez), troca por um aparelho ainda conectado ou usa um link de recuperação, que o dono gera no mesmo menu (24 horas, um uso).
`servico/migracao-perfis.sql` leva o perfil único antigo para o novo formato, sem apagar nada.

As marcações e notas não ficam neste repositório.

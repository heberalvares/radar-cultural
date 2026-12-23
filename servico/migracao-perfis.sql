-- Leva o perfil único antigo (tabelas config e marcas) para o perfil do dono. Rode depois de schema.sql.
-- Só copia: as tabelas antigas ficam como estão. Pode rodar de novo; nunca troca uma marcação por outra mais antiga.
INSERT INTO perfis (id, nome, nome_id, acesso, dono, meta, criado)
  SELECT 'dono', 'Heber', 'heber', valor, 1, (SELECT valor FROM config WHERE chave = 'meta'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  FROM config WHERE chave = 'acesso'
  ON CONFLICT DO NOTHING;
INSERT INTO marcas_perfil (perfil, id, dados, em)
  SELECT 'dono', id, dados, em FROM marcas WHERE true
  ON CONFLICT (perfil, id) DO UPDATE SET dados = excluded.dados, em = excluded.em WHERE excluded.em > marcas_perfil.em;

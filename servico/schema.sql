CREATE TABLE IF NOT EXISTS tentativas (ip TEXT PRIMARY KEY, erros INTEGER NOT NULL, desde INTEGER NOT NULL);
-- acesso: resumo (SHA-256) da chave derivada do código. nome_id: nome sem acento e em minúsculas.
CREATE TABLE IF NOT EXISTS perfis (id TEXT PRIMARY KEY, nome TEXT NOT NULL, nome_id TEXT NOT NULL UNIQUE, acesso TEXT NOT NULL UNIQUE, dono INTEGER NOT NULL DEFAULT 0, meta TEXT, criado TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS marcas_perfil (perfil TEXT NOT NULL, id TEXT NOT NULL, dados TEXT NOT NULL, em TEXT NOT NULL, PRIMARY KEY (perfil, id));
-- só existe um convite por vez; o banco guarda o resumo dele, não o link
CREATE TABLE IF NOT EXISTS convites (id INTEGER PRIMARY KEY CHECK (id = 1), resumo TEXT NOT NULL, usos INTEGER NOT NULL DEFAULT 0, maximo INTEGER NOT NULL, ate INTEGER NOT NULL);
-- link de recuperação: um por perfil, vale uma vez; o banco guarda só o resumo dele
CREATE TABLE IF NOT EXISTS recuperacoes (perfil TEXT PRIMARY KEY, resumo TEXT NOT NULL, ate INTEGER NOT NULL);
-- chave reserva: uma por perfil, vale uma vez, sem prazo; o banco guarda só o resumo dela
CREATE TABLE IF NOT EXISTS reservas (perfil TEXT PRIMARY KEY, resumo TEXT NOT NULL, criado TEXT NOT NULL);

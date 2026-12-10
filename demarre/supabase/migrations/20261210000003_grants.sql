-- Droits explicites (utile si les tables ont été créées par un autre rôle que « postgres »).
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant execute on all functions in schema public to service_role;

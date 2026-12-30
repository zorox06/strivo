-- Every event is open to everyone, so these are no longer asked for or read.
alter table public.profiles alter column gender drop not null;
alter table public.categories alter column gender drop not null;

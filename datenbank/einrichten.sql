-- Zentrale Preisliste für den Zweimalschön-Preisfinder.
-- Einmal im Supabase-Projekt unter "SQL Editor" einfügen und mit "Run" ausführen.
-- VORHER unten in der letzten Zeile einen eigenen Schreibschlüssel eintragen.

create table if not exists public.preislisten (
  filiale   text primary key,
  daten     jsonb not null,
  geaendert timestamptz not null default now()
);

-- Schreibschlüssel liegen in einer Tabelle, die von außen nicht lesbar ist.
create table if not exists public.schreibschluessel (
  schluessel text primary key
);

alter table public.preislisten enable row level security;
alter table public.schreibschluessel enable row level security;

-- Lesen darf jeder, der die App öffnet. Direktes Schreiben ist nicht erlaubt.
drop policy if exists "Preislisten lesen" on public.preislisten;
create policy "Preislisten lesen" on public.preislisten for select using (true);

-- Speichern nur über diese Funktion und nur mit gültigem Schreibschlüssel.
create or replace function public.speichere_preisliste(p_filiale text, p_daten jsonb, p_schluessel text)
returns timestamptz
language plpgsql security definer set search_path = public as $$
declare
  t timestamptz := clock_timestamp();
begin
  if not exists (select 1 from schreibschluessel where schluessel = p_schluessel) then
    raise exception 'Schreibschlüssel falsch' using errcode = '28000';
  end if;
  insert into preislisten (filiale, daten, geaendert) values (p_filiale, p_daten, t)
  on conflict (filiale) do update set daten = excluded.daten, geaendert = t;
  return t;
end $$;

create or replace function public.pruefe_schluessel(p_schluessel text)
returns boolean
language sql security definer set search_path = public as $$
  select exists (select 1 from schreibschluessel where schluessel = p_schluessel);
$$;

revoke all on function public.speichere_preisliste(text, jsonb, text) from public;
revoke all on function public.pruefe_schluessel(text) from public;
grant execute on function public.speichere_preisliste(text, jsonb, text) to anon, authenticated;
grant execute on function public.pruefe_schluessel(text) to anon, authenticated;

-- Hier den eigenen Schreibschlüssel eintragen (mindestens 12 Zeichen, z. B. drei zufällige Wörter):
insert into public.schreibschluessel (schluessel) values ('HIER-EIGENEN-SCHLUESSEL-EINTRAGEN')
on conflict do nothing;

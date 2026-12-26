-- Every creator gets a number, in signup order. The first 1,000 are Founding Creators.
-- Joining the waitlist as a creator reserves the next number for that email, as the teaser promises.
alter table waitlist add column creator_number int unique check (creator_number > 0);
alter table creators
  add column number int check (number > 0),
  add column invited_by uuid references creators(id) on delete set null;

create function private.next_creator_number() returns int language plpgsql volatile security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('collabberry.creator_number'));
  return 1 + greatest(coalesce((select max(c.number) from public.creators c), 0), coalesce((select max(w.creator_number) from public.waitlist w), 0));
end $$;

create function private.number_waitlist() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Someone who already has a creator page keeps that number.
  new.creator_number := case when new.role = 'creator' and not exists (
    select 1 from public.creators c join auth.users u on u.id = c.user_id where lower(u.email) = new.email
  ) then private.next_creator_number() end;
  return new;
end $$;
create trigger waitlist_number before insert on waitlist for each row execute function private.number_waitlist();

create function private.number_creator() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.number := coalesce(
    (select w.creator_number from auth.users u join public.waitlist w on w.email = lower(u.email)
      where u.id = new.user_id and not exists (select 1 from public.creators c where c.number = w.creator_number)),
    private.next_creator_number());
  return new;
end $$;
create trigger creators_number before insert on creators for each row execute function private.number_creator();

-- Rows from before this migration, oldest first.
with joined as (
  select 'w' as kind, id, created_at from waitlist where role = 'creator'
    and not exists (select 1 from creators c join auth.users u on u.id = c.user_id where lower(u.email) = waitlist.email)
  union all select 'c', id, created_at from creators
), numbered as (select kind, id, row_number() over (order by created_at, id) as n from joined),
w as (update waitlist set creator_number = numbered.n from numbered where kind = 'w' and numbered.id = waitlist.id)
update creators set number = numbered.n from numbered where kind = 'c' and numbered.id = creators.id;

-- The trigger always replaces the default. It is only there so that inserts may leave the number out.
alter table creators alter column number set default 1, alter column number set not null;
create unique index creators_number_key on creators (number);
create index creators_invited_by_idx on creators (invited_by);

revoke execute on function private.next_creator_number(), private.number_waitlist(), private.number_creator() from public, anon, authenticated;

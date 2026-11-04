-- 011: fill audit fields automatically for every audit entry (FR14, NFR11)
alter table public.audit_logs alter column actor_user_id drop not null;

create or replace function public.audit_logs_fill_defaults() returns trigger
language plpgsql as $$
begin
  if new.module is null then
    new.module := case
      when new.action like 'sign_in%' or new.action in ('account_locked', 'sign_up') then 'auth'
      when new.action like 'user_%' or new.action like 'role_%' then 'admin'
      when new.action like 'report%' or new.action like 'content_%' then 'moderation'
      when new.action like 'profile%' then 'profile'
      when new.action like 'ai_%' then 'ai'
      else coalesce(new.entity_type, 'system')
    end;
  end if;
  if new.description is null then
    new.description := replace(new.action, '_', ' ');
  end if;
  if new.ip_address is null then
    begin
      new.ip_address := (new.payload::jsonb) ->> 'ipAddress';
    exception when others then
      new.ip_address := null;
    end;
  end if;
  return new;
end $$;

drop trigger if exists audit_logs_fill_defaults on public.audit_logs;
create trigger audit_logs_fill_defaults before insert on public.audit_logs
for each row execute function public.audit_logs_fill_defaults();
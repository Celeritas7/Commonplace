create table if not exists akatsuki_apps (
  user_id        uuid not null default auth.uid(),
  id             text not null,                       -- 'wf' 'rm' 'cal' 'sukkiri' 'cost' 'travel' 'weather'
  name           text not null,
  role           text not null default 'app' check (role in ('app','api')),
  pattern        text not null check (pattern in ('stream','document','reply')),
  address_shape  text,                                -- '{board_id, item_key, sub_id}'
  clock_field    text,
  clock_trust    text not null default 'unknown' check (clock_trust in ('trigger','client','none','unknown')),
  emits          text[] not null default '{}',
  accepts        text[] not null default '{}',
  deletes        text check (deletes in ('hard','soft','never')),
  private_fields text[] not null default '{}',
  session        text not null default 'unknown' check (session in ('jwt','guest','service','unknown')),
  reach          text,
  payload_map    jsonb not null default '{}',         -- {"t":"title","done":"done"}
  owned_paths    text[] not null default '{}',
  flags          text[] not null default '{}',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  primary key (user_id, id)
);

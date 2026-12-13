create table if not exists akatsuki_routes (
  user_id  uuid not null default auth.uid(),
  from_app text not null,
  to_app   text not null,
  kind     text not null,
  access   text not null default 'stream' check (access in ('stream','view','direct')),
  state    text not null default 'proposed' check (state in ('proposed','half','live','defect','retired')),
  note     text,
  primary key (user_id, from_app, to_app, kind)
);

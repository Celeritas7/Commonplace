-- Disposable synthetic fixture only. Exact R068/R069/R070 base DDL excerpts,
-- plus minimum occurrence/rule reference shapes. No runtime routines or schedules.
-- Akatsuki fc1e57bbf6d29b8f09909710b27ecbe15ddf677b.
-- sql/akatsuki_tasks_R068.sql blob f08481b747ff3aece316f6cc50325a9a3a433d6d
create table public.akatsuki_tasks (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 source_app text not null check(length(btrim(source_app)) between 1 and 120),
 source_task_id text not null check(length(source_task_id) between 1 and 500),
 task_type text not null default 'other' check(length(btrim(task_type)) between 1 and 80),
 title text not null check(length(btrim(title)) between 1 and 120),
 source_url text check(source_url is null or (length(source_url)<=2048 and source_url ~ '^https?://')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(user_id,source_app,source_task_id), unique(user_id,id)
);
create table public.akatsuki_broadcasts(
 id uuid primary key default gen_random_uuid(),user_id uuid not null,task_id uuid not null,
 title text not null,state text not null default 'scheduled',
 foreign key(user_id,task_id) references public.akatsuki_tasks(user_id,id)
);
create table public.akatsuki_broadcast_rules(
 id uuid primary key default gen_random_uuid(),user_id uuid not null,task_id uuid not null,
 title text not null,state text not null default 'active',
 foreign key(user_id,task_id) references public.akatsuki_tasks(user_id,id)
);
-- sql/akatsuki_task_history_R069.sql blob 48a01b3be6bbd6570a1b56e89098969db2a6c762
create table public.akatsuki_task_events(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 task_id uuid not null,
 occurrence_id uuid,
 event_type text not null check(event_type in ('scheduled','shown','snoozed','rescheduled','done','skipped','cancelled','paused','resumed','edited','rule_created','rule_edited','rule_cancelled','rule_fired')),
 happened_at timestamptz not null default now(),
 app text,
 details jsonb not null default '{}'::jsonb,
 dedupe_key text,
 foreign key(user_id,task_id) references public.akatsuki_tasks(user_id,id),
 unique(user_id,dedupe_key)
);
-- sql/akatsuki_conditions_R070.sql blob c32d3f52b10694d6aa20e395b0180435580530b0
create table public.akatsuki_task_conditions(
 user_id uuid not null, task_id uuid primary key,
 mode text not null check(mode in ('time','presence','arrival')),
 place_id text, area_id text,
 window_start time not null, window_end time not null check(window_end<>window_start),
 weekdays integer[] not null default array[1,2,3,4,5,6,7] check(cardinality(weekdays)>0 and weekdays <@ array[1,2,3,4,5,6,7]),
 timezone text not null default 'Asia/Tokyo', updated_at timestamptz not null default now(),
 foreign key(user_id,task_id) references public.akatsuki_tasks(user_id,id),
 check((mode='time' and place_id is null and area_id is null) or (mode<>'time' and ((place_id is null)<>(area_id is null))))
);

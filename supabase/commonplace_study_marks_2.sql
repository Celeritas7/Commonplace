-- Phase 2 of account sync: also accept ★ saved pages ('page') and lesson ⚑ flags ('flag').
-- Run after commonplace_study_marks.sql. Changes one check; no rows are touched.

alter table public.commonplace_study_marks
  drop constraint commonplace_study_marks_kind_check,
  add constraint commonplace_study_marks_kind_check check (kind in ('mark', 'resume', 'page', 'flag'));

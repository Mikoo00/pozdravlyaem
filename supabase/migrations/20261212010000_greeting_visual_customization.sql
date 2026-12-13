-- User-selectable visual design for greeting pages.
alter table public.pages
  add column if not exists background_path text,
  add column if not exists background_color text not null default '#f7f3e9',
  add column if not exists text_color text not null default '#26352b',
  add column if not exists font_family text not null default 'serif',
  add column if not exists celebration_effect text not null default 'none';
alter table public.pages
  add constraint pages_background_color_format check (background_color ~ '^#[0-9A-Fa-f]{6}$'),
  add constraint pages_text_color_format check (text_color ~ '^#[0-9A-Fa-f]{6}$'),
  add constraint pages_font_family_allowed check (font_family in ('serif','sans','rounded','elegant')),
  add constraint pages_celebration_effect_allowed check (celebration_effect in ('none','confetti','fireworks','hearts','petals','snow','sparkles'));

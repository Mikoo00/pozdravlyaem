export type PageStatus = 'draft' | 'published' | 'unpublished';
export type WishStatus = 'pending' | 'approved' | 'rejected';
export type EventPage = {
  id: string; owner_id: string; slug: string | null; recipient_user_id?: string | null; occasion: string;
  recipient_name: string; title: string; message: string; cover_path: string | null; background_path?: string | null; background_color?: string; text_color?: string; font_family?: 'serif' | 'sans' | 'rounded' | 'elegant'; celebration_effect?: 'none' | 'confetti' | 'fireworks' | 'hearts' | 'petals' | 'snow' | 'sparkles';
  media_path: string | null; media_type: 'image/gif' | 'video/mp4' | 'video/webm' | null;
  view_count: number; like_count: number;
  status: PageStatus; created_at: string; updated_at: string;
};
export type Wish = {
  id: string; page_id: string; author_name: string; content: string;
  status: WishStatus; created_at: string;
};

export type Profile = { user_id: string; display_name: string; bio: string; avatar_path: string | null; updated_at: string };

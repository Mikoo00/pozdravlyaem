export type PageStatus = 'draft' | 'published' | 'unpublished';
export type WishStatus = 'pending' | 'approved' | 'rejected';
export type EventPage = {
  id: string; owner_id: string; slug: string | null; occasion: string;
  recipient_name: string; title: string; message: string; cover_path: string | null;
  status: PageStatus; created_at: string; updated_at: string;
};
export type Wish = {
  id: string; page_id: string; author_name: string; content: string;
  status: WishStatus; created_at: string;
};

export type Gender = 'male' | 'female' | 'other';
export type GenderPref = 'any' | 'male' | 'female';

export type Profile = {
  id: string;
  full_name: string | null;
  age: number | null;
  gender: Gender | null;
  occupation: 'student' | 'professional' | null;
  org_name: string | null;
  bio: string | null;
  city: string | null;
  areas: string[];
  mode: 'has_room' | 'needs_room' | null;
  budget_min: number | null;
  budget_max: number | null;
  move_in: string | null;
  gender_pref: GenderPref;
  quiz: Record<string, number>;
  priorities: string[];
  avatar_url: string | null;
  org_verified: boolean;
  onboarded: boolean;
  created_at: string;
};

export type Listing = {
  id: string;
  owner_id: string;
  title: string;
  description: string | null;
  city: string;
  area: string;
  rent: number;
  deposit: number | null;
  room_type: 'private' | 'shared';
  furnishing: 'unfurnished' | 'semi' | 'full';
  bhk: number | null;
  available_from: string | null;
  gender_pref: GenderPref;
  amenities: string[];
  photos: string[];
  is_active: boolean;
  created_at: string;
};

export type Interest = {
  id: string;
  from_user: string;
  to_user: string;
  listing_id: string | null;
  message: string | null;
  status: 'pending' | 'accepted' | 'declined';
  created_at: string;
};

export type Conversation = {
  id: string;
  user_a: string;
  user_b: string;
  created_at: string;
  last_message_at: string;
};

export type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
};

export type ReportReason = 'fake' | 'broker' | 'scam' | 'harassment' | 'inappropriate' | 'other';

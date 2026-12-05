# Flatmates

A mobile app for students and working professionals to find compatible, verified flatmates.
Users get a lifestyle-based match score, and chat only opens after both people agree.

**Stack:** Expo (React Native, Expo Router, TypeScript) + Supabase (Postgres, Auth, Storage, Realtime).

## Features (MVP)

- **Email code sign-in.** A college or company email domain earns a *Verified org email* badge, set by the server so users can't fake it.
- **Onboarding profile:** who you are, what you're looking for (have a room / need a room), city, areas, budget, move-in date, gender preference, and photo.
- **Lifestyle quiz** (10 questions). Star up to 3 that matter most; they count double.
- **Discover:** people ranked by compatibility score, after hard filters (mutual gender preference, overlapping budget, blocks). Filter by city, has/needs room, verified only.
- **Rooms:** post a room with up to 6 photos, amenities, rent and deposit; browse with city, max-rent and gender filters; hide or delete your listings.
- **Profiles:** a match explanation (what you agree on, where you clash) and the person's rooms.
- **Requests:** send a request to connect with an optional note; the other person accepts or declines. Limited to 30 per day per user.
- **Chat:** real-time 1:1 chat, created automatically on accept. Shows a scam warning when the other person mentions token amounts, advance payments, UPI and similar.
- **Safety:** report users or listings, and block users (blocked users vanish from discovery, listings and chat).

## Project layout

```
mobile/                    Expo app
  src/app/                 Screens (Expo Router: every file is a route)
    (tabs)/                Discover, Rooms, Requests, Chats, Me
    listing/ person/ chat/ Detail screens
    sign-in, onboarding, edit-profile, report
  src/components/          UI kit, ProfileForm, cards, ConnectButton
  src/lib/                 Supabase client, auth context, quiz, types, formatting
supabase/migrations/       Database schema, row-level security, matching functions, storage
```

## Setup

### 1. Supabase (free tier is enough)

1. Create a project at [supabase.com](https://supabase.com).
2. Apply the schema. Either paste `supabase/migrations/20261205000000_init.sql` into **SQL Editor → New query → Run**, or use the CLI:
   ```bash
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push
   ```
3. **Authentication → Email templates → Magic link:** add `{{ .Token }}` to the template so the email contains the 6-digit code the app asks for. For example: `<p>Your Flatmates code is <b>{{ .Token }}</b></p>`.
4. **Authentication → Providers → Email:** keep it enabled. Supabase's built-in email sender is rate-limited, so before launch, set up custom SMTP (for example Resend's free tier) under **Authentication → SMTP Settings**.

### 2. App

```bash
cd mobile
cp .env.example .env     # fill in the URL and anon/publishable key from Project Settings → API
npm install
npx expo start
```

Scan the QR code with **Expo Go** on your phone, or press `a` for an Android emulator or `i` for the iOS simulator.

### Checks

```bash
cd mobile
npm run typecheck
npx expo-doctor
```

## How matching works

Each quiz answer is stored as 0, 1 or 2. For every question both people answered, similarity is `1 - |a - b| / 2`.
The score is the weighted average × 100, where a question counts double if either person starred it.
See `public.compatibility` and `public.discover_people` in the migration.

## Moderation

Reports land in the `reports` table. Review them in the Supabase dashboard (Table Editor → reports), set `status`, and
deactivate listings or delete users as needed.

## Roadmap

- Google / Apple sign-in, phone OTP
- ID verification (DigiLocker) and reviews from past flatmates
- Push notifications for new requests and messages (Expo push + a database webhook)
- Map view and commute-based search (PostGIS)
- "Squads": groups of seekers renting a flat together
- After move-in: bill splitting, chore rotation, flatmate agreement
- Premium boosts and owner subscriptions

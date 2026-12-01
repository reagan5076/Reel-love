# Reel Love

Reel Love helps couples decide what to watch together. Afterward, you rank what you watched, the way Beli ranks restaurants.
- **Daily Reel Deal**: you each do five quick head-to-heads from your shared watchlist, and the app crowns tonight's pick. It tracks a streak.
- **His, hers and ours lists**, each with Want to watch and Ranked tabs.
- **Beli-style ranking**: Loved it / It was fine / Didn't like it, then "which did you like more?" picks to get a score out of 10.
- **Where you watched**: the title's real streaming services, Theater and other options, plus a free-text location.
- **Snack or date-night photo** on every ranking.
- **Social feed**: likes, comments, following friends, and a taste-match %.
- **Top 10 tab** for Netflix, Prime Video, Max, Disney+, Hulu, Apple TV, Paramount+ and Peacock, with real posters.

It runs as a home-screen app on iPhone or Android. You install it from Safari, with no App Store and no computer needed.

## Setup (all on your phone)

1. **Supabase (free):** sign up at supabase.com and create a project.
   - Open **SQL Editor**, paste all of `supabase/schema.sql`, and tap **Run**.
   - Go to **Authentication → Sign In / Providers → Email** and turn **off** "Confirm email."
   - Go to **Project Settings → API Keys** and copy the **Project URL** and the **anon / publishable** key.
2. **TMDB (free):** sign up at themoviedb.org, then go to **Settings → API**. Copy the long **API Read Access Token**.
3. **GitHub (free):** in this repo, open **Settings → Secrets and variables → Actions** and add three repository secrets:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `TMDB_TOKEN`
4. Go to **Settings → Pages** and set **Source** to **GitHub Actions**.
5. Go to **Actions → Build and publish the app → Run workflow**. It takes about 3 minutes.
6. Open `https://YOUR-GITHUB-NAME.github.io/reel-love/` in Safari. Tap **Share → Add to Home Screen**, then open it from your home screen.

Every change pushed to `main` rebuilds the app automatically.

## Good to know
- **Where the data comes from:** "Top 10" ranks titles by TMDB's live popularity among titles streaming on each service in the US. The services don't publish official viewing numbers. Streaming availability comes from JustWatch via TMDB.
- **Your keys:** they end up inside the web app, which is normal for these two kinds of key. The Supabase anon key is designed to be public, and your data is protected by the row-level security in `schema.sql`. Never use the Supabase **service_role** key here.
- **If you sell it:** TMDB is free for personal and non-commercial use. A commercial app needs TMDB's commercial terms.
- **Native app later:** the same code builds an App Store app with Expo (`eas build`). That needs an Apple Developer account ($99/year).

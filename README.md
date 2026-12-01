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

1. In this repo, go to **Settings → Pages** and set **Source** to **GitHub Actions**.
2. Go to **Actions → Build and publish the app → Run workflow**. It takes about 3 minutes.
3. Open `https://reagan5076.github.io/Reel-love/` in Safari. Tap **Share → Add to Home Screen**, then open Reel Love from your Home Screen.
4. The first time it opens, the app walks you through setup:
   - **Supabase (free):** tap **Copy database setup**, paste it into Supabase's SQL Editor, and tap Run. Then paste your Project URL and anon key into the app.
   - **TMDB (free):** paste your API Read Access Token into the app.
5. Make an account, start your couple, then go to the **Us** tab. **Copy setup code** gives you a code to send your partner, so they skip the keys.

Every change pushed to `main` rebuilds the app automatically.

*(Optional: instead of typing keys in the app, add `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `TMDB_TOKEN` as Actions secrets. They're then built into the app.)*

## Good to know
- **Where the data comes from:** "Top 10" ranks titles by TMDB's live popularity among titles streaming on each service in the US. The services don't publish official viewing numbers. Streaming availability comes from JustWatch via TMDB.
- **Your keys:** they end up inside the web app, which is normal for these two kinds of key. The Supabase anon key is designed to be public, and your data is protected by the row-level security in `schema.sql`. Never use the Supabase **service_role** key here.
- **If you sell it:** TMDB is free for personal and non-commercial use. A commercial app needs TMDB's commercial terms.
- **Native app later:** the same code builds an App Store app with Expo (`eas build`). That needs an Apple Developer account ($99/year).

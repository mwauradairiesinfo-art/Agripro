# Dairy Academy setup

1. In the Supabase SQL Editor, run `academy-schema.sql` to create the module table and its row-level security policies.
2. Create or choose the admin's Supabase Auth user.
3. Replace `REPLACE_WITH_ADMIN_EMAIL` in `academy-admin-setup.sql` with that user's email, then run it in the SQL Editor. This adds an `academy_admin` claim to the user's app metadata. Sign out and back in so the new claim is included in the session.
4. Open `/academy/admin`, sign in, and use **Load starter curriculum** to insert the twelve draft modules. Review and publish modules when they are ready for learners.
5. To add lesson videos, edit a module in Admin Studio and paste a secure HTTPS YouTube, Vimeo, or direct MP4/WebM/Ogg link into that lesson's video field. Unsupported links are rejected. Lessons without an uploaded video automatically start a spoken explainer generated from their lesson notes using the learner's browser. The notes are split into slides that advance with the narration, and the complete notes remain available in the course Materials tab.

The app uses only the Supabase URL and anon key in the browser. The SQL policies enforce public read access for published modules and authenticated admin-only writes; do not put a service-role key in the app.

Course completion and the learner's last-opened lesson are saved in that browser's local storage; progress is not synced between devices or accounts.

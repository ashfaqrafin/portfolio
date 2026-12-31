# Contact: a letter on its way

Part IV of the home page. Until a message is sent, the section is only the form and its live airmail label. "Seal and send" posts the message at once, and what was typed leaves the page as a letter, followed in **one unbroken shot**:

| Stop | Who | What you see |
| --- | --- | --- |
| 1 · Packet weaving | the tailor | the box the words were typed in lifts off the form, folds itself into an envelope and glides over to him; he sews it shut, a pull at a time |
| 2 · Path clearing | the coder | his needle leads on, sewing the way along the road; errors have fallen across it (`CORS_ERROR`, `KERNEL_PANIC`, `404_BLOCKAGE`, `TRANSMISSION_ERROR`), and each command the coder types tears one in half |
| 3 · Delivery sprint | the dakpion | he comes by at a run, the letter jumps into his bag, and he runs through the country for as long as the server takes to answer |
| 4 · Dakpion drop | the post box | it comes into sight, the letter goes in at the slot, and the thread ties a bow round it; "Transmission received", with how I'll reply |

The post box only appears once the server has accepted the message; a thank-you and "Write another" then appear under the last shot. If it's refused, he pulls up, the letter is stamped "Returned to sender", flies back and unfolds exactly where it was written, and the form is there again with the reason and everything that was typed.

## How it's made

| File (`app/components/contact/`) | What it does |
| --- | --- |
| `Contact.tsx` | the form, what's sent, and the stage opening where the form was |
| `Pipeline.tsx`, `pipeline.css` | the film's frame: the four stops under it, the words over its last shot, and the still version |
| `post.ts` | the film: the timeline (all its times are at the top), the camera, the letter, the thread |
| `cast.ts` | the drawings as puppets: laid on a fine mesh and bent at the joints, and the postman's run |
| `country.ts` | everything else that's drawn: palms, poles, washing, road, errors, the terminal, the envelope |
| `post-sound.ts` | everything that's heard |

- **Why it's smooth:** nothing is a clip that starts and stops. Every frame is worked out from one clock, and the camera and the lantern are on springs. The film is loaded and drawn once, unseen, when the form is first touched, so there's nothing left to prepare when it's sent. Nothing under the stage moves on a desktop, because the stage keeps the form's height.
- **To change the pace,** edit the times (in seconds) at the top of `post.ts`.
- **On phones** the camera stands further back and keeps closer to whoever is working. Only the current stop's name is shown.
- **Sound:** there are no recordings; `post-sound.ts` makes each sound in the browser, and `post.ts` says when it's heard, so it can't drift from the picture. It's on from the start, because the visitor has just pressed "Seal and send". The switch at the end of the row of stops turns it off, and their browser remembers that. `LEVEL` at the top of `post-sound.ts` is how loud it is. The still version is silent.
- **The still version:** the four drawings stand in a row and take their turns. It's shown with reduced motion, without WebGL, if the graphics are lost part-way, or if the film isn't ready within 1.5 s of sending.

## Being answered

Visitors choose how to be answered: **Mail**, **WhatsApp** (a number with its country code) or a **Social link** (a profile on LinkedIn, GitHub, X, Instagram, Facebook, Behance, Dribbble, Threads or Bluesky, normalised to a clean https URL). The studio inbox turns each into a reply link (`mailto:`, `wa.me/…` or the profile).

## Where messages go

| | |
| --- | --- |
| Endpoint | `POST /api/contact` (`app/api/contact/route.ts`) |
| Storage | `lib/inbox/`: Postgres table `messages` when `DATABASE_URL` is set (`db/migrations/0002_messages.sql`, `0003_message_reply_via.sql`), JSON files in `.data/inbox/` otherwise (git-ignored, local only) |
| Reading them | `/studio/inbox`: owner-only, behind the same three gates as the rest of the studio. Deleting goes through `deleteMessage`, which starts with `await requireOwner()` |
| Email (optional) | One plain-text email per message, through [Resend](https://resend.com), if `RESEND_API_KEY` and `CONTACT_NOTIFY_TO` are set. `CONTACT_NOTIFY_FROM` sets the sender, and the default is Resend's test sender. An email reply goes straight back to the visitor |

The endpoint is a route handler on purpose, not a server action: every server action in the app is owner-only, and `scripts/check-owner-guards.mjs` still enforces that. The endpoint can only add a message to the inbox.

## What it refuses

- **Posts from other origins** (403), bodies over 8 KB (413), and anything that isn't JSON.
- **Invalid fields** (400, with a reason per field):
  - Messages must be 10–600 characters, and names at most 60.
  - Replies go by email, WhatsApp (8–15 digits) or a profile link on the allowed sites; anything else is refused, and queries or fragments in a link are dropped.
  - Unknown fields are rejected.
- **More than 5 messages per 10 minutes from one address** (429). The limit is kept in memory per server instance, keyed by a hash of the address, which is never stored.
- **Bots:** a filled-in hidden honeypot field, or a form sent within 2.5 s of appearing, gets an "ok" and nothing is stored.

## Setup

- **Production (Postgres):** run `DATABASE_URL=... npm run db:migrate` to create the `messages` table (and apply `0003`, which allows WhatsApp and social replies).
- **Email (optional):** set `RESEND_API_KEY` and `CONTACT_NOTIFY_TO` for production. Both are server-only, so never prefix them with `NEXT_PUBLIC_`.
- **Direct links:** the links under the form ("Rather skip the post?") are the `DIRECT` list at the top of `app/components/contact/Contact.tsx`. Only GitHub is filled in; add your email and LinkedIn there.

## The art

The four drawings come from `design/contact/contact1–4.svg` (kept out of `public/`, so they aren't deployed). `npm run contact:art` strips their baked-in backgrounds and renders two sets of WebPs. Re-run it after editing the SVGs.

- `public/contact/*.webp` (247 KB): the drawings as they are, for the still version and `/making`.
- `public/contact/cast/*.webp` (about 436 KB, only loaded once someone touches the form): the same drawings, larger and filled in so the country doesn't show through them, with the postman cut into body, legs and lantern. His trousers above the knee are drawn in `scripts/contact-art.mjs`, because in the original they're hidden behind his tunic and bag. The same leg serves for both: each has its own top (he's turned a little towards us, so they stand side by side), and the far one is shaded along its back. If a new drawing's joints are elsewhere, move them in `cast.ts`.

## Testing

- **Unit:** `npm run test:unit` covers the schema, WhatsApp and social-link normalisation, the rate limit, and the postman's run (his shoes don't slide or go through the road).
- **End-to-end:** `npm run test:e2e` covers the endpoint's refusals, bots, inbox access for a visitor, a stranger and a forged session, a full send in the browser, a refused letter coming back, the sound's switch, and the owner reading and deleting.
- **Running end-to-end twice in a row:** each run sends two real messages. Because of the rate limit, restart the server after two runs within 10 minutes.

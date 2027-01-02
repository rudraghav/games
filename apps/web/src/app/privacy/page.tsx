import { ButtonLink } from '@/shared/ButtonLink';
import { SiteHeader } from '@/shared/SiteHeader';

export const metadata = { title: 'Privacy · Games' };

export default function Page() {
  return (
    <>
      <SiteHeader />
      <main className="page-width privacy-page">
        <p className="eyebrow">Updated 29 December 2026</p>
        <h1 className="hero-title">Privacy, plainly.</h1>
        <p className="muted">Games is a private game-night app. Here is what gets saved and why.</p>
        <section>
          <h2>Your player and Google account</h2>
          <p>
            Guest play uses an anonymous account and browser session. Clearing that session can make
            an unlinked guest player inaccessible. Connecting Google lets you return to your saved
            player on another device.
          </p>
          <p>
            Google sign-in requests your basic account identity, email and profile information. It
            does not request permission to read Gmail, Drive or contacts. Supabase handles
            authentication and stores the connected identity.
          </p>
        </section>
        <section>
          <h2>Rooms and game history</h2>
          <p>
            Games saves your chosen name and avatar, room memberships, match state and results,
            chat, reactions and presence timestamps. These make private rooms, reconnects and saved
            history work. Room members receive the public table and the private information they are
            allowed to see; hidden hands and deck order remain on the server.
          </p>
        </section>
        <section>
          <h2>Your photo</h2>
          <p>
            Adding a photo is optional. It is cut to a small square on your device, and hidden
            details such as where it was taken are removed. Games stores that small picture until
            you change or remove it. Your friends, and people in your own rooms and parties, can see
            it.
          </p>
          <p>
            People in public lounges see your photo only if you connect Google, confirm you are 18
            or older, and turn that on. You can turn it off at any time. Someone you block cannot
            see your photo, and a moderator can take a photo down.
          </p>
        </section>
        <section>
          <h2>Friends and alerts</h2>
          <p>
            You become friends only when both of you agree. Games keeps that link until either of
            you ends it. Friends see your name and picture. They are not told where you are or
            whether you are online.
          </p>
          <p>
            Alerts are off until you turn them on in a browser. Games then stores the alert address
            that browser gives it, and sends the name of the friend who invited you and the place.
            The message is encrypted, and travels through your browser maker’s alert service, such
            as Google, Apple, Mozilla or Microsoft. Turning alerts off deletes the address.
          </p>
        </section>
        <section>
          <h2>Voice and camera at a private party</h2>
          <p>
            Your microphone and camera stay off until you turn each one on. Your voice and picture
            pass live through LiveKit, a call service, to guests near you in the party or in your
            circle. Games does not record or store them. Leaving voice or the page turns both off.
          </p>
        </section>
        <section>
          <h2>Tarot questions and readings</h2>
          <p>
            The reading form names the AI services that may receive your question and selected
            cards: Google Gemini, Groq or Cloudflare. If one service cannot finish, Games may retry
            with another listed service. The reading and question are saved so you can revisit them.
            When Google’s free API tier is included, Google may use submitted content to improve its
            products; the form shows that notice before you submit. Please avoid including sensitive
            personal information in your question.
          </p>
        </section>
        <section>
          <h2>Optional astrology</h2>
          <p>
            Astrology is off unless you choose it. Your birth date, local birth time and selected
            birthplace are used to calculate a Western chart, a Vedic chart or both. Place searches
            send only the city or town you enter to Open-Meteo, using GeoNames location data.
          </p>
          <p>
            Games sends the calculated chart placements to the listed AI services for
            interpretation, together with your Tarot question and cards. Your birth date, time and
            birthplace are not sent to those services or saved with the reading. The calculated
            chart and interpretation are saved privately so you can return to them. A chart can
            remain saved after a failed reading so you can retry without entering birth details
            again. Turning astrology off excludes it from the next reading.
          </p>
        </section>
        <section>
          <h2>Services and browser storage</h2>
          <p>
            Games uses Supabase for authentication and data, Vercel for hosting, Google for sign-in,
            and the AI services named in the reading form for requested readings. Browser cookies
            keep your session, and local storage remembers your chosen player name and avatar.
            Service providers process requests needed to run those features.
          </p>
        </section>
        <section>
          <h2>Saved data and requests</h2>
          <p>
            Player records, rooms, messages and results remain saved until removed. To request
            access, correction or deletion, contact{' '}
            <a href="mailto:raghavmulpuru@gmail.com">raghavmulpuru@gmail.com</a>. Ownership must be
            verified before private records can be changed or disclosed.
          </p>
        </section>
        <ButtonLink href="/" variant="secondary">
          Back to the lounge
        </ButtonLink>
      </main>
    </>
  );
}

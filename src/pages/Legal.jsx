import { Link } from 'react-router-dom';
import Seo from '../components/Seo';

const UPDATED = 'December 16, 2026';
const CONTACT = 'muraho@zaniheza.com';

function LegalPage({ title, description, intro, children }) {
  return (
    <>
      <Seo title={title} description={description} />
      <div className="legal-page">
        <header className="legal-hero">
          <div className="container legal-wrap">
            <span className="legal-eyebrow">ZaNiheza</span>
            <h1>{title}</h1>
            <p>{intro}</p>
            <p className="legal-updated">Last updated: {UPDATED}</p>
            <nav className="legal-tabs" aria-label="Legal pages">
              <Link to="/terms">Terms</Link>
              <Link to="/privacy">Privacy</Link>
              <Link to="/safety">Safety</Link>
            </nav>
          </div>
        </header>
        <section className="legal-body">
          <div className="container legal-wrap legal-card">
            {children}
            <hr />
            <p>Questions? Email <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>
          </div>
        </section>
      </div>
    </>
  );
}

function S({ title, children }) {
  return <><h2>{title}</h2>{children}</>;
}

export function Terms() {
  return (
    <LegalPage title="Terms of Service" description="ZaNiheza terms for members and hosts on the social planning app for real-life hangouts." intro="Plain-language rules for members and hosts. Life happens together, safely and fairly.">
      <S title="1. What ZaNiheza is">
        <p>ZaNiheza is the social planning app for real-life hangouts. Members find people who share their vibe, join plans, chat in groups, check in at venues with Link Up, and meet in person. Hosts are members with added hosting capability. A host may offer plans, events, Gigs, Trips, or Book-Me sessions.</p>
        <p>ZaNiheza is a platform. We do not run every plan, and a listing by a host or organizer is their offer, not a promise by ZaNiheza that it will happen exactly as described.</p>
      </S>
      <S title="2. Who can join">
        <p>You must be 18 or older. One person, one account. Use your real name, a real photo of you, and accurate information. Do not impersonate another person, reserve a name that is not yours, or create accounts to evade a ban.</p>
        <p>Everyone joins as a Member. Hosting is an added capability on the same account after application and verification. There is no separate host account and no need to upload your profile twice.</p>
      </S>
      <S title="3. Plans, RSVPs, and Link Up">
        <p>Join only plans you intend to attend. If you cannot come, cancel your RSVP as early as you can. Hosts must describe plans honestly: place, time, price, what is included, group size, and any requirements.</p>
        <p>Link Up is venue check-in, not live GPS tracking. You choose to check in at a public venue. Your exact personal location is not shared. Do not check in somewhere you are not, and do not use Link Up to follow, stalk, or pressure another member.</p>
      </S>
      <S title="4. Messaging rules">
        <p>No cold or open direct messages. Member-to-member contact happens in plan or group chats. Member-to-host messages must be tied to a listing, booking, or plan. Hosts may message members only after a booking, an accepted connection, or when the member messages first.</p>
        <p>No harassment, threats, sexual pressure, scams, advance-fee requests, spam, or asking members to pay off-platform to avoid ZaNiheza rules. Report and block tools may be used at any time.</p>
      </S>
      <S title="5. Hosts and verification">
        <p>Hosts must complete profile information, ID check, live selfie check, and the safety pledge before hosting is approved. ID checks are reviewed against ZaNiheza's own submitted-ID records to detect duplicates and misuse. A live check passed means a live person was present; it is not a government identity guarantee.</p>
        <p>Hosts are responsible for their plans, guests, venue permissions, taxes, permits, and safety at their events. Small groups are the norm; host-led groups should stay at 15 people or fewer unless ZaNiheza approves a larger event format.</p>
      </S>
      <S title="6. Badges">
        <p>Badges recognize host standing in a category: Rising, Star, and Pioneer. The pictogram shows the category, such as DJs, Local Guides, Travel Creators, or Culinary Hosts. The label shows the tier only.</p>
        <p>Badges are earned, invited, or later sold only if ZaNiheza offers that option clearly. A badge does not mean ownership, employment, partnership, or founding status. We may change, pause, or remove a badge for misuse, inactivity, or rule violations.</p>
      </S>
      <S title="7. Content, photos, and videos">
        <p>Post only content you have the right to share. Videos and photos should show the activity, place, and people honestly, with a caption, activity or vibe, and city or place where asked. No fake profiles, stolen media, explicit content, hate content, dangerous stunts, or content involving minors in a social or nightlife setting.</p>
        <p>You keep ownership of your content. You give ZaNiheza permission to display, resize, compress, and share it inside ZaNiheza and in link previews so your profile and plans can be seen. We may remove content that breaks these rules.</p>
      </S>
      <S title="8. Payments">
        <p>Joining ZaNiheza is free. Paid plans, Gigs, events, or bookings may be offered by hosts. Online checkout is being prepared with payment partners such as Flutterwave. Until checkout is live for a listing, do not treat a listing price as a completed ZaNiheza payment.</p>
        <p>Never send advance payments to strangers. When ZaNiheza checkout is live, pay only through the official checkout shown on ZaNiheza. Prices, refunds, cancellations, commissions, and payouts will be shown before payment where they apply.</p>
      </S>
      <S title="9. Contests and giveaways">
        <p>Contest rules will be posted on the contest page before entry opens, including prize, entry steps, draw date, winner notice, and any age or location limits. Entry may require real use of ZaNiheza, such as completing a profile, checking in on Link Up, posting content, or inviting a friend who joins.</p>
        <p>Unless a contest page says otherwise, ZaNiheza contests are not affiliated with venues, artists, bands, or ticket sellers named as prizes. Tickets bought by ZaNiheza as prizes will be issued or transferred as the ticket seller allows, including buying in the winner's name after the draw where required.</p>
      </S>
      <S title="10. Safety and conduct">
        <p>Meet in public places first. Tell a friend where you are going. Keep control of your drinks, money, phone, and transport. Leave any plan that feels unsafe. See our <Link to="/safety">Safety page</Link> for member and host guidance.</p>
        <p>We may warn, limit, suspend, or remove accounts, listings, badges, or content that break these Terms, our Safety rules, or the law.</p>
      </S>
      <S title="11. Availability and changes">
        <p>ZaNiheza may change, pause, or remove features. Offline and low-data features may show last-known venues or people and sync actions when connection returns. Times, counts, and presence may be delayed.</p>
        <p>We may update these Terms. The date at the top will change. Continuing to use ZaNiheza after an update means you accept the updated Terms.</p>
      </S>
      <S title="12. Liability">
        <p>Use ZaNiheza at your own judgment. To the extent allowed by law, ZaNiheza is not liable for acts of members, hosts, venues, organizers, or third parties, or for losses from plans you choose to attend or host. Nothing in these Terms removes rights that cannot be removed by law.</p>
      </S>
    </LegalPage>
  );
}

export function Privacy() {
  return (
    <LegalPage title="Privacy Policy" description="How ZaNiheza handles member and host information, Link Up check-ins, ID checks, cookies, and contact choices." intro="What we collect, why we collect it, and the choices you have.">
      <S title="1. Information you give us">
        <p>Account and profile information: name, username, email, phone if you add it, photo, cover, about text, city, languages, vibes, communities, and links you choose to show.</p>
        <p>Host information: category, area, bio, listings, prices, availability, payout details when payouts are enabled, ID images for verification, live selfie check result, and safety pledge record.</p>
        <p>Content and activity: posts, photos, videos, captions, comments, reactions, saves, follows, RSVPs, plan joins, group chat messages, reports, blocks, and support messages.</p>
      </S>
      <S title="2. Link Up and location">
        <p>Link Up uses venue check-in, not continuous GPS tracking. When you check in, we record the venue, time, and your check-in status so other members can see people at that venue. Your exact personal location is not shared.</p>
        <p>If you allow location permission, we may use it to suggest a city or nearby venues. Manual city choice is available. Offline mode may store last-known venues, people, and queued actions on your device until sync.</p>
      </S>
      <S title="3. ID verification">
        <p>Host ID images are used to review hosting applications and detect duplicate or misused IDs in ZaNiheza's own submitted-ID records. We may store verification status, review notes, hashes, and image-feature signals to prevent fraud. We do not publish ID images on profiles.</p>
        <p>A live selfie check records that a live person was present. It does not by itself prove government identity. Access to verification material is limited to authorized team members.</p>
      </S>
      <S title="4. How we use information">
        <p>We use information to run accounts, show profiles and plans, match members by vibe through Ineza, operate Link Up, send service emails, prevent fake signups and fraud, moderate content, support members and hosts, improve low-data performance, and comply with law.</p>
        <p>Ineza matching may use profile, vibe, city, plan, and activity signals to suggest people and plans. Matches are suggestions, not guarantees.</p>
      </S>
      <S title="5. What other members can see">
        <p>Public profile information, posts, videos, photos, host listings, badges, followers, following, and Link Up venue presence may be visible to members or visitors depending on the surface. Email, phone, ID images, payout details, and private reports are not shown publicly.</p>
        <p>Share previews may show your profile photo, name, city, badge, and profile description when someone shares your link.</p>
      </S>
      <S title="6. Cookies and local storage">
        <p>We use cookies and local storage to keep you signed in, remember city and preferences, protect against abuse, cache app files for low-data and offline use, queue actions until sync, and understand basic page use. Blocking cookies may break sign-in and some features.</p>
      </S>
      <S title="7. Service providers">
        <p>We use providers for hosting, database, authentication, email, image and video delivery, maps and place search, analytics, security checks, and future payments such as Flutterwave. Providers process data only to provide their services to ZaNiheza.</p>
      </S>
      <S title="8. Retention and deletion">
        <p>We keep account information while your account is active and as needed for safety, fraud prevention, legal, tax, and dispute records. ID images may be deleted after review where our process allows, while verification status and fraud signals may be kept.</p>
        <p>You may request access, correction, export, or deletion of your personal information by emailing us. Some records may be kept where required for safety or law.</p>
      </S>
      <S title="9. Children">
        <p>ZaNiheza is for adults 18 and older. Do not create an account for a child. Report accounts that appear to belong to minors.</p>
      </S>
      <S title="10. Changes">
        <p>We may update this Privacy Policy. The date at the top will change. Material changes will be communicated in the app or by email where appropriate.</p>
      </S>
    </LegalPage>
  );
}

export function Safety() {
  return (
    <LegalPage title="Safety" description="ZaNiheza safety guidance for members and hosts meeting through plans and Link Up." intro="Real-life hangouts need real-life care. Members and hosts share responsibility.">
      <S title="1. Before you meet">
        <p>Check the profile, badge, vibe, plan details, venue, time, and who else is going. Keep early conversation inside ZaNiheza group or listing chats. Do not share home address, bank details, ID images, or one-time codes with other members.</p>
        <p>Tell a friend where you are going and when you expect to return. Plan your transport home before you go.</p>
      </S>
      <S title="2. Link Up safety">
        <p>Link Up is for public venues. Check in only where you are. Presence shows at venue level, not your exact personal location. Leave a venue in the app when you go, and do not pressure anyone to meet, move locations, or share contact details.</p>
        <p>If someone makes you uncomfortable, move to staff or a public area, block and report them, and contact venue security or local emergency services if needed.</p>
      </S>
      <S title="3. Messaging safety">
        <p>No cold direct messages. Plan and group chats keep conversation visible and tied to a real plan. Be careful with anyone asking for advance money, gift cards, crypto, off-platform payment, or secrecy.</p>
        <p>ZaNiheza staff will never ask for your password or one-time code by message or email.</p>
      </S>
      <S title="4. Host safety pledge">
        <p>Hosts promise to describe plans honestly, meet at the stated public place and time, respect consent and boundaries, keep groups small and manageable, protect guest information, avoid off-platform payment pressure, and report safety problems quickly.</p>
        <p>Hosts must not use hosting to recruit for scams, exploit guests, demand personal favors, or move members to unsafe private locations without clear agreement and a public alternative.</p>
      </S>
      <S title="5. Alcohol, nightlife, and consent">
        <p>Consent is required for photos, videos, touch, dancing, rides, and leaving together. No means no. Watch your drink, do not accept drinks you did not see prepared if you feel unsure, and help friends get home safely.</p>
      </S>
      <S title="6. Money safety">
        <p>Do not pay strangers in advance. When official ZaNiheza checkout is live for a listing, pay only through that checkout. Keep receipts and listing details. Report hosts or members who ask for payment in a way that avoids records.</p>
      </S>
      <S title="7. Report and block">
        <p>Report profiles, plans, messages, venues, or content that break rules. Blocking stops contact where the product supports it. For urgent danger, contact local emergency services first, then email <a href={`mailto:${CONTACT}`}>{CONTACT}</a> with details.</p>
      </S>
      <S title="8. Verification limits">
        <p>Host ID review, live selfie check, badges, and reviews reduce risk. They do not guarantee safety or identity. Use your judgment every time you meet in real life.</p>
      </S>
    </LegalPage>
  );
}

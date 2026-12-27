/**
 * Seeds the database with sample content, generated placeholder images and an admin account.
 *
 *   pnpm seed            # refuses to run when pages already exist
 *   pnpm seed --reset    # rebuilds pages, settings and collections with fresh sample images.
 *                        # Keeps admin users, the Cloudinary connection, files you uploaded,
 *                        # and leads/bookings (add --include-inbox to wipe those too).
 *
 * Reads DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD and ADMIN_NAME from .env.
 * Images are uploaded to the Cloudinary account saved in Admin → Cloudinary.
 */
import 'dotenv/config';
import { randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import sharp from 'sharp';
import { closeDb, db, mongoDriver } from '../src/prisma/db';
import { CLOUDINARY_SETTINGS_KEY, deleteFromCloudinary, parseStoredConfig, toCredentials, uploadToCloudinary } from '../src/lib/cloudinary';
import { DEFAULT_SETTINGS } from '../src/lib/settings';
import { buildPhoto, favicon, floorPlan, headshot, heroRendering, moodBoard, ogImage, render, suiteImage, type BuildScene } from './seed-assets.mts';

const reset = process.argv.includes('--reset');
const includeInbox = process.argv.includes('--include-inbox');
const SAMPLE_TAG = 'sample';

async function cloudinaryCredentials() {
  const row = await db.orm.settings.where({ key: CLOUDINARY_SETTINGS_KEY }).first();
  return toCredentials(parseStoredConfig(row?.data));
}
type Credentials = NonNullable<Awaited<ReturnType<typeof cloudinaryCredentials>>>;
let credentials: Credentials;

type Ref = { mediaId: string; alt: string };

async function upload(buffer: Buffer, originalName: string, mimeType: string, title: string, alt: string, tags: string[]) {
  const blur = await sharp(buffer).resize(16, 16, { fit: 'inside' }).webp({ quality: 40 }).toBuffer();
  const uploaded = await uploadToCloudinary(credentials, buffer, { filename: originalName, mimeType });
  const row = await db.orm.media.create({
    publicId: uploaded.public_id,
    resourceType: uploaded.resource_type,
    url: uploaded.secure_url,
    filename: originalName,
    originalName,
    mimeType,
    kind: 'image',
    size: uploaded.bytes ?? buffer.length,
    width: uploaded.width ?? null,
    height: uploaded.height ?? null,
    blurDataUrl: `data:image/webp;base64,${blur.toString('base64')}`,
    title,
    defaultAlt: alt,
    // Marks generated files so a reset removes them and nothing the owner uploaded.
    tags: [...tags, SAMPLE_TAG],
  });
  process.stdout.write('.');
  return { id: row.id, ref: (placementAlt = alt): Ref => ({ mediaId: row.id, alt: placementAlt }) };
}

const section = (type: string, data: Record<string, unknown>, opts: Partial<{ theme: 'light' | 'ivory' | 'dark'; phase: 'all' | 'phase1' | 'phase2'; anchor: string }> = {}) => ({
  id: randomUUID(),
  type,
  enabled: true,
  phase: opts.phase ?? 'all',
  anchor: opts.anchor ?? '',
  theme: opts.theme ?? 'light',
  data,
});

const siteCta = { useSiteCta: true, cta: { label: '', href: '' } };

async function main() {
  const existing = await db.orm.pages.select('id').first();
  if (existing && !reset) {
    console.error('The database already has pages. Run with --reset to wipe site content and seed again.');
    process.exit(1);
  }

  const found = await cloudinaryCredentials();
  if (!found) {
    console.error('Cloudinary is not connected. Sign in to /admin, open Cloudinary, save your credentials, then run the seed again.');
    process.exit(1);
  }
  credentials = found;

  if (reset) {
    console.log('Wiping site content…');
    const raw = mongoDriver();
    // Only generated sample files go, in Cloudinary and the library; uploads are kept.
    const samples = await raw.collection('media').find({ tags: SAMPLE_TAG }, { projection: { publicId: 1, resourceType: 1 } }).toArray();
    for (const m of samples) {
      await deleteFromCloudinary(credentials, String(m.publicId), String(m.resourceType)).catch(() => undefined);
    }
    await raw.collection('media').deleteMany({ tags: SAMPLE_TAG });
    const collections = ['pages', 'milestones', 'suites', 'members', ...(includeInbox ? ['leads', 'bookings'] : [])];
    for (const name of collections) {
      await raw.collection(name).deleteMany({});
    }
    // Keep the Cloudinary connection; only the site settings are reseeded.
    await raw.collection('settings').deleteMany({ key: 'site' });
  }

  /* ------------------------------ Admin user ----------------------------- */
  const email = (process.env.ADMIN_EMAIL ?? 'admin@shearchemistry.test').toLowerCase();
  const name = process.env.ADMIN_NAME ?? 'Site Owner';
  let password = process.env.ADMIN_PASSWORD;
  if (!(await db.orm.admin_users.where({ email }).first())) {
    const generated = !password;
    password ??= randomBytes(9).toString('base64url');
    await db.orm.admin_users.create({ name, email, passwordHash: await bcrypt.hash(password, 12), role: 'owner', avatar: null, lastLoginAt: null });
    console.log(`Admin account created: ${email}${generated ? ` / ${password} (generated; set ADMIN_PASSWORD in .env to choose your own)` : ' (password from ADMIN_PASSWORD)'}`);
  } else {
    console.log(`Admin account ${email} already exists; left unchanged.`);
  }

  /* -------------------------------- Media -------------------------------- */
  process.stdout.write('Generating and uploading images');
  const hero = await upload(await render.jpg(heroRendering()), 'architectural-rendering-corridor.jpg', 'image/jpeg', 'Architectural rendering · suite corridor', 'Architectural rendering of the Shear Chemistry suite corridor with arched mirrors and warm gold lighting', ['rendering', 'hero']);
  const mood = await upload(await render.jpg(moodBoard()), 'brand-mood-board.jpg', 'image/jpeg', 'Brand mood board', 'Mood board of black, metallic gold, marble and warm wood finishes', ['brand', 'mood board']);
  const suitesImg = {
    singleDry: await upload(await render.jpg(suiteImage({ wet: false, double: false, tone: '#f1ebe1' })), 'single-dry-suite.jpg', 'image/jpeg', 'Single dry suite', 'Single dry salon suite with arched mirror, styling chair and built-in cabinetry', ['suites']),
    singleWet: await upload(await render.jpg(suiteImage({ wet: true, double: false, tone: '#ece4d8' })), 'single-wet-suite.jpg', 'image/jpeg', 'Single wet suite', 'Single wet salon suite with private shampoo bowl, styling chair and mirror', ['suites']),
    doubleDry: await upload(await render.jpg(suiteImage({ wet: false, double: true, tone: '#efe7da' })), 'double-dry-suite.jpg', 'image/jpeg', 'Double dry suite', 'Double dry salon suite with two styling stations and cabinetry', ['suites']),
    doubleWet: await upload(await render.jpg(suiteImage({ wet: true, double: true, tone: '#e9e0d2' })), 'double-wet-suite.jpg', 'image/jpeg', 'Double wet suite', 'Double wet salon suite with two stations and a private shampoo bowl', ['suites']),
  };
  const plan = floorPlan();
  const planImg = await upload(await render.png(plan.svg), 'floor-plan-3813-sqft.png', 'image/png', 'Floor plan · 3,813 sq ft', 'Floor plan of Shear Chemistry Salon Suites showing 20 suites along a central corridor, the lobby, wash and dry lounge and breakroom', ['floor plan']);
  const scene = async (s: BuildScene, title: string, alt: string) => upload(await render.jpg(buildPhoto(s)), `build-${s}.jpg`, 'image/jpeg', title, alt, ['build-out']);
  const build = {
    blueprint: await scene('blueprint', 'Architectural layout drawings', 'Architectural layout drawings for the Moreland Avenue build-out'),
    framing: await scene('framing', 'Suite wall framing', 'Freshly framed suite walls inside the 3,813 square foot space'),
    plumbing: await scene('plumbing', 'Rough-in plumbing', 'Copper and PEX rough-in plumbing for the wet suites and shampoo bowls'),
    finishes: await scene('finishes', 'Finish samples', 'Marble-look tile and gold trim finish samples for the suites'),
    smartlock: await scene('smartlock', 'Smart-lock suite door', 'Black suite door with a gold keypad smart lock'),
    reveal: await scene('reveal', 'Final reveal preview', 'Preview rendering of the finished corridor ahead of the grand opening'),
  };
  const heads = [];
  for (let i = 0; i < 6; i++) heads.push(await upload(await render.jpg(headshot(i)), `pro-headshot-${i + 1}.jpg`, 'image/jpeg', `Pro headshot ${i + 1}`, 'Portrait of a Shear Chemistry beauty professional', ['members']));
  const og = await upload(await render.png(ogImage()), 'social-share.png', 'image/png', 'Social share image', 'Shear Chemistry Salon Suites, opening May 2027 on Moreland Avenue in Southeast Atlanta', ['seo']);
  const icon = await upload(await render.png(favicon()), 'favicon.png', 'image/png', 'Favicon', 'Shear Chemistry monogram', ['brand']);
  console.log(' done');

  /* ------------------------------- Settings ------------------------------ */
  const settings = structuredClone(DEFAULT_SETTINGS);
  settings.general.favicon = icon.ref();
  settings.seo.ogImage = og.ref();
  await db.orm.settings.create({ key: 'site', data: JSON.parse(JSON.stringify(settings)) });

  /* -------------------------------- Pages -------------------------------- */
  const waitlistCta = { useSiteCta: false, cta: { label: 'Reserve Your Element', href: '/founding-members#waitlist' } };
  const pages = [
    {
      slug: 'home',
      title: 'Home',
      seoTitle: 'Luxury Salon Suites in Southeast Atlanta | Shear Chemistry',
      seoDescription: 'Upscale turnkey salon suites for rent on Moreland Ave in Southeast Atlanta: 20 private suites, 24/7 access, elevator access and The Shampoo Lab.',
      sections: [
        section('hero', {
          eyebrow: 'Opening Spring 2027 · 1341 Moreland Ave SE, Atlanta',
          heading: 'Your Craft. Your Suite. Your Element.',
          highlight: 'Your Element.',
          subheading: 'Where Upscale Meets Balance - turnkey salon suites in Southeast Atlanta designed for independent beauty professionals. Opening Spring 2027 on Moreland Ave corridor.',
          background: hero.ref(),
          overlay: 35,
          height: 'full',
          useSiteCta: false,
          cta: { label: 'Reserve Your Element', href: '/founding-members#waitlist' },
          secondaryCta: { label: 'Explore the Suites', href: '/suites' },
          badges: ['20 Turnkey Suites', '3,813 Sq Ft', '24/7 Access'],
        }, { theme: 'dark', phase: 'phase1' }),
        // Launch version of the hero: shown automatically after switching to Phase 2.
        section('hero', {
          eyebrow: 'Now Open · 1341 Moreland Avenue SE, Atlanta',
          heading: 'Your Craft. Your Suite. Your Element.',
          highlight: 'Your Element.',
          subheading: 'Where Upscale Meets Balance — twenty private, turnkey suites for independent beauty professionals in Southeast Atlanta.',
          background: hero.ref(),
          overlay: 35,
          height: 'full',
          ...siteCta,
          secondaryCta: { label: 'Find a Beauty Pro', href: '/find-a-pro' },
          badges: ['Now Leasing', '20 Turnkey Suites', '24/7 Access'],
        }, { theme: 'dark', phase: 'phase2' }),
        section('stats', {
          items: [
            { value: '20', suffix: '', label: 'Private turnkey suites' },
            { value: '3,813', suffix: 'sq ft', label: 'Of upscale studio space' },
            { value: '24/7', suffix: '', label: 'Smart-lock access' },
            { value: '100%', suffix: '', label: 'Utilities & Wi-Fi included' },
          ],
        }, { theme: 'dark' }),
        section('formula', {
          eyebrow: 'The Formula',
          heading: 'The Formula for Your Best Work',
          intro: 'Pure Independence. Balanced Overhead. Everything independent beauty professionals need, already mixed in.',
          items: [
            { icon: 'KeyRound', title: '24/7 Smart-Lock Access & Security', description: 'Work on your schedule with private smart-lock suite entry, elevator access, and onsite building security.' },
            { icon: 'Droplets', title: 'The Shampoo Lab', description: 'Spa-inspired shared Shampoo & Dryer Lounge equipped with shampoo bowls and hooded dryers.' },
            { icon: 'WashingMachine', title: 'Complimentary Commercial Laundry', description: 'On-site commercial washer and dryer included at no extra charge.' },
            { icon: 'Wifi', title: 'All Utilities & High-Speed Wi-Fi', description: 'One all-inclusive membership covers power, water, climate-controlled facility, and business-grade Wi-Fi with zero surprise add-ons.' },
            { icon: 'Car', title: 'Breakroom, Directory Kiosk & Ample Parking', description: 'Welcoming client lobby with a wall-mounted digital directory, breakroom, and generous parking next to Halidom Eatery and the Halidom Nature Walking Trail.' },
            { icon: 'Sparkles', title: 'Turnkey & Customizable', description: 'Furnished upon request with chair, mirror, and cabinetry with full freedom to customize your suite.' },
          ],
          image: null,
        }, { theme: 'ivory' }),
        section('splitContent', {
          eyebrow: 'Where Upscale Meets Balance',
          heading: 'Elevated Space. Entrepreneurial Freedom.',
          body: "Shear Chemistry is a premier salon suite facility located in Atlanta, GA, designed to empower independent beauty professionals by providing an elevated, turnkey workspace that supports professional autonomy and business growth. As the beauty industry shifts away from traditional salon employment toward a solopreneur model, Shear Chemistry bridges the gap by offering private, upscale suites that combine hospitality with operational efficiency.\n\nOur mission is to elevate the careers of independent beauty professionals through a robust business ecosystem, comprehensive marketing support, and superior amenities. With a sustainable, all-inclusive membership model and a focus on community-building, Shear Chemistry is built to help beauty professionals thrive for the long term.",
          image: mood.ref('Shear Chemistry mood board of black, gold, marble and warm wood finishes'),
          imagePosition: 'right',
          bullets: ['Private, lockable suites', '2nd-floor elevator access', 'Pure Independence. Balanced Overhead.', 'Opening Spring 2027'],
          ...waitlistCta,
        }, { theme: 'light' }),
        section('splitContent', {
          eyebrow: 'Bonded by Craft',
          heading: 'Find a Beauty Pro.',
          body: 'Hair stylists, barbers, loc technicians, braiders, estheticians, lash artists, makeup artists, and wax specialists — each in a private suite under one roof on Moreland Avenue SE.\n\nBrowse our independent professionals, explore their services, and connect or book directly.',
          image: mood.ref(),
          imagePosition: 'left',
          bullets: ['Private, one-on-one suites', 'Free on-site parking', 'Book or contact pros directly', 'Next door to Halidom Eatery'],
          useSiteCta: false,
          cta: { label: 'Find a Beauty Pro', href: '/find-a-pro' },
        }, { theme: 'ivory', phase: 'phase2' }),
        section('buildTeaser', {
          eyebrow: 'The Evolution',
          heading: 'Great Chemistry Takes Precision',
          intro: "Watch our second-floor space transform from raw framing into Southeast Atlanta's premier beauty hub ahead of our Spring 2027 grand opening.",
          nowText: 'From Vision to Blueprints',
          image: null,
          cta: { label: 'Follow the Build-Out', href: '/build-out' },
        }, { theme: 'dark' }),
        section('instagram', {
          eyebrow: 'The Ultimate Beauty Lab',
          heading: 'Live from the Chemistry Lab (@shearchemistry)',
          intro: 'Behind-the-scenes construction updates, finish reveals and founding member spotlights.',
          limit: 6,
          posts: [
            { image: build.framing.ref(), caption: 'Walls are up. Suite layouts are officially real.', href: '' },
            { image: build.plumbing.ref(), caption: 'Rough-in plumbing for Hydro Element suites and The Shampoo Lab.', href: '' },
            { image: build.finishes.ref(), caption: 'Finish samples just arrived. Black, gold and marble.', href: '' },
            { image: mood.ref(), caption: 'The mood board behind every suite.', href: '' },
            { image: build.blueprint.ref(), caption: 'Layout finalized! The build-out begins.', href: '' },
            { image: build.smartlock.ref(), caption: 'Sneak peek: smart-lock suite doors.', href: '' },
          ],
        }, { theme: 'ivory' }),
        section('ctaBanner', {
          eyebrow: 'The Catalyst',
          heading: 'Reserve Your Element.',
          intro: 'Pure Independence. Balanced Overhead. Join our Founding Member VIP Waitlist and receive private leasing details before public availability opens.',
          background: hero.ref('Warm-lit corridor rendering of Shear Chemistry Salon Suites'),
          ...siteCta,
        }, { theme: 'dark', phase: 'phase1' }),
        section('ctaBanner', {
          eyebrow: 'Test the Chemistry',
          heading: 'Your suite is waiting.',
          intro: 'Tour available suites, explore the facility, and review Founding Member leasing terms in person at 1341 Moreland Ave SE.',
          background: hero.ref('Warm-lit corridor rendering of Shear Chemistry Salon Suites'),
          ...siteCta,
        }, { theme: 'dark', phase: 'phase2' }),
      ],
    },
    {
      slug: 'suites',
      title: 'The Suites',
      seoTitle: 'Inside the Chemistry Lab | Salon Suites in SE Atlanta',
      seoDescription: 'Explore 20 turnkey salon suites in Southeast Atlanta: Single Element, Hydro Element, and The Compound. See our second-floor layout.',
      sections: [
        section('pageHeader', { eyebrow: 'Inside the Lab', heading: 'Inside the Chemistry Lab', intro: 'Where Upscale Meets Balance. Thoughtfully designed private studios that give you the freedom to customize your aesthetic from day one.', background: suitesImg.doubleWet.ref() }, { theme: 'dark' }),
        section('suiteTypes', {
          eyebrow: 'Suite configurations',
          heading: 'Find your element.',
          intro: 'Private studios crafted for independent beauty professionals — with access to The Shampoo Lab, complimentary laundry, and all-inclusive amenities.',
          included: ['Hydraulic styling chair (upon request)', 'Full-length mirror', 'Modern cabinetry', 'High-end lighting', '24/7 individual smart-lock access', 'Full freedom to customize & decorate'],
          ...waitlistCta,
        }, { theme: 'ivory' }),
        section('floorPlan', {
          eyebrow: 'Inside the Lab',
          heading: 'Explore the Layout',
          intro: 'View suite placements relative to our main second-floor elevator entrance, The Shampoo Lab, laundry room, and breakroom.',
          image: planImg.ref(),
          hotspots: plan.hotspots,
        }, { theme: 'light' }),
        section('splitContent', {
          eyebrow: 'Pure Independence. Balanced Overhead.',
          heading: 'A neutral canvas for your signature.',
          body: 'Each studio comes furnished, upon request, with a hydraulic styling chair, full-length mirror, modern cabinetry, high-end lighting, and individual smart-lock access—with full freedom to customize, decorate, and brand your space as your own.',
          image: suitesImg.singleDry.ref(),
          imagePosition: 'left',
          bullets: ['Customize and decorate your walls', 'Add retail displays', 'Set your own 24/7 hours', 'No surprise utility add-ons'],
          ...siteCta,
        }, { theme: 'ivory' }),
      ],
    },
    {
      slug: 'build-out',
      title: 'The Build-Out',
      seoTitle: 'The Evolution: Road to Spring 2027',
      seoDescription: 'Great chemistry takes precision. Follow every milestone as we build out Shear Chemistry Salon Suites at 1341 Moreland Avenue SE.',
      sections: [
        section('pageHeader', { eyebrow: 'The Evolution', heading: 'The Evolution: Road to Spring 2027', intro: 'Great chemistry takes precision. Follow every milestone as we build out 1341 Moreland Avenue SE from the ground up.', background: build.framing.ref() }, { theme: 'dark' }),
        section('milestones', { eyebrow: 'The Reaction', heading: 'Road to Spring 2027', intro: 'Great chemistry takes precision. Follow every milestone from raw shell to finished black-and-gold studios.', showGauge: true, nowText: 'From Vision to Blueprints' }, { theme: 'dark' }),
        section('beforeAfter', {
          eyebrow: 'Facility Transformation',
          heading: 'Before & After the Build-Out',
          intro: 'Drag the slider to compare raw second-floor framing and rough-in stages with our finished suite vision.',
          pairs: [
            {
              title: 'Suite Corridor Transformation',
              caption: 'From raw second-floor framing to the signature black-and-gold arched suite corridor.',
              beforeLabel: 'Before · Raw Framing',
              beforeImage: build.framing.ref('Freshly framed suite walls inside the 3,813 square foot space'),
              afterLabel: 'After · Finished Vision',
              afterImage: hero.ref('Architectural rendering of the Shear Chemistry suite corridor'),
            },
            {
              title: 'Studio Interior & Finishes',
              caption: 'From early plumbing rough-in to warm wood, marble, and metallic gold studio finishes.',
              beforeLabel: 'Before · Rough-In',
              beforeImage: build.plumbing.ref('Rough-in plumbing inside the suites'),
              afterLabel: 'After · Finished Suite',
              afterImage: suitesImg.singleWet.ref('Finished Hydro Element single wet suite'),
            },
          ],
        }, { theme: 'light' }),
        section('buildGallery', { eyebrow: 'Behind the build', heading: 'Behind-the-Build Progress Gallery', intro: 'Filter by construction phase or tap any photo or video to view it full screen.' }, { theme: 'ivory' }),
        section('ctaBanner', { eyebrow: 'The Catalyst', heading: 'Want a front-row seat to the reveal?', intro: 'Founding Members receive priority hard-hat tour invitations and first look at finished suites.', background: null, ...siteCta }, { theme: 'dark', phase: 'phase1' }),
        section('ctaBanner', { eyebrow: 'Test the Chemistry', heading: 'See the finished suites in person.', intro: 'Book a private 30-minute walkthrough of 1341 Moreland Ave SE.', background: null, ...siteCta }, { theme: 'dark', phase: 'phase2' }),
      ],
    },
    {
      slug: 'founding-members',
      title: 'Founding Members & Location',
      seoTitle: 'Be the Catalyst: Founding Member Waitlist & Location',
      seoDescription: 'Join the Founding Member VIP waitlist for Shear Chemistry Salon Suites at 1341 Moreland Ave SE, Atlanta. Parking, Halidom neighbors, and FAQ.',
      sections: [
        section('pageHeader', { eyebrow: 'The Catalyst', heading: 'Be the Catalyst: Join the Founding Member List', intro: 'Founding Members receive first pick of suite locations on our floor plan, priority hard-hat tour invitations, and private Founding Member leasing incentives ahead of Spring 2027.', background: mood.ref() }, { theme: 'dark', phase: 'phase1' }),
        section('pageHeader', { eyebrow: 'Visit us', heading: 'Prime Southeast Atlanta Location', intro: 'Private tours, parking details and answers to common questions about leasing a suite at 1341 Moreland Avenue SE.', background: mood.ref() }, { theme: 'dark', phase: 'phase2' }),
        section('waitlistForm', {
          eyebrow: 'The Catalyst',
          heading: 'Reserve Your Element',
          intro: 'Complete the 60-second inquiry below to join our priority waitlist and receive suite availability details. No obligation—just early access.',
          image: suitesImg.singleWet.ref(),
          perks: ['First pick of suite locations on our floor plan', 'Priority hard-hat tour invitations', 'Private Founding Member leasing incentives', 'Build-out updates and finish reveals first'],
          submitLabel: 'Reserve Your Element',
          successTitle: "You're on the VIP list.",
          successMessage: 'Check your inbox for your welcome email. We will share private leasing details and tour invitations ahead of Spring 2027.',
        }, { theme: 'light', phase: 'phase1', anchor: 'waitlist' }),
        section('ctaBanner', { eyebrow: 'Test the Chemistry', heading: 'See your future suite in person.', intro: 'Private 30-minute walkthroughs are open. Choose a time that works for you.', background: hero.ref(), useSiteCta: true, cta: { label: '', href: '' } }, { theme: 'dark', phase: 'phase2' }),
        section('location', {
          eyebrow: 'Community & Parking',
          heading: 'Prime Southeast Atlanta Location',
          intro: 'Located at **1341 Moreland Avenue SE, Suite 201, Atlanta, GA 30316** (2nd floor with elevator access), directly adjacent to Halidom Eatery and the Halidom Nature Trail (with Halidom Fitness arriving in 2028). Enjoy effortless client access with ample on-site parking and high-visibility community foot traffic.',
          mapQuery: '1341 Moreland Ave SE, Atlanta, GA 30316',
          parking: [
            { icon: 'ParkingSquare', title: 'Ample on-site parking', description: 'Generous, convenient on-site parking for both beauty professionals and visiting clients.' },
            { icon: 'Building2', title: '2nd-floor elevator access', description: 'Brand-new second-floor facility at Suite 201 with full elevator access for effortless load-in and accessibility.' },
            { icon: 'Leaf', title: 'Halidom community', description: 'Directly next door to Halidom Eatery and the Halidom Nature Walking Trail, with Halidom Fitness arriving in 2028.' },
            { icon: 'Clock', title: '24/7 smart-lock entry', description: 'Smart-lock building and suite access with onsite security for early starts and late appointments.' },
          ],
          nearby: [
            { name: 'Halidom Eatery', detail: 'Next door' },
            { name: 'Halidom Nature Walking Trail', detail: 'Adjacent' },
            { name: 'Halidom Fitness', detail: 'Coming 2028' },
            { name: 'I-20 & East Atlanta Village', detail: '3–5 min drive' },
          ],
        }, { theme: 'ivory', anchor: 'location' }),
        section('faq', {
          eyebrow: 'FAQ',
          heading: 'Questions, answered.',
          intro: "Don't see yours? Reach out to hello@shearchemistry.com—we'd love to hear from you.",
          items: [
            { category: 'Timeline', question: 'When is Shear Chemistry Salon Suites opening?', answer: 'We are targeting a **Spring 2027** grand opening at 1341 Moreland Avenue SE, Suite 201. Founding Members on our VIP Waitlist will be invited for private walkthroughs prior to opening.' },
            { category: 'Membership', question: 'What is included with my suite membership?', answer: 'All utilities, business-grade high-speed Wi-Fi, 24/7 smart-lock building and suite access, complimentary washer and dryer, and listing on our lobby digital directory kiosk and website directory.' },
            { category: 'Customization', question: 'Can I customize and decorate my suite?', answer: 'Yes! Every suite includes core turnkey furnishings upon request (styling chair, mirror, and cabinetry), and you are encouraged to customize, add wall decor, and style your studio to reflect your personal brand.' },
            { category: 'Licensing & Insurance', question: 'What licenses and insurance are required?', answer: 'All beauty professionals must hold an active State of Georgia professional license for their specialty (cosmetology, barbering, esthetics, etc.), Active Georgia State Board Salon/Shop license registered to their dedicated space at Shear Chemistry, and carry General & Professional Liability Insurance naming **Shear Chemistry LLC** as an Additional Insured.' },
            { category: 'Leasing', question: 'How do I reserve a specific suite on the floor plan or request leasing details?', answer: 'Join our Founding Member VIP Waitlist on this page. As we hit our construction milestones, waitlist members will receive private leasing details and select their preferred Single Element, Hydro Element, or Compound suite in order of inquiry before leasing opens to the public.' },
          ],
        }, { theme: 'light', anchor: 'faq' }),
      ],
    },
    {
      slug: 'find-a-pro',
      title: 'Find a Beauty Pro',
      availability: 'phase2',
      seoTitle: 'Find a Beauty Pro — Bonded by Craft',
      seoDescription: 'Book directly with Southeast Atlanta’s premier independent beauty professionals at Shear Chemistry Salon Suites on Moreland Ave SE.',
      sections: [
        section('pageHeader', { eyebrow: 'Bonded by Craft', heading: 'Find a Beauty Pro — Bonded by Craft', intro: 'Book directly with Southeast Atlanta’s premier independent beauty professionals.', background: null }, { theme: 'dark' }),
        section('directory', { eyebrow: '', heading: '', intro: '', emptyMessage: 'Our pros are moving in. Check back soon.' }, { theme: 'ivory' }),
      ],
    },
    {
      slug: 'book-a-tour',
      title: 'Test the Chemistry',
      availability: 'phase2',
      seoTitle: 'Test the Chemistry: Book a Private Suite Tour',
      seoDescription: 'Private 30-Minute Suite Walkthrough — Tour available suites, explore the facility, and review Founding Member leasing terms in person at 1341 Moreland Ave SE.',
      sections: [
        section('pageHeader', { eyebrow: 'Test the Chemistry', heading: 'Test the Chemistry', intro: 'Private 30-Minute Suite Walkthrough — Tour available suites, explore the facility, and review Founding Member leasing terms in person at 1341 Moreland Ave SE.', background: hero.ref() }, { theme: 'dark' }),
        section('tourBooking', {
          eyebrow: 'Private Walkthrough',
          heading: 'Choose your time.',
          intro: 'Tours last 30 minutes. See Single Element, Hydro Element, and Compound suites in person.',
          image: suitesImg.doubleDry.ref(),
          expectations: ['Tour available suites in person', 'See The Shampoo Lab & laundry room', 'Review Founding Member leasing terms', 'Reserve your suite on the spot'],
          successTitle: 'Your tour is requested.',
          successMessage: 'We sent a confirmation to your email and will confirm your appointment shortly.',
        }, { theme: 'light', anchor: 'book' }),
      ],
    },
    {
      slug: 'privacy-policy',
      title: 'Privacy Policy',
      seoTitle: 'Privacy Policy',
      seoDescription: 'How Shear Chemistry Salon Suites collects and uses your information.',
      sections: [
        section('richText', {
          heading: 'Privacy Policy',
          body: "We collect the details you share through our forms (such as your name, email, phone number and suite preferences) only to respond to your inquiry, share leasing updates and schedule tours.\n\n### What we never do\n- Sell your information\n- Share it with third parties for marketing\n\n### Contact\nQuestions? Email [hello@shearchemistry.com](mailto:hello@shearchemistry.com).\n\n*Sample text. Replace with your final policy.*",
        }, { theme: 'ivory' }),
      ],
    },
  ];
  for (const [i, p] of pages.entries()) {
    await db.orm.pages.create({
      slug: p.slug,
      title: p.title,
      status: 'published',
      availability: ('availability' in p ? p.availability : 'all') as string,
      sections: JSON.parse(JSON.stringify(p.sections)),
      seoTitle: p.seoTitle,
      seoDescription: p.seoDescription,
      ogImage: null,
      noIndex: p.slug === 'privacy-policy',
      order: i + 1,
    });
  }

  /* ----------------------------- Collections ----------------------------- */
  const milestones = [
    { title: 'Architectural Plans & Prep', dateLabel: 'Phase 1', status: 'completed', caption: 'Finalizing layouts for suites, plumbing and engineering.', gallery: [build.blueprint.ref(), mood.ref()] },
    { title: 'Framing, Electrical & Plumbing Rough-In', dateLabel: 'Phase 2', status: 'in-progress', caption: 'Shaping each Single Element, Hydro Element, Compound suite, and The Shampoo Lab.', gallery: [build.framing.ref(), build.plumbing.ref()] },
    { title: 'Custom Finishes, Cabinetry & Smart Locks', dateLabel: 'Phase 3', status: 'upcoming', caption: 'Installing black-and-gold architectural details, cabinetry, mirrors, and 24/7 smart-lock security.', gallery: [build.finishes.ref(), build.smartlock.ref()] },
    { title: 'Final Reveal & Spring 2027 Grand Opening', dateLabel: 'Phase 4', status: 'upcoming', caption: 'Private Founding Member walkthroughs, move-in week, and ribbon cutting.', gallery: [build.reveal.ref()] },
  ];
  for (const [i, m] of milestones.entries()) await db.orm.milestones.create({ ...m, order: i + 1 });

  const suites = [
    { name: 'Single Dry Suite', size: 'single', wetDry: 'dry', count: 8, available: 8, sqft: '≈ 110 sq ft', priceLabel: 'Pricing disclosed during tour', summary: 'A private studio for lash, brow, esthetics, nail and cut-focused pros.', description: 'Uses the shared Wash & Dry Lounge for shampoo services.', features: ['Hydraulic styling chair', 'Full-length mirror', 'Built-in cabinetry', 'Dedicated outlets & lighting'], image: suitesImg.singleDry.ref() },
    { name: 'Single Wet Suite', size: 'single', wetDry: 'wet', count: 6, available: 6, sqft: '≈ 120 sq ft', priceLabel: 'Pricing disclosed during tour', summary: 'Everything a stylist or colorist needs, including a private shampoo bowl.', description: 'Ideal for color and full-service hair pros who want every step in one room.', features: ['Private shampoo bowl', 'Hydraulic styling chair', 'Full-length mirror', 'Built-in cabinetry'], image: suitesImg.singleWet.ref() },
    { name: 'Double Dry Suite', size: 'double', wetDry: 'dry', count: 3, available: 3, sqft: '≈ 200 sq ft', priceLabel: 'Pricing disclosed during tour', summary: 'Room for two stations, a treatment bed, or a growing team.', description: 'Perfect for partners, esthetician + lash combos, or a chair plus retail.', features: ['Two styling stations', 'Space for a treatment bed', 'Extra storage', 'Retail display wall'], image: suitesImg.doubleDry.ref() },
    { name: 'Double Wet Suite', size: 'double', wetDry: 'wet', count: 3, available: 3, sqft: '≈ 220 sq ft', priceLabel: 'Pricing disclosed during tour', summary: 'Our largest suite, with a private shampoo bowl and two stations.', description: 'Built for busy colorists and duos who want a full salon experience.', features: ['Private shampoo bowl', 'Two styling stations', 'Extra storage', 'Retail display wall'], image: suitesImg.doubleWet.ref() },
  ];
  for (const [i, s] of suites.entries()) await db.orm.suites.create({ ...s, gallery: [], published: true, order: i + 1 });

  const members = [
    { name: 'Jasmine Carter', businessName: 'Coil & Crown Studio', suiteNumber: '03', specialty: 'Hair', services: ['Silk Press', 'Natural Color', 'Protective Styles', 'Trim & Scalp Care'], phone: '(404) 555-0103', email: 'jasmine@coilandcrown.example', bio: 'Natural hair specialist focused on healthy silk presses, color and protective styles.', instagram: 'coilandcrown.atl', bookingUrl: 'https://glossgenius.com', featured: true },
    { name: 'Marcus Reed', businessName: 'Reed Cuts', suiteNumber: '07', specialty: 'Barbering', services: ['Skin Fades', 'Beard Sculpting', 'Hot Towel Shave', 'Lineups'], phone: '(404) 555-0107', email: 'marcus@reedcuts.example', bio: 'Precision fades, beard sculpting and hot towel shaves in a laid-back suite.', instagram: 'reedcuts', bookingUrl: 'https://booksy.com', featured: false },
    { name: 'Ava Nguyen', businessName: 'Lash Lab ATL', suiteNumber: '12', specialty: 'Lashes', services: ['Classic Lash Sets', 'Hybrid Extensions', 'Volume Lashes', 'Lash Lift & Tint'], phone: '(404) 555-0112', email: 'ava@lashlabatl.example', bio: 'Classic, hybrid and volume lash extensions with a focus on lash health.', instagram: 'lashlab.atl', bookingUrl: 'https://vagaro.com', featured: false },
    { name: 'Simone Brooks', businessName: 'Glow Theory Skin', suiteNumber: '15', specialty: 'Esthetics', services: ['Custom Facials', 'Dermaplaning', 'Chemical Peels', 'Brow Design'], phone: '(404) 555-0115', email: 'simone@glowtheory.example', bio: 'Licensed esthetician offering custom facials, dermaplaning and brow design.', instagram: 'glowtheoryskin', bookingUrl: 'https://squareup.com', featured: true },
    { name: 'Elena Torres', businessName: 'Polished by Elena', suiteNumber: '16', specialty: 'Nails', services: ['Structured Gel Manicure', 'Builder Gel Overlay', 'Minimalist Nail Art'], phone: '(404) 555-0116', email: 'elena@polishedbyelena.example', bio: 'Structured gel manicures and minimalist nail art.', instagram: 'polishedbyelena', bookingUrl: 'https://glossgenius.com', featured: false },
    { name: 'Dana Wells', businessName: 'Still Point Wellness', suiteNumber: '19', specialty: 'Wellness', services: ['Deep Tissue Massage', 'Lymphatic Drainage', 'Trigger Point Therapy'], phone: '(404) 555-0119', email: 'dana@stillpoint.example', bio: 'Licensed massage therapist specializing in deep tissue and lymphatic drainage.', instagram: 'stillpoint.wellness', bookingUrl: 'https://vagaro.com', featured: false },
  ];
  for (const [i, m] of members.entries()) await db.orm.members.create({ ...m, headshot: heads[i].ref(`Headshot of ${m.name} of ${m.businessName}`), published: true, order: i + 1 });

  const leads = [
    ['Tiana Morris', '404-555-0181', 'tiana.morris@example.com', 'Hair Stylist', 'Single', 'Wet (with shampoo bowl)', 'May 2027 (Grand Opening)', 'Currently booth renting in Decatur, ready for my own space!', 'new'],
    ['Andre Lewis', '678-555-0122', 'andre.lewis@example.com', 'Barber', 'Single', 'Dry', 'May 2027 (Grand Opening)', '', 'contacted'],
    ['Kayla Simmons', '470-555-0199', 'kayla.s@example.com', 'Lash Artist', 'Single', 'Dry', 'Summer 2027', 'Would love a suite near the front.', 'new'],
    ['Brianna & Nia Hall', '404-555-0110', 'hallsisters@example.com', 'Colorist', 'Double', 'Wet (with shampoo bowl)', 'May 2027 (Grand Opening)', 'Two colorists looking to share a double suite.', 'toured'],
    ['Priya Desai', '770-555-0147', 'priya.desai@example.com', 'Esthetician', 'Single', 'Dry', 'Fall 2027', '', 'new'],
    ['Chris Johnson', '404-555-0163', 'chris.j@example.com', 'Massage / Wellness', 'Double', 'Dry', 'Just exploring', 'Need room for a massage table.', 'archived'],
    ['Lauren Kim', '678-555-0175', 'lauren.kim@example.com', 'Nail Technician', 'Single', 'Not sure yet', 'Summer 2027', '', 'signed'],
    ['Jordan Price', '470-555-0138', 'jordan.price@example.com', 'Brow Artist', 'Not sure yet', 'Dry', 'May 2027 (Grand Opening)', '', 'new'],
  ];
  // Sample inquiries only go into an empty inbox, so real leads never get mixed with fake ones.
  const seedLeads = !(await db.orm.leads.select('id').first());
  if (seedLeads) {
    for (const [name, phone, email, specialty, suiteSize, suiteType, moveIn, message, status] of leads) {
      await db.orm.leads.create({ name, phone, email, specialty, suiteSize, suiteType, moveIn, message, status, notes: '', emailStatus: 'sent' });
    }
  }

  const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
  const seedBookings = !(await db.orm.bookings.select('id').first());
  if (seedBookings) await db.orm.bookings.create({ name: 'Tiana Morris', email: 'tiana.morris@example.com', phone: '404-555-0181', specialty: 'Hair Stylist', date: inDays(5), time: '11:00', notes: 'Interested in a wet suite.', status: 'confirmed', emailStatus: 'sent' });
  if (seedBookings) await db.orm.bookings.create({ name: 'Priya Desai', email: 'priya.desai@example.com', phone: '770-555-0147', specialty: 'Esthetician', date: inDays(8), time: '14:00', notes: '', status: 'pending', emailStatus: 'sent' });

  const seedQr = !(await db.orm.qr_links.where({ slug: 'window' }).first());
  if (seedQr) {
    await db.orm.qr_links.create({
      slug: 'window',
      name: 'Window Signage (Pre-Leasing)',
      destination: '/',
      utmSource: 'window_signage',
      utmMedium: 'qr_code',
      utmCampaign: 'pre_leasing',
      utmContent: 'coming_soon_window',
      active: true,
      scanCount: 0,
    });
  }

  console.log(`Seeded ${pages.length} pages, ${milestones.length} milestones, ${suites.length} suite types, ${members.length} pros, ${seedLeads ? leads.length : 0} sample leads and ${seedBookings ? 2 : 0} sample bookings.`);
}

main()
  .then(() => closeDb())
  .catch(async (err) => {
    console.error(err);
    await closeDb();
    process.exit(1);
  });

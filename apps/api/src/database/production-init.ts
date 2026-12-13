import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import type Database from 'better-sqlite3';
import type { EventCategory } from '../modules/events/events.types.js';

const EVENT_CATEGORIES: EventCategory[] = [
  'CONCERT',
  'CONFERENCE',
  'SPORTS',
  'THEATRE',
  'WORKSHOP',
  'FESTIVAL',
];

interface DemoEvent {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  description: string;
  eventDate: string;
  ticketPrice: number;
  availableSeats: number;
}

function daysFromNowIstIso(days: number, hourIst: number, minuteIst = 0): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  // IST is UTC+05:30 (330 minutes ahead of UTC)
  const utcMinutes = hourIst * 60 + minuteIst - 330;
  date.setUTCHours(0, utcMinutes, 0, 0);
  return date.toISOString();
}

function generateEvents(): DemoEvent[] {
  const events: DemoEvent[] = [];

  // CONCERT events
  events.push(
    {
      id: crypto.randomUUID(),
      eventCode: 'CON-2026-INDIE',
      name: 'Greenhouse Sessions: Indie Acoustic Night',
      venue: 'Botanical Amphitheatre, Bengaluru',
      category: 'CONCERT',
      description:
        'An intimate open-air evening of stripped-back acoustic sets under the conservatory canopy.',
      eventDate: daysFromNowIstIso(7, 19, 0),
      ticketPrice: 79900,
      availableSeats: 120,
    },
    {
      id: crypto.randomUUID(),
      eventCode: 'CON-2026-SYMPH',
      name: 'Monsoon Symphony: Chamber Orchestra',
      venue: 'National Centre for Performing Arts, Mumbai',
      category: 'CONCERT',
      description: 'A curated evening of baroque and contemporary chamber music in the monsoon season.',
      eventDate: daysFromNowIstIso(14, 19, 30),
      ticketPrice: 125000,
      availableSeats: 80,
    },
    {
      id: crypto.randomUUID(),
      eventCode: 'CON-2026-FUSION',
      name: 'Raga Rock Fusion Festival',
      venue: 'Phoenix Marketcity Courtyard, Chennai',
      category: 'CONCERT',
      description:
        'Traditional Carnatic ragas meet progressive rock in this genre-defying collaboration.',
      eventDate: daysFromNowIstIso(25, 18, 0),
      ticketPrice: 149900,
      availableSeats: 200,
    },
    {
      id: crypto.randomUUID(),
      eventCode: 'CON-2026-JAZZ',
      name: 'Blue Note Jazz Collective Live',
      venue: 'The Piano Man Jazz Club, Gurugram',
      category: 'CONCERT',
      description:
        'India\'s premier jazz ensemble performing standards and original compositions.',
      eventDate: daysFromNowIstIso(32, 20, 0),
      ticketPrice: 95000,
      availableSeats: 60,
    },
    {
      id: crypto.randomUUID(),
      eventCode: 'CON-2026-SUFIF',
      name: 'Sufi Soul: Qawwali Night',
      venue: 'Hauz Khas Amphitheatre, New Delhi',
      category: 'CONCERT',
      description: 'An evening of devotional Sufi music under the stars at the historic monument complex.',
      eventDate: daysFromNowIstIso(41, 19, 0),
      ticketPrice: 89900,
      availableSeats: 150,
    },
  );

  // CONFERENCE events
  events.push(
    {
      id: crypto.randomUUID(),
      eventCode: 'CONF-2026-CRAFT',
      name: 'Software Craftspersonship Summit',
      venue: 'Civic Convention Hall, Pune',
      category: 'CONFERENCE',
      description:
        'Full-day practitioner conference on TDD, evolutionary architecture, and sustainable delivery.',
      eventDate: daysFromNowIstIso(14, 10, 0),
      ticketPrice: 249900,
      availableSeats: 85,
    },
    {
      id: crypto.randomUUID(),
      eventCode: 'CONF-2026-DEVOPS',
      name: 'DevOps Days India: Platform Engineering',
      venue: 'Hyderabad International Convention Centre',
      category: 'CONFERENCE',
      description:
        'Two days of talks and workshops on platform engineering, observability, and developer experience.',
      eventDate: daysFromNowIstIso(28, 9, 0),
      ticketPrice: 199900,
      availableSeats: 120,
    },
    {
      id: crypto.randomUUID(),
      eventCode: 'CONF-2026-AI',
      name: 'Applied AI for Product Teams',
      venue: 'Bangalore International Centre',
      category: 'CONFERENCE',
      description:
        'Practical conference on integrating LLMs, RAG, and agentic workflows into production products.',
      eventDate: daysFromNowIstIso(45, 10, 0),
      ticketPrice: 299900,
      availableSeats: 100,
    },
    {
      id: crypto.randomUUID(),
      eventCode: 'CONF-2026-SEC',
      name: 'OWASP India AppSec Conference',
      venue: 'IIT Madras Research Park, Chennai',
      category: 'CONFERENCE',
      description:
        'Community-driven application security conference with hands-on labs and CTF.',
      eventDate: daysFromNowIstIso(55, 9, 30),
      ticketPrice: 89900,
      availableSeats: 200,
    },
  );

  // THEATRE events
  events.push(
    {
      id: crypto.randomUUID(),
      eventCode: 'THE-2026-GLASS',
      name: 'The Glass Conservatory',
      venue: 'National Repertory Theatre, Mumbai',
      category: 'THEATRE',
      description:
        'A contemporary two-act drama exploring memory, architecture, and family resilience.',
      eventDate: daysFromNowIstIso(21, 19, 30),
      ticketPrice: 95000,
      availableSeats: 48,
    },
    {
      id: crypto.randomUUID(),
      eventCode: 'THE-2026-MIDSUM',
      name: 'A Midsummer Night\'s Dream',
      venue: 'Prithvi Theatre, Mumbai',
      category: 'THEATRE',
      description:
        'Shakespeare\'s beloved comedy reimagined with live folk music and contemporary choreography.',
      eventDate: daysFromNowIstIso(30, 19, 0),
      ticketPrice: 75000,
      availableSeats: 0, // Sold out
    },
    {
      id: crypto.randomUUID(),
      eventCode: 'THE-2026-KAMALA',
      name: 'Kamala: The Solo Performance',
      venue: 'Rangashankara, Bengaluru',
      category: 'THEATRE',
      description:
        'Award-winning solo performance exploring identity, migration, and belonging through movement.',
      eventDate: daysFromNowIstIso(38, 19, 30),
      ticketPrice: 65000,
      availableSeats: 90,
    },
    {
      id: crypto.randomUUID(),
      eventCode: 'THE-2026-KATHAK',
      name: 'Kathak Rhythms: Classical Dance Drama',
      venue: 'Siri Fort Auditorium, New Delhi',
      category: 'THEATRE',
      description:
        'Traditional Kathak storytelling through intricate footwork and expressive abhinaya.',
      eventDate: daysFromNowIstIso(50, 18, 30),
      ticketPrice: 85000,
      availableSeats: 120,
    },
  );

  // SPORTS events
  events.push(
    {
      id: crypto.randomUUID(),
      eventCode: 'SPT-2026-METRO',
      name: 'Metro Half Marathon & Track Finals',
      venue: 'Central Athletics Stadium, Hyderabad',
      category: 'SPORTS',
      description: 'Morning 10K and 5K track finals featuring regional club relays.',
      eventDate: daysFromNowIstIso(28, 6, 30),
      ticketPrice: 60000,
      availableSeats: 250,
    },
    {
      id: crypto.randomUUID(),
      eventCode: 'SPT-2026-TENNIS',
      name: 'Indian Open Tennis Championship',
      venue: 'SDAT Tennis Stadium, Chennai',
      category: 'SPORTS',
      description: 'ATP 250 tournament with top-100 players competing on hard courts.',
      eventDate: daysFromNowIstIso(42, 11, 0),
      ticketPrice: 189900,
      availableSeats: 150,
    },
    {
      id: crypto.randomUUID(),
      eventCode: 'SPT-2026-BADM',
      name: 'National Badminton League Finals',
      venue: 'Gachibowli Indoor Stadium, Hyderabad',
      category: 'SPORTS',
      description: 'Season finale featuring the top 8 franchises in a knockout format.',
      eventDate: daysFromNowIstIso(58, 18, 0),
      ticketPrice: 120000,
      availableSeats: 0, // Sold out
    },
    {
      id: crypto.randomUUID(),
      eventCode: 'SPT-2026-SWIM',
      name: 'National Aquatics Championship',
      venue: 'Dr. SPM Swimming Complex, New Delhi',
      category: 'SPORTS',
      description: 'Three-day swimming meet with Olympic qualification trials.',
      eventDate: daysFromNowIstIso(65, 9, 0),
      ticketPrice: 45000,
      availableSeats: 300,
    },
  );

  // WORKSHOP events
  events.push(
    {
      id: crypto.randomUUID(),
      eventCode: 'WKS-2026-CERAM',
      name: 'Wheel-Thrown Stoneware Intensive',
      venue: 'Kiln & Courtyard Studio, Ahmedabad',
      category: 'WORKSHOP',
      description:
        'Hands-on weekend studio workshop covering centering, trimming, and matte mineral glazes.',
      eventDate: daysFromNowIstIso(10, 11, 0),
      ticketPrice: 149900,
      availableSeats: 0, // Sold out
    },
    {
      id: crypto.randomUUID(),
      eventCode: 'WKS-2026-PHOTO',
      name: 'Analog Photography: Darkroom Fundamentals',
      venue: 'The Film Collective Studio, Goa',
      category: 'WORKSHOP',
      description:
        'Three-day immersive workshop on 35mm film processing, contact printing, and darkroom techniques.',
      eventDate: daysFromNowIstIso(18, 10, 0),
      ticketPrice: 189900,
      availableSeats: 12,
    },
    {
      id: crypto.randomUUID(),
      eventCode: 'WKS-2026-WRITING',
      name: 'Creative Writing Retreat: Short Fiction',
      venue: 'Sangam House Residency, Nrityagram, Bengaluru',
      category: 'WORKSHOP',
      description:
        'Five-day residential workshop with published authors focusing on craft, voice, and revision.',
      eventDate: daysFromNowIstIso(35, 10, 0),
      ticketPrice: 349900,
      availableSeats: 15,
    },
    {
      id: crypto.randomUUID(),
      eventCode: 'WKS-2026-COOK',
      name: 'Regional Indian Cuisine: Coastal Flavours',
      venue: 'The Culinary Studio, Kochi',
      category: 'WORKSHOP',
      description:
        'Hands-on cooking workshop exploring Kerala, Konkan, and Chettinad coastal traditions.',
      eventDate: daysFromNowIstIso(48, 11, 0),
      ticketPrice: 129900,
      availableSeats: 20,
    },
    {
      id: crypto.randomUUID(),
      eventCode: 'WKS-2026-WOOD',
      name: 'Japanese Joinery: Hand-Tool Woodworking',
      venue: 'Makerspace Alipore, Kolkata',
      category: 'WORKSHOP',
      description:
        'Weekend intensive on traditional Japanese joinery techniques using only hand tools.',
      eventDate: daysFromNowIstIso(60, 10, 0),
      ticketPrice: 219900,
      availableSeats: 8,
    },
  );

  // FESTIVAL events
  events.push(
    {
      id: crypto.randomUUID(),
      eventCode: 'FST-2026-HARV',
      name: 'Autumn Jazz & Harvest Courtyard',
      venue: 'Old Mill Grounds, Kochi',
      category: 'FESTIVAL',
      description:
        'Two stages of modern jazz quartets paired with regional roasters and culinary makers.',
      eventDate: daysFromNowIstIso(35, 17, 0),
      ticketPrice: 189900,
      availableSeats: 160,
    },
    {
      id: crypto.randomUUID(),
      eventCode: 'FST-2026-LIT',
      name: 'Deccan Literature Festival',
      venue: 'Hyderabad Public Gardens',
      category: 'FESTIVAL',
      description:
        'Three-day literary festival with author readings, panel discussions, and book marketplace.',
      eventDate: daysFromNowIstIso(52, 10, 0),
      ticketPrice: 0, // Free entry
      availableSeats: 500,
    },
    {
      id: crypto.randomUUID(),
      eventCode: 'FST-2026-FILM',
      name: 'Independent Film Festival India',
      venue: 'National Film Archive, Pune',
      category: 'FESTIVAL',
      description:
        'Week-long showcase of independent Indian and international cinema with filmmaker Q&As.',
      eventDate: daysFromNowIstIso(68, 14, 0),
      ticketPrice: 249900,
      availableSeats: 180,
    },
    {
      id: crypto.randomUUID(),
      eventCode: 'FST-2026-FOOD',
      name: 'Street Food Festival: North East Flavours',
      venue: 'Jawaharlal Nehru Stadium, New Delhi',
      category: 'FESTIVAL',
      description:
        'Two-day celebration of North Eastern Indian cuisine with 40+ food stalls and cultural performances.',
      eventDate: daysFromNowIstIso(75, 12, 0),
      ticketPrice: 49900,
      availableSeats: 400,
    },
    {
      id: crypto.randomUUID(),
      eventCode: 'FST-2026-DESIGN',
      name: 'India Design Week: Craft Futures',
      venue: 'Kala Ghoda Art District, Mumbai',
      category: 'FESTIVAL',
      description:
        'Multi-venue festival exploring contemporary design rooted in traditional craft practices.',
      eventDate: daysFromNowIstIso(85, 11, 0),
      ticketPrice: 179900,
      availableSeats: 220,
    },
  );

  // Additional CONCERT events
  events.push(
    {
      id: crypto.randomUUID(),
      eventCode: 'CON-2026-CLASSICAL',
      name: 'Morning Ragas: Hindustani Classical',
      venue: 'Sangeet Natak Akademi, New Delhi',
      category: 'CONCERT',
      description: 'Dawn concert featuring senior vocalists in the traditional morning raga format.',
      eventDate: daysFromNowIstIso(12, 7, 0),
      ticketPrice: 55000,
      availableSeats: 100,
    },
    {
      id: crypto.randomUUID(),
      eventCode: 'CON-2026-ELECTRONIC',
      name: 'Synthwave Sunset: Electronic Music Fest',
      venue: 'Leh Palace Grounds, Ladakh',
      category: 'CONCERT',
      description: 'High-altitude electronic music festival with modular synth artists from across Asia.',
      eventDate: daysFromNowIstIso(55, 16, 0),
      ticketPrice: 199900,
      availableSeats: 250,
    },
    {
      id: crypto.randomUUID(),
      eventCode: 'CON-2026-FOLK',
      name: 'Rajasthani Folk: Manganiyar & Langa',
      venue: 'Mehrangarh Fort, Jodhpur',
      category: 'CONCERT',
      description:
        'Traditional folk musicians of the Thar Desert performing in the majestic fort courtyard.',
      eventDate: daysFromNowIstIso(70, 19, 0),
      ticketPrice: 129900,
      availableSeats: 180,
    },
  );

  // Additional THEATRE event
  events.push({
    id: crypto.randomUUID(),
    eventCode: 'THE-2026-PUPPET',
    name: 'Shadow Puppetry: Ramayana Retold',
    venue: 'DakshinaChitra Heritage Museum, Chennai',
    category: 'THEATRE',
    description:
      'Traditional Tholu Bommalata shadow puppetry depicting the Ramayana with live percussion.',
    eventDate: daysFromNowIstIso(77, 18, 0),
    ticketPrice: 69900,
    availableSeats: 80,
  });

  // Additional WORKSHOP
  events.push({
    id: crypto.randomUUID(),
    eventCode: 'WKS-2026-TEXTILE',
    name: 'Block Printing: Ajrakh & Bagru Traditions',
    venue: 'Khamir Craft Resource Centre, Bhuj',
    category: 'WORKSHOP',
    description:
      'Residential workshop learning natural dye block printing from master artisans of Kutch.',
    eventDate: daysFromNowIstIso(82, 10, 0),
    ticketPrice: 279900,
    availableSeats: 10,
  });

  return events;
}

export async function initializeProductionData(
  db: Database.Database,
  env: { SEED_DEMO_DATA: boolean; ADMIN_EMAIL?: string; ADMIN_PASSWORD?: string },
): Promise<void> {
  if (!env.SEED_DEMO_DATA) {
    console.log('Production demo data initialization disabled (SEED_DEMO_DATA=false).');
    return;
  }

  console.log('Initializing production demo data...');
  const now = new Date().toISOString();

  const events = generateEvents();
  const upsertEvent = db.prepare(`
    INSERT INTO events (
      id, event_code, name, venue, category, description,
      event_date, ticket_price, available_seats, deleted_at, created_at, updated_at
    ) VALUES (
      @id, @eventCode, @name, @venue, @category, @description,
      @eventDate, @ticketPrice, @availableSeats, NULL, @now, @now
    )
    ON CONFLICT(event_code) DO NOTHING
  `);

  const seedEventsTx = db.transaction(() => {
    for (const event of events) {
      upsertEvent.run({ ...event, now });
    }
  });

  // Use `now` in transaction to avoid lint false positive
  void now;
  seedEventsTx();
  console.log(`Seeded ${events.length} demo events across ${EVENT_CATEGORIES.length} categories (idempotent).`);

  // Provision admin user if credentials provided
  if (env.ADMIN_EMAIL && env.ADMIN_PASSWORD) {
    const existingAdmin = db
      .prepare('SELECT id FROM users WHERE email = ?')
      .get(env.ADMIN_EMAIL) as { id: string } | undefined;

    if (existingAdmin) {
      console.log(`Admin user already exists: ${env.ADMIN_EMAIL}`);
    } else {
      const adminId = crypto.randomUUID();
      const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 10);
      db.prepare(`
        INSERT INTO users (id, name, email, password_hash, role, created_at, updated_at)
        VALUES (?, ?, ?, ?, 'ADMIN', ?, ?)
      `).run(adminId, 'Administrator', env.ADMIN_EMAIL, passwordHash, now, now);
      console.log(`Provisioned admin user: ${env.ADMIN_EMAIL}`);
    }
  } else {
    console.log('Admin provisioning skipped (ADMIN_EMAIL/ADMIN_PASSWORD not configured).');
  }

  console.log('Production demo data initialization completed.');
}
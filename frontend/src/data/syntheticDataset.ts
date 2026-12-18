import type {
  ActivityEntry,
  AgeCategory,
  ConflictPair,
  FamilyGroup,
  Guest,
  GuestCategory,
  ScenarioId,
  SeatingAssignment,
  VenueFeature,
  VenueLayout,
  VenueTable,
  WeddingEvent,
} from '@/types';

const FIRST_NAMES_MALE = [
  'Aarav', 'Vivaan', 'Aditya', 'Vihaan', 'Arjun', 'Reyansh', 'Kabir', 'Rohan',
  'Siddharth', 'Karan', 'Vikram', 'Nikhil', 'Pranav', 'Devansh', 'Harsh', 'Manish',
  'Rajesh', 'Suresh', 'Mahesh', 'Ramesh', 'Ashok', 'Dinesh', 'Sanjay', 'Vijay',
  'Anil', 'Prakash', 'Gaurav', 'Abhishek', 'Tarun', 'Deepak', 'Yash', 'Aryan',
  'Ishaan', 'Dhruv', 'Kunal', 'Varun', 'Nitin', 'Pankaj', 'Amit', 'Sumit',
];

const FIRST_NAMES_FEMALE = [
  'Meera', 'Ananya', 'Diya', 'Aadhya', 'Kavya', 'Saanvi', 'Ishita', 'Riya',
  'Priya', 'Neha', 'Pooja', 'Shreya', 'Nandini', 'Tanvi', 'Sneha', 'Anjali',
  'Sunita', 'Anita', 'Kavita', 'Geeta', 'Rekha', 'Seema', 'Meenakshi', 'Lakshmi',
  'Radha', 'Savitri', 'Kamala', 'Pushpa', 'Usha', 'Asha', 'Nisha', 'Swati',
  'Kritika', 'Aditi', 'Bhavna', 'Pallavi', 'Simran', 'Harshita', 'Komal', 'Divya',
];

const FAMILY_TEMPLATES: Array<{
  surname: string;
  side: 'Bride' | 'Groom' | 'Mutual';
  category: GuestCategory;
  count: number;
  elderlyCount: number;
  childCount: number;
  wheelchairCount: number;
  vipCount: number;
}> = [
  // Groom side & Bride side core families (first 41 families = 394 guests)
  { surname: 'Mehra', side: 'Bride', category: 'Bride Family', count: 10, elderlyCount: 2, childCount: 1, wheelchairCount: 1, vipCount: 4 },
  { surname: 'Singhania', side: 'Groom', category: 'Groom Family', count: 10, elderlyCount: 2, childCount: 1, wheelchairCount: 1, vipCount: 4 },
  { surname: 'Kapoor', side: 'Bride', category: 'Bride Family', count: 10, elderlyCount: 2, childCount: 2, wheelchairCount: 1, vipCount: 2 },
  { surname: 'Malhotra', side: 'Groom', category: 'Groom Family', count: 10, elderlyCount: 2, childCount: 1, wheelchairCount: 1, vipCount: 2 },
  { surname: 'Oberoi', side: 'Mutual', category: 'VIP', count: 10, elderlyCount: 2, childCount: 0, wheelchairCount: 1, vipCount: 6 },
  { surname: 'Khanna', side: 'Bride', category: 'Bride Family', count: 10, elderlyCount: 2, childCount: 2, wheelchairCount: 1, vipCount: 1 },
  { surname: 'Chopra', side: 'Groom', category: 'Groom Family', count: 10, elderlyCount: 2, childCount: 1, wheelchairCount: 1, vipCount: 1 },
  { surname: 'Bhatia', side: 'Bride', category: 'Bride Family', count: 10, elderlyCount: 2, childCount: 1, wheelchairCount: 1, vipCount: 0 },
  { surname: 'Arora', side: 'Groom', category: 'Groom Family', count: 10, elderlyCount: 2, childCount: 2, wheelchairCount: 1, vipCount: 0 },
  { surname: 'Verma', side: 'Bride', category: 'Bride Family', count: 10, elderlyCount: 2, childCount: 1, wheelchairCount: 1, vipCount: 0 },
  { surname: 'Sharma', side: 'Groom', category: 'Groom Family', count: 10, elderlyCount: 2, childCount: 1, wheelchairCount: 1, vipCount: 0 },
  { surname: 'Gupta', side: 'Bride', category: 'Bride Family', count: 10, elderlyCount: 2, childCount: 2, wheelchairCount: 1, vipCount: 0 },
  { surname: 'Agarwal', side: 'Groom', category: 'Groom Family', count: 10, elderlyCount: 2, childCount: 1, wheelchairCount: 1, vipCount: 0 },
  { surname: 'Joshi', side: 'Bride', category: 'Bride Family', count: 10, elderlyCount: 2, childCount: 1, wheelchairCount: 1, vipCount: 0 },
  { surname: 'Kulkarni', side: 'Groom', category: 'Groom Family', count: 10, elderlyCount: 1, childCount: 2, wheelchairCount: 1, vipCount: 0 },
  { surname: 'Iyer', side: 'Mutual', category: 'VIP', count: 10, elderlyCount: 2, childCount: 0, wheelchairCount: 1, vipCount: 4 },
  { surname: 'Nair', side: 'Mutual', category: 'Close Friends', count: 10, elderlyCount: 0, childCount: 2, wheelchairCount: 0, vipCount: 0 },
  { surname: 'Menon', side: 'Bride', category: 'Close Friends', count: 10, elderlyCount: 1, childCount: 1, wheelchairCount: 0, vipCount: 0 },
  { surname: 'Rao', side: 'Groom', category: 'Colleagues', count: 10, elderlyCount: 0, childCount: 1, wheelchairCount: 0, vipCount: 0 },
  { surname: 'Reddy', side: 'Mutual', category: 'VIP', count: 10, elderlyCount: 1, childCount: 1, wheelchairCount: 1, vipCount: 3 },
  { surname: 'Patel', side: 'Bride', category: 'Bride Family', count: 10, elderlyCount: 2, childCount: 2, wheelchairCount: 0, vipCount: 0 },
  { surname: 'Shah', side: 'Groom', category: 'Groom Family', count: 10, elderlyCount: 2, childCount: 1, wheelchairCount: 0, vipCount: 0 },
  { surname: 'Mehta', side: 'Bride', category: 'Bride Family', count: 10, elderlyCount: 1, childCount: 2, wheelchairCount: 0, vipCount: 0 },
  { surname: 'Bansal', side: 'Groom', category: 'Groom Family', count: 10, elderlyCount: 1, childCount: 1, wheelchairCount: 0, vipCount: 0 },
  { surname: 'Jain', side: 'Mutual', category: 'Colleagues', count: 10, elderlyCount: 1, childCount: 1, wheelchairCount: 0, vipCount: 0 },
  { surname: 'Sethi', side: 'Bride', category: 'Bride Family', count: 10, elderlyCount: 2, childCount: 1, wheelchairCount: 0, vipCount: 0 },
  { surname: 'Tandon', side: 'Groom', category: 'Groom Family', count: 10, elderlyCount: 1, childCount: 2, wheelchairCount: 0, vipCount: 0 },
  { surname: 'Chauhan', side: 'Bride', category: 'Close Friends', count: 10, elderlyCount: 0, childCount: 1, wheelchairCount: 0, vipCount: 0 },
  { surname: 'Rathore', side: 'Groom', category: 'VIP', count: 10, elderlyCount: 1, childCount: 1, wheelchairCount: 0, vipCount: 3 },
  { surname: 'Tiwari', side: 'Bride', category: 'Colleagues', count: 10, elderlyCount: 0, childCount: 1, wheelchairCount: 0, vipCount: 0 },
  { surname: 'Mishra', side: 'Groom', category: 'Groom Family', count: 10, elderlyCount: 1, childCount: 1, wheelchairCount: 0, vipCount: 0 },
  { surname: 'Saxena', side: 'Bride', category: 'Close Friends', count: 10, elderlyCount: 0, childCount: 1, wheelchairCount: 0, vipCount: 0 },
  { surname: 'Bhatnagar', side: 'Groom', category: 'Colleagues', count: 10, elderlyCount: 0, childCount: 0, wheelchairCount: 0, vipCount: 0 },
  { surname: 'Chatterjee', side: 'Mutual', category: 'VIP', count: 10, elderlyCount: 1, childCount: 0, wheelchairCount: 0, vipCount: 2 },
  { surname: 'Mukherjee', side: 'Bride', category: 'Colleagues', count: 10, elderlyCount: 0, childCount: 1, wheelchairCount: 0, vipCount: 0 },
  { surname: 'Banerjee', side: 'Groom', category: 'Close Friends', count: 10, elderlyCount: 0, childCount: 1, wheelchairCount: 0, vipCount: 0 },
  { surname: 'Sengupta', side: 'Mutual', category: 'Vendors & Dignitaries', count: 10, elderlyCount: 1, childCount: 0, wheelchairCount: 0, vipCount: 2 },
  { surname: 'Kaur', side: 'Bride', category: 'Bride Family', count: 8, elderlyCount: 1, childCount: 1, wheelchairCount: 0, vipCount: 0 },
  { surname: 'Gill', side: 'Groom', category: 'Close Friends', count: 8, elderlyCount: 0, childCount: 1, wheelchairCount: 0, vipCount: 0 },
  { surname: 'Dhillon', side: 'Mutual', category: 'Close Friends', count: 8, elderlyCount: 0, childCount: 0, wheelchairCount: 0, vipCount: 0 },
  // Pending family (6 guests -> 394 + 6 = 400!)
  { surname: 'Deshmukh', side: 'Bride', category: 'Bride Family', count: 6, elderlyCount: 1, childCount: 1, wheelchairCount: 1, vipCount: 0 },
];
// Sum check: 37*10 + 3*8 + 6 = 370 + 24 + 6 = 400 guests!

export const DEFAULT_EVENT_ID = 'evt-winter-royal-2026';

export function createDefaultEvents(): WeddingEvent[] {
  return [
    {
      id: DEFAULT_EVENT_ID,
      name: 'Royal Winter Wedding Reception',
      coupleTitle: 'Meera Mehra & Aarav Singhania',
      date: '2026-12-20',
      startTime: '19:30',
      venueName: 'The Taj Mahal Palace Courtyard & Crystal Ballroom',
      venueAddress: 'Apollo Bunder, Colaba, Mumbai 400001',
      eventType: 'Winter Reception',
      expectedGuestCount: 400,
      totalTables: 40,
      notes:
        'Outdoor-adjacent winter reception pavilion with radiant heaters near the mandap stage, dedicated wheelchair ramp aisles, and 40 round banquet tables (10 seats each).',
      status: 'Active',
      createdAt: '2026-10-12T09:00:00.000Z',
    },
    {
      id: 'evt-sangeet-gala-2026',
      name: 'Sangeet & Sufi Evening',
      coupleTitle: 'Meera Mehra & Aarav Singhania',
      date: '2026-12-19',
      startTime: '18:30',
      venueName: 'Taj Heritage Lawn',
      venueAddress: 'Apollo Bunder, Colaba, Mumbai 400001',
      eventType: 'Sangeet Gala',
      expectedGuestCount: 250,
      totalTables: 25,
      notes: 'Cocktail dinner & choreographed family performances.',
      status: 'Planning',
      createdAt: '2026-10-14T11:30:00.000Z',
    },
  ];
}

export function createDefaultVenueLayout(eventId = DEFAULT_EVENT_ID): VenueLayout {
  const tables: VenueTable[] = [];
  const cols = 8;
  const startX = 150;
  const startY = 230;
  const colSpacing = 148;
  const rowSpacing = 142;

  for (let i = 0; i < 40; i++) {
    const row = Math.floor(i / cols); // 0..4
    const col = i % cols; // 0..7
    const tableNumber = i + 1;

    // Row 0 & partial Row 1: Warm zone (near heaters & stage)
    const isWarm = row === 0 || (row === 1 && col < 4);
    // Center aisle columns (3, 4) & row 1 outer accessible bays
    const isAccessible =
      (row === 1 && (col === 2 || col === 3 || col === 4 || col === 5)) ||
      (row === 2 && (col === 3 || col === 4)) ||
      (row === 0 && (col === 1 || col === 6)) ||
      (row === 3 && (col === 3 || col === 4));
    // Row 4 outer columns: near courtyard exits -> cold draught zone
    const isColdDraught = row === 4 && (col <= 2 || col >= 5);
    const isVipPreferred = row === 0 && col >= 2 && col <= 5;

    let zone: VenueTable['zone'] = 'standard';
    if (isColdDraught) zone = 'cold';
    else if (isAccessible) zone = 'accessible';
    else if (isWarm) zone = 'warm';

    tables.push({
      id: `tbl-${tableNumber}`,
      eventId,
      name: `Table ${tableNumber}`,
      tableNumber,
      capacity: 10,
      x: startX + col * colSpacing,
      y: startY + row * rowSpacing,
      radius: 42,
      zone,
      isWarm,
      isAccessible,
      isColdDraught,
      isVipPreferred,
      locked: false,
    });
  }

  const features: VenueFeature[] = [
    {
      id: 'feat-stage',
      type: 'stage',
      label: 'Wedding Stage & Mandap',
      x: 420,
      y: 36,
      width: 500,
      height: 92,
    },
    {
      id: 'feat-warm-zone',
      type: 'warmZone',
      label: 'Radiant Warm Zone (Heated)',
      x: 78,
      y: 162,
      width: 1184,
      height: 150,
    },
    {
      id: 'feat-pathway',
      type: 'pathway',
      label: 'Wheelchair Accessible Aisle',
      x: 486,
      y: 155,
      width: 368,
      height: 675,
    },
    {
      id: 'feat-cold-left',
      type: 'coldZone',
      label: 'Courtyard Draught Zone',
      x: 78,
      y: 725,
      width: 410,
      height: 150,
    },
    {
      id: 'feat-cold-right',
      type: 'coldZone',
      label: 'Courtyard Draught Zone',
      x: 852,
      y: 725,
      width: 410,
      height: 150,
    },
    {
      id: 'feat-heater-1',
      type: 'heater',
      label: 'Patio Heater H1',
      x: 110,
      y: 180,
      radius: 18,
    },
    {
      id: 'feat-heater-2',
      type: 'heater',
      label: 'Patio Heater H2',
      x: 670,
      y: 168,
      radius: 18,
    },
    {
      id: 'feat-heater-3',
      type: 'heater',
      label: 'Patio Heater H3',
      x: 1230,
      y: 180,
      radius: 18,
    },
    {
      id: 'feat-heater-4',
      type: 'heater',
      label: 'Patio Heater H4',
      x: 375,
      y: 345,
      radius: 18,
    },
    {
      id: 'feat-entrance',
      type: 'entrance',
      label: 'Main Floral Entrance',
      x: 560,
      y: 880,
      width: 220,
      height: 48,
    },
    {
      id: 'feat-exit-left',
      type: 'exit',
      label: 'West Courtyard Exit',
      x: 72,
      y: 830,
      width: 140,
      height: 42,
    },
    {
      id: 'feat-exit-right',
      type: 'exit',
      label: 'East Courtyard Exit',
      x: 1128,
      y: 830,
      width: 140,
      height: 42,
    },
  ];

  return {
    eventId,
    canvasWidth: 1340,
    canvasHeight: 950,
    tables,
    features,
  };
}

export function createSyntheticDataset(eventId = DEFAULT_EVENT_ID): {
  families: FamilyGroup[];
  guests: Guest[];
  conflicts: ConflictPair[];
} {
  const families: FamilyGroup[] = [];
  const guests: Guest[] = [];
  let guestSerial = 1;

  FAMILY_TEMPLATES.forEach((tpl, famIdx) => {
    const familyId = `fam-${String(famIdx + 1).padStart(2, '0')}`;
    const familyName = `${tpl.surname} Family`;
    const isPendingFamily = tpl.surname === 'Deshmukh';

    families.push({
      id: familyId,
      eventId,
      name: familyName,
      side: tpl.side,
      prioritizeTogether: true,
      allowAdjacentSplit: true,
      notes: isPendingFamily
        ? 'Pending late confirmation (6 members) for winter hackathon RSVP demo.'
        : `${tpl.side} side group (${tpl.count} members).`,
    });

    const familyGuestIds: string[] = [];

    for (let m = 0; m < tpl.count; m++) {
      const isFemale = m % 2 === 1;
      const namePool = isFemale ? FIRST_NAMES_FEMALE : FIRST_NAMES_MALE;
      const firstName = namePool[(famIdx * 7 + m * 3) % namePool.length];
      const id = `gst-${String(guestSerial).padStart(3, '0')}`;
      const invitationCode = `SS-${2026}-${String(guestSerial).padStart(4, '0')}`;

      let ageCategory: AgeCategory = 'Adult';
      if (m < tpl.elderlyCount) ageCategory = 'Elderly';
      else if (m >= tpl.count - tpl.childCount) ageCategory = 'Child';

      const wheelchairRequired = m < tpl.wheelchairCount;
      const warmSeatingPreferred = ageCategory === 'Elderly' || wheelchairRequired;
      const isVip = m < tpl.vipCount || tpl.category === 'VIP';

      const guest: Guest = {
        id,
        eventId,
        invitationCode,
        fullName: `${firstName} ${tpl.surname}`,
        familyId,
        familyName,
        ageCategory,
        category: tpl.category,
        email: `${firstName.toLowerCase()}.${tpl.surname.toLowerCase()}${guestSerial}@example.in`,
        phone: `+91 98${String(10000000 + guestSerial * 137).slice(0, 8)}`,
        rsvpStatus: isPendingFamily ? 'Pending' : 'Confirmed',
        wheelchairRequired,
        warmSeatingPreferred,
        isVip,
        preferredCompanions: [],
        avoidGuestIds: [],
        specialNotes: wheelchairRequired
          ? 'Requires wheelchair-accessible pathway and step-free table bay.'
          : ageCategory === 'Elderly'
            ? 'Senior guest; prefers warm seating away from courtyard draughts.'
            : undefined,
        checkedIn: false,
      };

      guests.push(guest);
      familyGuestIds.push(id);
      guestSerial++;
    }

    // Add realistic preferred companion pairs inside each family (spouse/siblings)
    for (let k = 0; k + 1 < familyGuestIds.length; k += 2) {
      const a = guests.find((g) => g.id === familyGuestIds[k]);
      const b = guests.find((g) => g.id === familyGuestIds[k + 1]);
      if (a && b) {
        a.preferredCompanions.push(b.id);
        b.preferredCompanions.push(a.id);
      }
    }
  });

  // Deterministic mandatory conflict pairs between distinct families
  const conflictDefinitions: Array<[number, number, string]> = [
    [11, 21, 'Long-standing business dispute between Kapoor and Malhotra elders'],
    [31, 41, 'Separate seating requested between Verma and Oberoi branch'],
    [61, 71, 'Interpersonal disagreement — keep at separate tables'],
    [101, 111, 'Requested separation by family coordinator'],
    [141, 151, 'Prior property dispute — mandatory separation'],
    [181, 191, 'Former colleagues with strained relationship'],
    [221, 231, 'Family privacy request — keep at distinct tables'],
    [271, 281, 'Separate table required per planner notes'],
  ];

  const conflicts: ConflictPair[] = [];
  conflictDefinitions.forEach(([idxA, idxB, reason], idx) => {
    const gA = guests[idxA];
    const gB = guests[idxB];
    if (gA && gB && gA.familyId !== gB.familyId) {
      gA.avoidGuestIds.push(gB.id);
      gB.avoidGuestIds.push(gA.id);
      conflicts.push({
        id: `cnf-${idx + 1}`,
        eventId,
        guestAId: gA.id,
        guestBId: gB.id,
        reason,
        mandatory: true,
        createdAt: '2026-11-01T10:00:00.000Z',
      });
    }
  });

  return { families, guests, conflicts };
}

export function createInitialActivities(eventId = DEFAULT_EVENT_ID): ActivityEntry[] {
  return [
    {
      id: 'act-1',
      eventId,
      type: 'rsvp',
      title: '394 RSVPs Confirmed',
      description: '40 family groups confirmed; 6 guests in Deshmukh Family remain pending.',
      timestamp: '2026-12-18T06:15:00.000Z',
    },
    {
      id: 'act-2',
      eventId,
      type: 'conflict',
      title: '8 Mandatory Separation Constraints Loaded',
      description: 'Interpersonal conflict pairs registered as hard constraints.',
      timestamp: '2026-12-18T06:40:00.000Z',
    },
    {
      id: 'act-3',
      eventId,
      type: 'venue',
      title: 'Winter Pavilion Layout Verified',
      description: '40 banquet tables (400 seats) configured with radiant heaters & accessible bays.',
      timestamp: '2026-12-18T07:10:00.000Z',
    },
  ];
}

export function buildScenarioDataset(scenario: ScenarioId): {
  title: string;
  description: string;
  guests: Guest[];
  families: FamilyGroup[];
  venue: VenueLayout;
  conflicts: ConflictPair[];
  initialAssignments: Record<string, SeatingAssignment>;
} {
  const base = createSyntheticDataset(DEFAULT_EVENT_ID);
  const venue = createDefaultVenueLayout(DEFAULT_EVENT_ID);

  if (scenario === 'default') {
    return {
      title: 'Default Winter Wedding (400 Guests / 394 Confirmed)',
      description: 'Baseline hackathon dataset with 394 confirmed guests, 6 pending Deshmukh guests, and 400 total seats.',
      guests: base.guests,
      families: base.families,
      venue,
      conflicts: base.conflicts,
      initialAssignments: {},
    };
  }

  if (scenario === 'insufficient-capacity') {
    const extraGuests: Guest[] = Array.from({ length: 20 }, (_, i) => ({
      id: `gst-extra-${i + 1}`,
      eventId: DEFAULT_EVENT_ID,
      invitationCode: `SS-2026-9${String(i + 1).padStart(3, '0')}`,
      fullName: `Additional Guest ${i + 1}`,
      familyId: 'fam-01',
      familyName: 'Mehra Family',
      ageCategory: 'Adult',
      category: 'Bride Family',
      rsvpStatus: 'Confirmed',
      wheelchairRequired: false,
      warmSeatingPreferred: false,
      isVip: false,
      preferredCompanions: [],
      avoidGuestIds: [],
      checkedIn: false,
    }));
    const allConfirmed = base.guests.map((g) => ({ ...g, rsvpStatus: 'Confirmed' as const }));
    return {
      title: 'Insufficient Table Capacity (420 Confirmed / 400 Seats)',
      description: 'Tests graceful overflow handling: 400 seats filled validly and 20 guests left unassigned with explanations.',
      guests: [...allConfirmed, ...extraGuests],
      families: base.families,
      venue,
      conflicts: base.conflicts,
      initialAssignments: {},
    };
  }

  if (scenario === 'insufficient-accessible') {
    // Only 2 accessible tables (20 seats) but 35 wheelchair guests
    const tightVenue: VenueLayout = {
      ...venue,
      tables: venue.tables.map((t, idx) => ({
        ...t,
        isAccessible: idx < 2,
        zone: idx < 2 ? 'accessible' : t.isColdDraught ? 'cold' : t.isWarm ? 'warm' : 'standard',
      })),
    };
    const guests = base.guests.map((g, idx) => ({
      ...g,
      rsvpStatus: 'Confirmed' as const,
      wheelchairRequired: idx < 35,
    }));
    return {
      title: 'Insufficient Accessible Seats (35 Wheelchair Guests / 20 Accessible Seats)',
      description: 'Validates hard wheelchair enforcement: 20 accessible seats assigned, 15 remaining wheelchair guests left unassigned.',
      guests,
      families: base.families,
      venue: tightVenue,
      conflicts: base.conflicts,
      initialAssignments: {},
    };
  }

  if (scenario === 'conflicting-locks') {
    const gA = base.guests[11];
    const gB = base.guests[21];
    const initialAssignments: Record<string, SeatingAssignment> = {
      [gA.id]: {
        guestId: gA.id,
        tableId: 'tbl-1',
        seatNumber: 1,
        locked: true,
        explanation: 'Manually locked to Table 1.',
      },
      [gB.id]: {
        guestId: gB.id,
        tableId: 'tbl-1',
        seatNumber: 2,
        locked: true,
        explanation: 'Manually locked to Table 1 (conflicts with locked guest).',
      },
    };
    return {
      title: 'Conflicting Locked Assignments',
      description: 'Two guests with a mandatory separation conflict are both locked to Table 1.',
      guests: base.guests,
      families: base.families,
      venue,
      conflicts: base.conflicts,
      initialAssignments,
    };
  }

  if (scenario === 'oversized-family') {
    const guests = base.guests.map((g, idx) =>
      idx < 16
        ? { ...g, familyId: 'fam-01', familyName: 'Mehra Family', rsvpStatus: 'Confirmed' as const }
        : g,
    );
    return {
      title: 'Oversized Family Group (16 Members / 10-Seat Tables)',
      description: 'Tests splitting a 16-member family across adjacent tables while preserving family cohesion.',
      guests,
      families: base.families,
      venue,
      conflicts: base.conflicts,
      initialAssignments: {},
    };
  }

  if (scenario === 'last-minute-cancellations') {
    const guests = base.guests.map((g, idx) =>
      idx >= 380 && idx < 392 ? { ...g, rsvpStatus: 'Declined' as const } : g,
    );
    return {
      title: 'Last-Minute Cancellations (12 Guests Declined)',
      description: 'Simulates 12 guests declining late, freeing seats and prompting minimal-disruption reoptimization.',
      guests,
      families: base.families,
      venue,
      conflicts: base.conflicts,
      initialAssignments: {},
    };
  }

  // all-seats-occupied
  return {
    title: 'Full House (400 Confirmed / 400 Seats Occupied)',
    description: 'Zero slack capacity scenario with all 400 guests confirmed across 40 tables.',
    guests: base.guests.map((g) => ({ ...g, rsvpStatus: 'Confirmed' as const })),
    families: base.families,
    venue,
    conflicts: base.conflicts,
    initialAssignments: {},
  };
}

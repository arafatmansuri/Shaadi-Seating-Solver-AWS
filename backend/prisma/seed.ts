import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

if (process.env['NODE_ENV'] === 'production') {
  throw new Error('Development seed data cannot be applied in production');
}

const userRecords = [
  {
    id: '10000000-0000-4000-8000-000000000001',
    cognitoSub: 'seed-admin-sub',
    fullName: 'Avery Shah',
    email: 'avery.admin@example.test',
  },
  {
    id: '10000000-0000-4000-8000-000000000002',
    cognitoSub: 'seed-host-sub',
    fullName: 'Jordan Patel',
    email: 'jordan.host@example.test',
  },
  {
    id: '10000000-0000-4000-8000-000000000003',
    cognitoSub: 'seed-staff-sub',
    fullName: 'Morgan Lee',
    email: 'morgan.staff@example.test',
  },
] as const;

const eventId = '20000000-0000-4000-8000-000000000001';

async function main(): Promise<void> {
  const users = await Promise.all(
    userRecords.map(({ id, ...user }) =>
      prisma.user.upsert({
        where: { cognitoSub: user.cognitoSub },
        update: { fullName: user.fullName, email: user.email },
        create: { id, ...user },
      }),
    ),
  );
  const [admin, host, staff] = users;

  if (!admin || !host || !staff) {
    throw new Error('Failed to create all seed users');
  }

  await prisma.event.upsert({
    where: { id: eventId },
    update: {},
    create: {
      id: eventId,
      name: 'Avery and Jordan Wedding',
      description: 'Development event for seating setup.',
      weddingDate: new Date('2027-06-12T16:00:00.000Z'),
      venueName: 'Willow Garden Hall',
      venueAddress: '100 Celebration Way',
      venueCapacity: 120,
      createdBy: admin.id,
      status: 'DRAFT',
    },
  });

  for (const [user, role] of [
    [admin, 'ADMIN'],
    [host, 'HOST'],
    [staff, 'STAFF'],
  ] as const) {
    await prisma.eventMember.upsert({
      where: { eventId_userId: { eventId, userId: user.id } },
      update: { role },
      create: { eventId, userId: user.id, role },
    });
  }

  const familyGroups = Array.from({ length: 5 }, (_, index) => ({
    id: `30000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    name: ['Shah Family', 'Patel Family', 'Lee Family', 'Friends', 'Colleagues'][index]!,
    description: `Sample guest group ${index + 1}`,
  }));

  for (const group of familyGroups) {
    await prisma.familyGroup.upsert({
      where: { id: group.id },
      update: { name: group.name, description: group.description },
      create: { ...group, eventId },
    });
  }

  for (let tableNumber = 1; tableNumber <= 10; tableNumber += 1) {
    await prisma.venueTable.upsert({
      where: { eventId_tableNumber: { eventId, tableNumber } },
      update: {
        capacity: 8,
        zone: tableNumber <= 3 ? 'WARM' : tableNumber <= 7 ? 'NEUTRAL' : 'COLD',
        isAccessible: tableNumber <= 2,
        accessibleSeatCapacity: tableNumber <= 2 ? 2 : 0,
        nearDraught: tableNumber >= 9,
        positionX: (tableNumber - 1) % 5,
        positionY: Math.floor((tableNumber - 1) / 5),
      },
      create: {
        eventId,
        tableNumber,
        capacity: 8,
        zone: tableNumber <= 3 ? 'WARM' : tableNumber <= 7 ? 'NEUTRAL' : 'COLD',
        isAccessible: tableNumber <= 2,
        accessibleSeatCapacity: tableNumber <= 2 ? 2 : 0,
        nearDraught: tableNumber >= 9,
        positionX: (tableNumber - 1) % 5,
        positionY: Math.floor((tableNumber - 1) / 5),
      },
    });
  }

  for (let guestNumber = 1; guestNumber <= 50; guestNumber += 1) {
    const familyGroup = familyGroups[Math.floor((guestNumber - 1) / 10)];
    if (!familyGroup) {
      throw new Error(`Missing family group for sample guest ${guestNumber}`);
    }

    const id = `40000000-0000-4000-8000-${String(guestNumber).padStart(12, '0')}`;
    await prisma.guest.upsert({
      where: { id },
      update: { familyGroupId: familyGroup.id },
      create: {
        id,
        eventId,
        familyGroupId: familyGroup.id,
        fullName: `Sample Guest ${String(guestNumber).padStart(2, '0')}`,
        phone: `+1555000${String(guestNumber).padStart(4, '0')}`,
        isElderly: guestNumber % 13 === 0,
        requiresAccessibility: guestNumber % 19 === 0,
        requiresDraughtFreeSeat: guestNumber % 11 === 0,
        rsvpStatus: guestNumber <= 40 ? 'CONFIRMED' : 'PENDING',
        notes: guestNumber % 10 === 0 ? 'Sample note for development' : null,
      },
    });
  }

  console.info('Seeded 3 users, 1 event, 5 family groups, 10 tables, and 50 guests.');
}

main()
  .catch((error: unknown) => {
    console.error('Database seed failed', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

import Papa from 'papaparse';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  AgeCategory,
  Guest,
  GuestCategory,
  OptimizationBreakdown,
  RsvpStatus,
  SeatingAssignment,
  VenueLayout,
  WeddingEvent,
} from '@/types';

const VALID_AGES: AgeCategory[] = ['Child', 'Adult', 'Elderly'];
const VALID_CATEGORIES: GuestCategory[] = [
  'Bride Family',
  'Groom Family',
  'VIP',
  'Close Friends',
  'Colleagues',
  'Vendors & Dignitaries',
];
const VALID_RSVPS: RsvpStatus[] = ['Confirmed', 'Pending', 'Declined'];

export interface CsvImportValidationResult {
  validGuests: Guest[];
  errors: Array<{ row: number; message: string }>;
}

function triggerBrowserDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadCsvTemplate() {
  const templateRows = [
    [
      'fullName',
      'familyName',
      'ageCategory',
      'category',
      'rsvpStatus',
      'wheelchairRequired',
      'warmSeatingPreferred',
      'isVip',
      'email',
      'phone',
      'specialNotes',
    ],
    [
      'Raghavendra Kulkarni',
      'Kulkarni Family',
      'Elderly',
      'Groom Family',
      'Confirmed',
      'false',
      'true',
      'false',
      'raghav.kulkarni@example.in',
      '+91 9820012345',
      'Prefers seat near heater',
    ],
  ];
  const csv = Papa.unparse(templateRows);
  triggerBrowserDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), 'shaadisync-guest-template.csv');
}

export function parseAndValidateGuestCsv(
  fileContent: string,
  eventId: string,
  existingGuestIds: Set<string>,
): CsvImportValidationResult {
  const parsed = Papa.parse<Record<string, string>>(fileContent, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim(),
  });

  const validGuests: Guest[] = [];
  const errors: Array<{ row: number; message: string }> = [];
  const seenIds = new Set<string>(existingGuestIds);

  if (parsed.errors.length > 0) {
    for (const err of parsed.errors) {
      errors.push({
        row: (err.row ?? 0) + 1,
        message: `CSV parse error: ${err.message}`,
      });
    }
  }

  parsed.data.forEach((row, idx) => {
    const rowNum = idx + 2; // +1 header, +1 1-indexed
    const fullName = (row.fullName ?? row['Full Name'] ?? '').trim();
    const familyName = (row.familyName ?? row['Family Group'] ?? '').trim();
    const ageRaw = (row.ageCategory ?? row['Age Category'] ?? 'Adult').trim();
    const catRaw = (row.category ?? row['Guest Category'] ?? 'Bride Family').trim();
    const rsvpRaw = (row.rsvpStatus ?? row['RSVP Status'] ?? 'Pending').trim();
    const customId = (row.id ?? '').trim();

    if (!fullName) {
      errors.push({ row: rowNum, message: 'Missing required "fullName" value.' });
      return;
    }
    if (!familyName) {
      errors.push({ row: rowNum, message: `Guest "${fullName}" is missing "familyName".` });
      return;
    }
    if (!VALID_AGES.includes(ageRaw as AgeCategory)) {
      errors.push({
        row: rowNum,
        message: `Invalid ageCategory "${ageRaw}". Expected one of: ${VALID_AGES.join(', ')}.`,
      });
      return;
    }
    if (!VALID_CATEGORIES.includes(catRaw as GuestCategory)) {
      errors.push({
        row: rowNum,
        message: `Invalid category "${catRaw}". Expected one of: ${VALID_CATEGORIES.join(', ')}.`,
      });
      return;
    }
    if (!VALID_RSVPS.includes(rsvpRaw as RsvpStatus)) {
      errors.push({
        row: rowNum,
        message: `Invalid rsvpStatus "${rsvpRaw}". Expected one of: ${VALID_RSVPS.join(', ')}.`,
      });
      return;
    }

    const id = customId || `gst-csv-${Date.now()}-${idx}`;
    if (seenIds.has(id)) {
      errors.push({
        row: rowNum,
        message: `Duplicate guest ID "${id}". Each guest must have a unique ID.`,
      });
      return;
    }
    seenIds.add(id);

    const parseBool = (val?: string) => (val ?? '').trim().toLowerCase() === 'true';

    validGuests.push({
      id,
      eventId,
      invitationCode: `SS-2026-C${String(idx + 1).padStart(3, '0')}`,
      fullName,
      familyId: `fam-${familyName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      familyName,
      ageCategory: ageRaw as AgeCategory,
      category: catRaw as GuestCategory,
      email: row.email?.trim() || undefined,
      phone: row.phone?.trim() || undefined,
      rsvpStatus: rsvpRaw as RsvpStatus,
      wheelchairRequired: parseBool(row.wheelchairRequired),
      warmSeatingPreferred: parseBool(row.warmSeatingPreferred),
      isVip: parseBool(row.isVip),
      preferredCompanions: [],
      avoidGuestIds: [],
      specialNotes: row.specialNotes?.trim() || undefined,
      checkedIn: false,
    });
  });

  return { validGuests, errors };
}

export function exportGuestsToCsv(guests: Guest[]) {
  const rows = guests.map((g) => ({
    id: g.id,
    invitationCode: g.invitationCode,
    fullName: g.fullName,
    familyName: g.familyName,
    ageCategory: g.ageCategory,
    category: g.category,
    rsvpStatus: g.rsvpStatus,
    wheelchairRequired: g.wheelchairRequired,
    warmSeatingPreferred: g.warmSeatingPreferred,
    isVip: g.isVip,
    checkedIn: g.checkedIn,
    email: g.email ?? '',
    phone: g.phone ?? '',
  }));
  const csv = Papa.unparse(rows);
  triggerBrowserDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), 'shaadisync-guests.csv');
}

export function exportSeatingToCsv(
  guests: Guest[],
  venue: VenueLayout,
  assignments: Record<string, SeatingAssignment>,
) {
  const tablesById = new Map(venue.tables.map((t) => [t.id, t]));
  const rows = guests
    .filter((g) => g.rsvpStatus === 'Confirmed')
    .map((g) => {
      const a = assignments[g.id];
      const tbl = a ? tablesById.get(a.tableId) : undefined;
      return {
        invitationCode: g.invitationCode,
        fullName: g.fullName,
        familyName: g.familyName,
        ageCategory: g.ageCategory,
        tableName: tbl?.name ?? 'Unassigned',
        seatNumber: a?.seatNumber ?? '',
        zone: tbl?.zone ?? '',
        wheelchairRequired: g.wheelchairRequired,
        warmSeatingPreferred: g.warmSeatingPreferred,
        locked: a?.locked ?? false,
      };
    });
  const csv = Papa.unparse(rows);
  triggerBrowserDownload(
    new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
    'shaadisync-seating-plan.csv',
  );
}

export function exportSeatingPlanPdf(
  event: WeddingEvent,
  guests: Guest[],
  venue: VenueLayout,
  assignments: Record<string, SeatingAssignment>,
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const tablesById = new Map(venue.tables.map((t) => [t.id, t]));

  doc.setFontSize(18);
  doc.setTextColor('#242424');
  doc.text('ShaadiSync — Table Seating Plan', 40, 46);
  doc.setFontSize(11);
  doc.setTextColor('#737373');
  doc.text(`${event.name} (${event.coupleTitle}) • ${event.date}`, 40, 66);
  doc.text(`${event.venueName}`, 40, 82);

  // Note: Exclude private conflict notes from guest-facing / table-wise seating PDF
  const body = venue.tables
    .slice()
    .sort((a, b) => a.tableNumber - b.tableNumber)
    .map((tbl) => {
      const seated = guests
        .filter((g) => assignments[g.id]?.tableId === tbl.id)
        .sort((a, b) => (assignments[a.id]?.seatNumber ?? 0) - (assignments[b.id]?.seatNumber ?? 0));
      const names = seated
        .map((g) => `${assignments[g.id]?.seatNumber}. ${g.fullName} (${g.familyName})`)
        .join('\n');
      return [
        `${tbl.name}\n(${tbl.zone.toUpperCase()})`,
        `${seated.length} / ${tbl.capacity}`,
        names || 'No guests assigned',
      ];
    });

  autoTable(doc, {
    startY: 100,
    head: [['Table', 'Occupancy', 'Assigned Guests']],
    body,
    styles: { fontSize: 8.5, cellPadding: 6, textColor: '#242424' },
    headStyles: { fillColor: [36, 36, 36], textColor: [250, 248, 243] },
    alternateRowStyles: { fillColor: [250, 248, 243] },
    columnStyles: { 0: { cellWidth: 100 }, 1: { cellWidth: 70 } },
  });

  // Reference tablesById to keep clean
  void tablesById;
  doc.save('shaadisync-seating-plan.pdf');
}

export function exportEventSummaryPdf(
  event: WeddingEvent,
  guests: Guest[],
  venue: VenueLayout,
  breakdown: OptimizationBreakdown,
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const confirmed = guests.filter((g) => g.rsvpStatus === 'Confirmed').length;
  const pending = guests.filter((g) => g.rsvpStatus === 'Pending').length;
  const declined = guests.filter((g) => g.rsvpStatus === 'Declined').length;
  const checkedIn = guests.filter((g) => g.checkedIn).length;
  const totalSeats = venue.tables.reduce((acc, t) => acc + t.capacity, 0);

  doc.setFontSize(18);
  doc.setTextColor('#242424');
  doc.text('ShaadiSync — Executive Event Summary', 40, 46);
  doc.setFontSize(11);
  doc.setTextColor('#737373');
  doc.text(`${event.name} • ${event.coupleTitle}`, 40, 66);
  doc.text(`${event.date} at ${event.startTime} • ${event.venueName}`, 40, 82);

  autoTable(doc, {
    startY: 105,
    head: [['Metric', 'Value']],
    body: [
      ['Total Invited Guests', String(guests.length)],
      ['Confirmed RSVPs', String(confirmed)],
      ['Pending RSVPs', String(pending)],
      ['Declined Invitations', String(declined)],
      ['Checked-in Guests', String(checkedIn)],
      ['Total Tables / Seats', `${venue.tables.length} tables / ${totalSeats} seats`],
      ['Seated Guests', String(breakdown.assignedCount)],
      ['Unassigned Confirmed Guests', String(breakdown.unassignedCount)],
      ['Hard Constraint Status', breakdown.isHardValid ? 'All Valid (0 Violations)' : `${breakdown.hardViolations.length} Violation(s)`],
      ['Soft Preference Score', `${breakdown.overallScore}%`],
      ['Wheelchair Access Accommodated', `${breakdown.accessibleAccommodated}/${breakdown.accessibleRequired}`],
      ['Warm Seating Satisfied', `${breakdown.warmSatisfied}/${breakdown.warmPreferred}`],
    ],
    styles: { fontSize: 10, cellPadding: 7 },
    headStyles: { fillColor: [197, 160, 89], textColor: [255, 255, 255] },
  });

  doc.save('shaadisync-event-summary.pdf');
}

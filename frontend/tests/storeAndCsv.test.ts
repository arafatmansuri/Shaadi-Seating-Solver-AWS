import { beforeEach, describe, expect, it } from 'vitest';
import { APP_CONFIG } from '@/config/env';
import { DEFAULT_EVENT_ID } from '@/data/syntheticDataset';
import { useWeddingStore } from '@/store/useWeddingStore';
import { parseAndValidateGuestCsv } from '@/utils/exportHelpers';

describe('Wedding Store CRUD, Persistence, Demo Reset & CSV Validation', () => {
  beforeEach(() => {
    localStorage.clear();
    useWeddingStore.getState().resetDemoData();
  });

  it('adds, edits, and deletes guests and persists across LocalStorage', () => {
    const store = useWeddingStore.getState();
    const initialCount = store.guestsByEvent[DEFAULT_EVENT_ID].length;
    expect(initialCount).toBe(400);

    const added = store.addGuest({
      fullName: 'Vikramaditya Sen',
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
    });

    expect(added.ok).toBe(true);
    expect(useWeddingStore.getState().guestsByEvent[DEFAULT_EVENT_ID]).toHaveLength(401);

    const saved = localStorage.getItem(APP_CONFIG.storageKey);
    expect(saved).toContain('Vikramaditya Sen');

    store.updateGuest(added.guest!.id, { isVip: true });
    const updated = useWeddingStore
      .getState()
      .guestsByEvent[DEFAULT_EVENT_ID].find((g) => g.id === added.guest!.id);
    expect(updated?.isVip).toBe(true);

    store.deleteGuest(added.guest!.id);
    expect(useWeddingStore.getState().guestsByEvent[DEFAULT_EVENT_ID]).toHaveLength(400);
  });

  it('updates family groups and resets demo data cleanly', () => {
    const store = useWeddingStore.getState();
    const fam = store.addFamily({
      name: 'Suri Family',
      side: 'Mutual',
      prioritizeTogether: true,
      allowAdjacentSplit: true,
    });
    expect(
      useWeddingStore.getState().familiesByEvent[DEFAULT_EVENT_ID].some((f) => f.id === fam.id),
    ).toBe(true);

    store.simulateLastMinuteRsvp();
    expect(useWeddingStore.getState().pendingProposal).not.toBeNull();

    store.resetDemoData();
    expect(useWeddingStore.getState().pendingProposal).toBeNull();
    expect(
      useWeddingStore
        .getState()
        .guestsByEvent[DEFAULT_EVENT_ID].filter((g) => g.rsvpStatus === 'Pending'),
    ).toHaveLength(6);
  });

  it('validates CSV imports with actionable row-level errors and duplicate ID detection', () => {
    const csv = [
      'id,fullName,familyName,ageCategory,category,rsvpStatus,wheelchairRequired,warmSeatingPreferred,isVip',
      'gst-new-1,Karanvir Oberoi,Oberoi Family,Adult,VIP,Confirmed,false,false,true',
      'gst-001,Duplicate Guest,Mehra Family,Adult,Bride Family,Confirmed,false,false,false',
      'gst-bad-age,,Mehra Family,SeniorCitizen,Bride Family,Confirmed,false,false,false',
    ].join('\n');

    const res = parseAndValidateGuestCsv(csv, DEFAULT_EVENT_ID, new Set(['gst-001']));
    expect(res.validGuests).toHaveLength(1);
    expect(res.validGuests[0].fullName).toBe('Karanvir Oberoi');
    expect(res.errors).toHaveLength(2);
    expect(res.errors[0].row).toBe(3);
    expect(res.errors[0].message).toContain('Duplicate guest ID');
    expect(res.errors[1].row).toBe(4);
  });
});

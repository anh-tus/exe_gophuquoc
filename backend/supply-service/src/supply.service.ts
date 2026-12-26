import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { HoldStatus, ListingStatus, Prisma, ServiceCategory } from '../generated/client';
import { createHash } from 'node:crypto';
import { PrismaService } from './prisma.service';
import { slotTimes } from './schedule';

export interface HoldInput {
  offeringId: string;
  dateTime: string;
  quantity: number;
  idempotencyKey: string;
  bookingId?: string;
}

export function validateHoldInput(value: HoldInput): Date {
  if (!value || typeof value.offeringId !== 'string' || !value.offeringId ||
      typeof value.idempotencyKey !== 'string' || value.idempotencyKey.length < 8 || value.idempotencyKey.length > 128 ||
      !Number.isSafeInteger(value.quantity) || value.quantity < 1 || value.quantity > 100 ||
      typeof value.dateTime !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(value.dateTime)) {
    throw new BadRequestException('Invalid hold request');
  }
  const date = new Date(value.dateTime);
  if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now()) {
    throw new BadRequestException('Choose a future date and time');
  }
  if (value.bookingId !== undefined && (typeof value.bookingId !== 'string' || !value.bookingId)) {
    throw new BadRequestException('Invalid booking ID');
  }
  return date;
}

@Injectable()
export class SupplyService {
  constructor(private readonly db: PrismaService) {}

  async listings(query: Record<string, string | undefined>) {
    const category = query.category?.toUpperCase();
    if (category && !Object.values(ServiceCategory).includes(category as ServiceCategory)) throw new BadRequestException('Unknown category');
    const minPrice = parseOptionalInt(query.minPriceVnd);
    const maxPrice = parseOptionalInt(query.maxPriceVnd);
    const guests = parseOptionalInt(query.guests);
    if (query.date && !/^\d{4}-\d{2}-\d{2}$/.test(query.date)) throw new BadRequestException('Invalid date');
    const date = query.date ? new Date(`${query.date}T00:00:00+07:00`) : undefined;
    if (date && !Number.isFinite(date.getTime())) throw new BadRequestException('Invalid date');
    const words = plainText(query.query?.slice(0, 120) ?? '').split(/\s+/).filter(Boolean);
    const where: Prisma.ListingWhereInput = {
      ...onSale(),
      ...(category ? { category: category as ServiceCategory } : {}),
      ...(query.area ? { area: { contains: query.area.trim().slice(0, 80), mode: 'insensitive' } } : {}),
      offerings: { some: {
        active: true,
        ...(minPrice !== undefined || maxPrice !== undefined ? { unitPriceVnd: { gte: minPrice, lte: maxPrice } } : {}),
        ...(guests !== undefined ? { minGuests: { lte: guests }, maxGuests: { gte: guests } } : {}),
        ...(date ? { slots: { some: { dateTime: { gte: new Date(date.getTime()), lt: new Date(date.getTime() + 86400000) }, blocked: false } } } : {}),
      } },
    };
    const found = await this.db.listing.findMany({ where, ...(words.length ? {} : { take: 100 }), orderBy: { publishedAt: 'desc' }, include: { offerings: { where: { active: true }, orderBy: { createdAt: 'asc' }, select: { id: true, titleVi: true, titleEn: true, unitPriceVnd: true, minGuests: true, maxGuests: true, durationMinutes: true, cancellation: true, includesVi: true, includesEn: true } } } });
    // Matched here because Postgres cannot ignore accents without an extension. Fine for hundreds of listings; index a plain-text column beyond that.
    return found.filter((item) => {
      const text = plainText([item.titleVi, item.titleEn, item.descriptionVi, item.descriptionEn, item.area].join(' '));
      return words.every((word) => text.includes(word));
    }).slice(0, 100);
  }

  async listing(id: string) {
    const item = await this.db.listing.findFirst({ where: { id, ...onSale() }, include: { offerings: { where: { active: true }, orderBy: { createdAt: 'asc' }, include: { slots: { where: { dateTime: { gte: new Date() }, blocked: false }, take: 500, orderBy: { dateTime: 'asc' }, select: { id: true, dateTime: true, capacity: true } } } } } });
    if (!item) throw new NotFoundException('Listing not found');
    const slotIds = item.offerings.flatMap(offering => offering.slots.map(slot => slot.id));
    const used = await this.db.inventoryHold.groupBy({ by: ['slotId'], where: { slotId: { in: slotIds }, ...consumesInventory() }, _sum: { quantity: true } });
    const usedBySlot = new Map(used.map(row => [row.slotId, row._sum.quantity ?? 0]));
    return { ...item, offerings: item.offerings.map(offering => ({ ...offering, slots: offering.slots.map(slot => ({ ...slot, remaining: Math.max(0, slot.capacity - (usedBySlot.get(slot.id) ?? 0)) })) })) };
  }

  async recordView(listingId: string): Promise<void> {
    if (!await this.db.listing.count({ where: { id: listingId, ...onSale() } })) throw new NotFoundException('Listing not found');
    const day = islandDay();
    await this.db.listingView.upsert({ where: { listingId_day: { listingId, day } }, create: { listingId, day, count: 1 }, update: { count: { increment: 1 } } });
  }

  async views(days?: string): Promise<Array<{ listingId: string; views: number }>> {
    const count = Number(days);
    if (!Number.isInteger(count) || count < 1 || count > 365) throw new BadRequestException('days must be 1 to 365');
    const rows = await this.db.listingView.groupBy({ by: ['listingId'], where: { day: { gte: islandDay(count - 1) } }, _sum: { count: true } });
    return rows.map((row) => ({ listingId: row.listingId, views: row._sum.count ?? 0 }));
  }

  /** Every status, newest first, with upcoming slots: the operations view. */
  async adminListings() {
    return this.db.listing.findMany({ take: 200, orderBy: { updatedAt: 'desc' }, include: { offerings: { orderBy: { createdAt: 'asc' }, include: { slots: { where: { dateTime: { gte: new Date() } }, take: 500, orderBy: { dateTime: 'asc' } } } } } });
  }

  async createHold(input: HoldInput) {
    const date = validateHoldInput(input);
    const requestHash = createHash('sha256').update(JSON.stringify({ offeringId: input.offeringId, dateTime: date.toISOString(), quantity: input.quantity, bookingId: input.bookingId ?? null })).digest('hex');
    const existing = await this.db.inventoryHold.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include: holdListing });
    if (existing) return this.sameHold(existing, requestHash);
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const hold = await this.db.$transaction(async tx => {
          const slot = await tx.inventorySlot.findUnique({ where: { offeringId_dateTime: { offeringId: input.offeringId, dateTime: date } }, include: { offering: { include: { listing: true } } } });
          if (!slot || slot.blocked || !slot.offering.active || slot.offering.listing.status !== 'PUBLISHED' || (slot.offering.listing.partnerRef === SAMPLE && !samplesShown())) throw new NotFoundException('Available slot not found');
          if (input.quantity < slot.offering.minGuests || input.quantity > slot.offering.maxGuests) throw new BadRequestException('Quantity outside offering limits');
          const used = await tx.inventoryHold.aggregate({ where: { slotId: slot.id, ...consumesInventory() }, _sum: { quantity: true } });
          if ((used._sum.quantity ?? 0) + input.quantity > slot.capacity) throw new ConflictException('Not enough availability');
          return tx.inventoryHold.create({ data: { slotId: slot.id, bookingId: input.bookingId, idempotencyKey: input.idempotencyKey, requestHash, quantity: input.quantity, unitPriceVnd: slot.offering.unitPriceVnd, category: slot.offering.listing.category, cancellationPolicy: slot.offering.cancellation, partnerRef: slot.offering.listing.partnerRef, expiresAt: new Date(Date.now() + 15 * 60000) }, include: holdListing });
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
        return presentHold(hold);
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          const found = await this.db.inventoryHold.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include: holdListing });
          if (found) return this.sameHold(found, requestHash);
        }
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034' && attempt < 2) continue;
        throw error;
      }
    }
    throw new ConflictException('Hold could not be created');
  }

  private sameHold(hold: PresentableHold & { requestHash: string }, hash: string) {
    if (hold.requestHash !== hash) throw new ConflictException('Idempotency key reused with different request');
    return presentHold(hold);
  }

  async transitionHold(id: string, action: 'confirm' | 'release') {
    const found = await this.db.inventoryHold.findUnique({ where: { id } });
    if (!found) throw new NotFoundException('Hold not found');
    if (action === 'release') {
      // Idempotent, and valid for confirmed holds: cancelling a confirmed booking must return its places.
      await this.db.inventoryHold.updateMany({ where: { id, status: { in: [HoldStatus.ACTIVE, HoldStatus.CONFIRMED] } }, data: { status: HoldStatus.RELEASED } });
      return presentHold(await this.db.inventoryHold.findUniqueOrThrow({ where: { id } }));
    }
    if (action === 'confirm' && found.status === HoldStatus.CONFIRMED) return presentHold(found);
    if (found.status !== HoldStatus.ACTIVE || found.expiresAt <= new Date()) {
      if (found.status === HoldStatus.ACTIVE && found.expiresAt <= new Date()) await this.db.inventoryHold.updateMany({ where: { id, status: HoldStatus.ACTIVE }, data: { status: HoldStatus.EXPIRED } });
      throw new ConflictException('Hold no longer active');
    }
    const updated = await this.db.inventoryHold.updateMany({ where: { id, status: HoldStatus.ACTIVE, expiresAt: { gt: new Date() } }, data: { status: HoldStatus.CONFIRMED } });
    const current = await this.db.inventoryHold.findUniqueOrThrow({ where: { id } });
    // A concurrent confirm is the same outcome; anything else means the hold was lost.
    if (updated.count === 0 && current.status !== HoldStatus.CONFIRMED) throw new ConflictException('Hold changed');
    return presentHold(current);
  }

  async extendHold(id: string) {
    const now = new Date();
    const updated = await this.db.inventoryHold.updateMany({
      where: { id, status: HoldStatus.ACTIVE, expiresAt: { gt: now }, extendedAt: null },
      data: { expiresAt: new Date(now.getTime() + 2 * 60 * 60000), extendedAt: now },
    });
    const found = await this.db.inventoryHold.findUnique({ where: { id } });
    if (!found) throw new NotFoundException('Hold not found');
    if (!updated.count && found.status !== HoldStatus.ACTIVE) throw new ConflictException('Hold no longer active');
    if (!updated.count && found.expiresAt <= now) throw new ConflictException('Hold expired');
    return presentHold(found);
  }

  async createListing(data: any) {
    if (!data || !Object.values(ServiceCategory).includes(data.category) || typeof data.titleVi !== 'string' || typeof data.titleEn !== 'string' || typeof data.area !== 'string') throw new BadRequestException('Invalid listing');
    return this.db.listing.create({ data: { category: data.category, titleVi: data.titleVi, titleEn: data.titleEn, descriptionVi: data.descriptionVi ?? '', descriptionEn: data.descriptionEn ?? '', area: data.area, ...position(data), imageUrl: listingImage(data.imageUrl), partnerRef: data.partnerRef ?? null, ...visitDetails(data) } });
  }

  async updateListing(id: string, data: any) {
    const found = await this.db.listing.findUnique({ where: { id } });
    if (!found) throw new NotFoundException('Listing not found');
    const allowed: Record<string, unknown> = visitDetails(data);
    for (const field of ['titleVi', 'titleEn', 'area']) {
      if (typeof data?.[field] !== 'string') continue;
      if (!data[field].trim()) throw new BadRequestException('Names and area cannot be empty');
      allowed[field] = data[field].trim();
    }
    for (const field of ['descriptionVi', 'descriptionEn', 'partnerRef']) if (typeof data?.[field] === 'string') allowed[field] = data[field];
    if (data?.imageUrl !== undefined) allowed.imageUrl = listingImage(data.imageUrl);
    if (data?.latitude !== undefined || data?.longitude !== undefined) Object.assign(allowed, position(data));
    if (data?.status === 'PUBLISHED') { allowed.status = 'PUBLISHED'; allowed.publishedAt = new Date(); }
    if (data?.status === 'DRAFT' || data?.status === 'ARCHIVED') allowed.status = data.status;
    const next = { ...found, ...allowed };
    if (next.status === 'PUBLISHED') {
      const missing: string[] = (['titleVi', 'titleEn', 'descriptionVi', 'descriptionEn'] as const).filter((field) => !next[field].trim());
      // Pausing the last offering later is allowed: the listing then leaves the catalogue by itself.
      if (data.status === 'PUBLISHED' && !await this.db.offering.count({ where: { listingId: id, active: true } })) missing.push('offering');
      if (missing.length) throw new BadRequestException(`A published listing needs: ${missing.join(', ')}`);
    }
    return this.db.listing.update({ where: { id }, data: allowed });
  }

  async createOffering(listingId: string, data: any) {
    if (!await this.db.listing.findUnique({ where: { id: listingId } })) throw new NotFoundException('Listing not found');
    const price = positiveInt(data?.unitPriceVnd, true);
    const capacity = positiveInt(data?.capacity);
    const minGuests = positiveInt(data?.minGuests ?? 1);
    const maxGuests = positiveInt(data?.maxGuests ?? capacity);
    if (minGuests > maxGuests || typeof data?.titleVi !== 'string' || typeof data?.titleEn !== 'string' || !['FLEXIBLE', 'NON_REFUNDABLE'].includes(data?.cancellation ?? 'FLEXIBLE')) throw new BadRequestException('Invalid offering');
    return this.db.offering.create({ data: { listingId, titleVi: data.titleVi, titleEn: data.titleEn, unitPriceVnd: price, capacity, minGuests, maxGuests, cancellation: data.cancellation ?? 'FLEXIBLE', ...offeringTerms(data) } });
  }

  async updateOffering(id: string, data: any) {
    const found = await this.db.offering.findUnique({ where: { id } });
    if (!found) throw new NotFoundException('Offering not found');
    const allowed: Prisma.OfferingUpdateInput = offeringTerms(data);
    if (data?.unitPriceVnd !== undefined) allowed.unitPriceVnd = positiveInt(data.unitPriceVnd, true);
    if (typeof data?.active === 'boolean') allowed.active = data.active;
    if (typeof data?.titleVi === 'string' && data.titleVi.trim()) allowed.titleVi = data.titleVi.trim();
    if (typeof data?.titleEn === 'string' && data.titleEn.trim()) allowed.titleEn = data.titleEn.trim();
    if (data?.cancellation !== undefined) {
      if (!['FLEXIBLE', 'NON_REFUNDABLE'].includes(data.cancellation)) throw new BadRequestException('Invalid cancellation policy');
      allowed.cancellation = data.cancellation;
    }
    if (!Object.keys(allowed).length) throw new BadRequestException('Nothing to update');
    // Existing holds and bookings keep the price and cancellation policy they were created with.
    return this.db.offering.update({ where: { id }, data: allowed });
  }

  async upsertSlot(offeringId: string, data: any) {
    const dateTime = new Date(data?.dateTime);
    const capacity = positiveInt(data?.capacity, true);
    if (!Number.isFinite(dateTime.getTime()) || dateTime <= new Date() || typeof data?.blocked !== 'boolean' && data?.blocked !== undefined) throw new BadRequestException('Invalid slot');
    const offering = await this.db.offering.findUnique({ where: { id: offeringId } });
    if (!offering) throw new NotFoundException('Offering not found');
    if (capacity > offering.capacity) throw new BadRequestException('Slot capacity exceeds offering capacity');
    return this.db.$transaction(async tx => {
      const existing = await tx.inventorySlot.findUnique({ where: { offeringId_dateTime: { offeringId, dateTime } } });
      if (existing) {
        const used = await tx.inventoryHold.aggregate({ where: { slotId: existing.id, ...consumesInventory() }, _sum: { quantity: true } });
        if ((used._sum.quantity ?? 0) > capacity || (data.blocked && (used._sum.quantity ?? 0) > 0)) throw new ConflictException('Existing reservations exceed new capacity');
      }
      return tx.inventorySlot.upsert({ where: { offeringId_dateTime: { offeringId, dateTime } }, create: { offeringId, dateTime, capacity, blocked: data.blocked ?? false }, update: { capacity, blocked: data.blocked ?? false } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  /** Opens many times at once. Times that already exist keep their capacity, holds and blocked state. */
  async scheduleSlots(offeringId: string, data: unknown): Promise<{ created: number; existing: number }> {
    const times = slotTimes(data);
    const capacity = positiveInt((data as { capacity?: unknown }).capacity);
    const offering = await this.db.offering.findUnique({ where: { id: offeringId } });
    if (!offering) throw new NotFoundException('Offering not found');
    if (capacity > offering.capacity) throw new BadRequestException('Slot capacity exceeds offering capacity');
    const { count } = await this.db.inventorySlot.createMany({ data: times.map((dateTime) => ({ offeringId, dateTime, capacity })), skipDuplicates: true });
    return { created: count, existing: times.length - count };
  }
}

/** Marks the seeded listings, which are made up. */
const SAMPLE = 'DEMO';
const samplesShown = () => process.env.SHOW_SAMPLE_LISTINGS === 'true';

/** What customers may see. The null branch is needed: in SQL, null is not "different from DEMO". */
const onSale = (): Prisma.ListingWhereInput => ({
  status: ListingStatus.PUBLISHED,
  ...(samplesShown() ? {} : { OR: [{ partnerRef: null }, { partnerRef: { not: SAMPLE } }] }),
});

/** Lower case without accents: "Bãi Sao" and "bai sao" are the same. */
export const plainText = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/đ/g, 'd');

/** The calendar date in Phu Quoc, `ago` days back, as the database stores dates. */
const islandDay = (ago = 0) => new Date(new Date(Date.now() + 7 * 3_600_000 - ago * 86_400_000).toISOString().slice(0, 10));

function parseOptionalInt(value?: string): number | undefined {
  if (value === undefined || value === '') return undefined;
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 0) throw new BadRequestException('Invalid number');
  return n;
}
function positiveInt(value: unknown, allowZero = false): number {
  if (!Number.isSafeInteger(value) || (value as number) < (allowZero ? 0 : 1)) throw new BadRequestException('Invalid number');
  return value as number;
}
/** Fields left out stay as they are; `null` or empty clears them. Both languages change together. */
export function visitDetails(data: any): { meetingPointVi?: string | null; meetingPointEn?: string | null; minAge?: number | null } {
  const details: ReturnType<typeof visitDetails> = {};
  if (data?.meetingPointVi !== undefined || data?.meetingPointEn !== undefined) {
    const [vi, en] = [data.meetingPointVi, data.meetingPointEn].map((value) => {
      if (value === null || value === undefined) return null;
      if (typeof value !== 'string' || value.trim().length > 300) throw new BadRequestException('Invalid meeting point');
      return value.trim() || null;
    });
    if (!vi !== !en) throw new BadRequestException('Meeting point needs both languages');
    details.meetingPointVi = vi;
    details.meetingPointEn = en;
  }
  if (data?.minAge !== undefined) {
    details.minAge = data.minAge === null ? null : positiveInt(data.minAge, true);
    if (details.minAge !== null && details.minAge > 99) throw new BadRequestException('Invalid minimum age');
  }
  return details;
}

export function offeringTerms(data: any): { durationMinutes?: number | null; includesVi?: string[]; includesEn?: string[] } {
  const terms: ReturnType<typeof offeringTerms> = {};
  if (data?.durationMinutes !== undefined) terms.durationMinutes = data.durationMinutes === null ? null : positiveInt(data.durationMinutes);
  if (data?.includesVi !== undefined || data?.includesEn !== undefined) {
    const [vi, en] = [data.includesVi, data.includesEn].map((value) => {
      if (!Array.isArray(value) || value.length > 20 || value.some((item) => typeof item !== 'string' || !item.trim() || item.trim().length > 160)) throw new BadRequestException('Invalid list of inclusions');
      return value.map((item: string) => item.trim());
    });
    if (vi.length !== en.length) throw new BadRequestException('Inclusions need the same items in both languages');
    terms.includesVi = vi;
    terms.includesEn = en;
  }
  return terms;
}
/** Both coordinates, or neither. */
function position({ latitude = null, longitude = null }: { latitude?: unknown; longitude?: unknown }): { latitude: number | null; longitude: number | null } {
  if (latitude === null && longitude === null) return { latitude: null, longitude: null };
  if (typeof latitude !== 'number' || typeof longitude !== 'number' || !(Math.abs(latitude) <= 90) || !(Math.abs(longitude) <= 180)) throw new BadRequestException('Invalid coordinate');
  return { latitude, longitude };
}
/** A photo on the website (`/services/...`) or an https address. Empty clears it. */
export function listingImage(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;
  const url = typeof value === 'string' ? value.trim() : '';
  if (url.length > 1000 || !/^(\/[^/\s]\S*|https:\/\/\S+)$/.test(url) || !URL.canParse(url, 'https://gopu.vn')) throw new BadRequestException('Photo must be an https address');
  return url;
}
const holdListing = { slot: { include: { offering: { include: { listing: { select: { id: true, titleVi: true, titleEn: true } } } } } } } satisfies Prisma.InventoryHoldInclude;

/** Holds that currently take places: confirmed ones, and active ones that have not run out. */
function consumesInventory(): Prisma.InventoryHoldWhereInput {
  return { OR: [{ status: HoldStatus.CONFIRMED }, { status: HoldStatus.ACTIVE, expiresAt: { gt: new Date() } }] };
}

type PresentableHold = {
  id: string; expiresAt: Date; unitPriceVnd: number; quantity: number; status: HoldStatus; category: ServiceCategory; cancellationPolicy: string; partnerRef: string | null;
  slot?: { offering: { titleVi: string; titleEn: string; listing: { id: string; titleVi: string; titleEn: string } } };
};

function presentHold(hold: PresentableHold) {
  const offering = hold.slot?.offering;
  return { id: hold.id, expiresAt: hold.expiresAt.toISOString(), unitPriceVnd: hold.unitPriceVnd, totalPriceVnd: hold.unitPriceVnd * hold.quantity, category: hold.category, cancellationPolicy: hold.cancellationPolicy, partnerRef: hold.partnerRef, status: hold.status, ...(offering ? { listingId: offering.listing.id, titleVi: offering.listing.titleVi, titleEn: offering.listing.titleEn, offeringTitleVi: offering.titleVi, offeringTitleEn: offering.titleEn } : {}) };
}

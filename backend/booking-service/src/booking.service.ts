import { BadGatewayException, BadRequestException, ConflictException, ForbiddenException, HttpException, Injectable, NotFoundException, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { BookingStatus, Prisma } from '../generated/client';
import { createHash } from 'node:crypto';
import { refundPercent, type CancellationCategory } from './cancellation';
import { PrismaService } from './prisma.service';
import { parseSlotRequest } from './request-input';
import { signedSandboxForm, validSecret } from './sepay';

type Customer = { customerId: string; displayName?: string; preferredLocale?: string; role?: string };
type Hold = { id: string; expiresAt: string; unitPriceVnd: number; totalPriceVnd: number; status: string; category: string; cancellationPolicy: string; listingId?: string; titleVi?: string; titleEn?: string; offeringTitleVi?: string; offeringTitleEn?: string };
const HOUR = 3_600_000;
/** Requests hold places and send email, so one account gets a bounded number. */
const MAX_OPEN_REQUESTS = 5;
const MAX_DAILY_REQUESTS = 20;
const OPEN_REQUEST: BookingStatus[] = ['PENDING_PARTNER', 'ESCALATED'];
const CANCELLABLE: BookingStatus[] = ['AWAITING_DEPOSIT', 'PENDING_PARTNER', 'ESCALATED', 'CONFIRMED'];
type ListingStats = { listingId: string; titleVi: string | null; requested: number; confirmed: number; completed: number; reviews: number; rating: number | null };

/** Midnight in Phu Quoc, counting today as day 1. */
function daysAgo(value?: string): Date {
  const days = Number(value);
  if (!Number.isInteger(days) || days < 1 || days > 365) throw new BadRequestException('days must be 1 to 365');
  const today = new Date(Date.now() + 7 * HOUR).toISOString().slice(0, 10);
  return new Date(Date.parse(`${today}T00:00:00+07:00`) - (days - 1) * 24 * HOUR);
}
const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

@Injectable()
export class BookingService {
  constructor(private readonly db: PrismaService) {}

  async customer(authorization?: string): Promise<Customer> {
    if (!authorization?.startsWith('Bearer ')) throw new UnauthorizedException('Sign in required');
    const origin = process.env.IDENTITY_SERVICE_URL;
    if (!origin) throw new ServiceUnavailableException('Identity service is not configured');
    let response: Response;
    try {
      response = await fetch(new URL('/v1/auth/me', origin), { headers: { authorization }, signal: AbortSignal.timeout(5000) });
    } catch { throw new ServiceUnavailableException('Identity service unavailable'); }
    if (!response.ok) throw new UnauthorizedException('Invalid session');
    const value = await response.json() as Customer;
    if (!value.customerId) throw new UnauthorizedException('Invalid identity response');
    return value;
  }

  async admin(authorization?: string): Promise<Customer> {
    const profile = await this.customer(authorization);
    if (profile.role !== 'ADMIN') throw new ForbiddenException('Admin access required');
    return profile;
  }

  async list(customerId: string) {
    return this.db.booking.findMany({ where: { customerId }, orderBy: { createdAt: 'desc' }, include: { review: true } });
  }

  async get(id: string, customerId: string) {
    const booking = await this.db.booking.findUnique({ where: { id }, include: { review: true } });
    if (!booking || booking.customerId !== customerId) throw new NotFoundException('Booking not found');
    return booking;
  }

  private async supply(path: string, body: unknown): Promise<any> {
    const origin = process.env.SUPPLY_SERVICE_URL;
    const key = process.env.INTERNAL_SERVICE_KEY;
    if (!origin || !key) throw new ServiceUnavailableException('Supply service is not configured');
    let response: Response;
    try {
      response = await fetch(new URL(path, origin), {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-service-key': key },
        body: JSON.stringify(body), signal: AbortSignal.timeout(8000),
      });
    } catch { throw new BadGatewayException('Inventory service unavailable'); }
    if (response.status === 400) throw new BadRequestException('This service does not accept that time or quantity');
    if (!response.ok) throw new ConflictException('Inventory is unavailable');
    return response.json();
  }

  async createInstant(customerId: string, idempotencyKey: string | undefined, body: any) {
    if (!idempotencyKey || idempotencyKey.length > 120) throw new BadRequestException('Idempotency-Key required');
    const requestHash = hash(body);
    const prior = await this.db.booking.findUnique({ where: { customerId_idempotencyKey: { customerId, idempotencyKey } } });
    if (prior) { if (prior.requestHash !== requestHash) throw new ConflictException('Idempotency key reused for another request'); return prior; }
    if (typeof body?.offeringId !== 'string' || !Number.isInteger(body?.quantity) || body.quantity < 1 || body.quantity > 20 || !Number.isFinite(Date.parse(body?.startsAt))) {
      throw new BadRequestException('Invalid offering, date or quantity');
    }
    const startsAt = new Date(body.startsAt);
    if (startsAt <= new Date()) throw new BadRequestException('Date must be in the future');
    const hold = await this.supply('/v1/holds', { offeringId: body.offeringId, dateTime: startsAt.toISOString(), quantity: body.quantity, idempotencyKey: `${customerId}:${idempotencyKey}` }) as Hold;
    if (!hold?.id || !Number.isSafeInteger(hold.totalPriceVnd) || hold.totalPriceVnd < 0 || !hold.category || !hold.cancellationPolicy) throw new BadGatewayException('Invalid inventory quote');
    try {
      return await this.db.$transaction(async tx => {
        const booking = await tx.booking.create({ data: {
          customerId, idempotencyKey, requestHash, kind: 'INSTANT', status: 'AWAITING_DEPOSIT', offeringId: body.offeringId,
          holdId: hold.id, startsAt, quantity: body.quantity, totalPriceVnd: hold.totalPriceVnd,
          depositVnd: Math.ceil(hold.totalPriceVnd * 0.2), holdExpiresAt: new Date(hold.expiresAt),
          category: hold.category, cancellationPolicy: hold.cancellationPolicy,
          listingId: hold.listingId, titleVi: hold.titleVi, titleEn: hold.titleEn, offeringTitleVi: hold.offeringTitleVi, offeringTitleEn: hold.offeringTitleEn,
        } });
        await tx.bookingAudit.create({ data: { bookingId: booking.id, actorId: customerId, action: 'CREATE_INSTANT', toStatus: booking.status } });
        await tx.outboxEvent.create({ data: { aggregateId: booking.id, type: 'booking.created', payload: { bookingId: booking.id, customerId } } });
        return booking;
      });
    } catch (error) {
      const existing = await this.db.booking.findUnique({ where: { customerId_idempotencyKey: { customerId, idempotencyKey } } });
      if (existing) { if (existing.requestHash !== requestHash) throw new ConflictException('Idempotency key reused for another request'); return existing; }
      await this.supply(`/v1/holds/${hold.id}/release`, {}).catch(() => undefined);
      throw error;
    }
  }

  async createRequest(customerId: string, idempotencyKey: string | undefined, body: any) {
    if (!idempotencyKey || idempotencyKey.length > 120) throw new BadRequestException('Idempotency-Key required');
    const requestHash = hash(body);
    const prior = await this.db.booking.findUnique({ where: { customerId_idempotencyKey: { customerId, idempotencyKey } } });
    if (prior) { if (prior.requestHash !== requestHash) throw new ConflictException('Idempotency key reused for another request'); return prior; }
    if (body?.startsAt !== undefined) return this.createSlotRequest(customerId, idempotencyKey, requestHash, body);
    if (typeof body?.message !== 'string' || body.message.trim().length < 10 || body.message.length > 2000) throw new BadRequestException('Describe your request (10–2000 characters)');
    const now = Date.now();
    return this.db.$transaction(async tx => {
      await this.limitRequests(tx, customerId);
      const booking = await tx.booking.create({ data: {
        customerId, idempotencyKey, requestHash, kind: 'REQUEST', status: 'PENDING_PARTNER', offeringId: typeof body.offeringId === 'string' ? body.offeringId : null,
        partnerDeadline: new Date(now + 60 * 60_000), adminDeadline: new Date(now + 120 * 60_000),
      } });
      await tx.conciergeRequest.create({ data: { id: booking.id, customerId, message: body.message.trim() } });
      await tx.bookingAudit.create({ data: { bookingId: booking.id, actorId: customerId, action: 'CREATE_REQUEST', toStatus: booking.status } });
      await tx.outboxEvent.create({ data: { aggregateId: booking.id, type: 'booking.requested', payload: { bookingId: booking.id, customerId } } });
      return booking;
    });
  }

  /** Request for a dated slot, paid directly to the partner. See ADR-003. */
  private async createSlotRequest(customerId: string, idempotencyKey: string, requestHash: string, body: unknown) {
    const input = parseSlotRequest(body);
    const hold = await this.supply('/v1/holds', { offeringId: input.offeringId, dateTime: input.startsAt.toISOString(), quantity: input.quantity, idempotencyKey: hash([customerId, idempotencyKey]) }) as Hold;
    if (!hold?.id || !Number.isSafeInteger(hold.totalPriceVnd) || hold.totalPriceVnd < 0 || !hold.category || !hold.cancellationPolicy) throw new BadGatewayException('Invalid inventory quote');
    try {
      // 15 minutes is meant for a checkout; a person has to answer this one.
      const extended = await this.supply(`/v1/holds/${hold.id}/extend`, {}) as Hold;
      const holdExpiresAt = new Date(extended.expiresAt);
      return await this.db.$transaction(async tx => {
        await this.limitRequests(tx, customerId);
        const booking = await tx.booking.create({ data: {
          customerId, idempotencyKey, requestHash, kind: 'REQUEST', status: 'PENDING_PARTNER', offeringId: input.offeringId,
          holdId: hold.id, holdExpiresAt, startsAt: input.startsAt, quantity: input.quantity, totalPriceVnd: hold.totalPriceVnd,
          category: hold.category, cancellationPolicy: hold.cancellationPolicy, listingId: hold.listingId, titleVi: hold.titleVi, titleEn: hold.titleEn, offeringTitleVi: hold.offeringTitleVi, offeringTitleEn: hold.offeringTitleEn,
          contactName: input.contactName, contactPhone: input.contactPhone, contactEmail: input.contactEmail, contactLocale: input.contactLocale, note: input.note,
          partnerDeadline: new Date(Date.now() + HOUR), adminDeadline: holdExpiresAt,
        } });
        await this.record(tx, booking.id, customerId, 'CREATE_REQUEST', null, 'PENDING_PARTNER', 'booking.requested');
        return booking;
      });
    } catch (error) {
      const existing = await this.db.booking.findUnique({ where: { customerId_idempotencyKey: { customerId, idempotencyKey } } });
      if (existing) { if (existing.requestHash !== requestHash) throw new ConflictException('Idempotency key reused for another request'); return existing; }
      await this.supply(`/v1/holds/${hold.id}/release`, {}).catch(() => undefined);
      throw error;
    }
  }

  private async limitRequests(tx: Prisma.TransactionClient, customerId: string): Promise<void> {
    // One at a time per customer, or parallel requests would all see the same count.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${customerId}))`;
    const open = await tx.booking.count({ where: { customerId, status: { in: OPEN_REQUEST } } });
    const today = await tx.booking.count({ where: { customerId, kind: 'REQUEST', createdAt: { gt: new Date(Date.now() - 24 * HOUR) } } });
    if (open >= MAX_OPEN_REQUESTS || today >= MAX_DAILY_REQUESTS) throw new HttpException('Too many booking requests', 429);
  }

  private async record(tx: Prisma.TransactionClient, bookingId: string, actorId: string, action: string, fromStatus: string | null, toStatus: string, event: string, extra: Record<string, number> = {}) {
    await tx.bookingAudit.create({ data: { bookingId, actorId, action, fromStatus, toStatus } });
    await tx.outboxEvent.create({ data: { aggregateId: bookingId, type: event, payload: { bookingId, ...extra } } });
  }

  /** Moves a booking only if nobody else moved it first. Returns false when the race was lost. */
  private async move(booking: { id: string; status: BookingStatus }, to: BookingStatus, actorId: string, action: string, event: string, data: Prisma.BookingUpdateManyMutationInput = {}, extra: Record<string, number> = {}): Promise<boolean> {
    return this.db.$transaction(async tx => {
      const moved = await tx.booking.updateMany({ where: { id: booking.id, status: booking.status }, data: { ...data, status: to } });
      if (!moved.count) return false;
      await this.record(tx, booking.id, actorId, action, booking.status, to, event, extra);
      return true;
    });
  }

  /** Best effort now; the maintenance job retries while the flag is set. */
  private async returnPlaces(id: string, holdId: string): Promise<void> {
    try {
      await this.supply(`/v1/holds/${holdId}/release`, {});
      await this.db.booking.update({ where: { id }, data: { holdReleasePending: false } });
    } catch { /* still flagged */ }
  }

  async cancel(id: string, customerId: string) {
    const booking = await this.get(id, customerId);
    return this.cancelBooking(booking, customerId, 'CUSTOMER', 'CANCEL', null);
  }

  private async cancelBooking(booking: Awaited<ReturnType<BookingService['get']>>, actorId: string, cancelledBy: 'CUSTOMER' | 'ADMIN', action: string, cancelReason: string | null) {
    const { id } = booking;
    if (!CANCELLABLE.includes(booking.status)) throw new ConflictException('Booking cannot be cancelled');
    if (booking.status === 'CONFIRMED' && booking.startsAt && booking.startsAt <= new Date()) throw new ConflictException('The service has already started');
    const percent = booking.startsAt && booking.category && booking.cancellationPolicy
      ? refundPercent({ category: booking.category as CancellationCategory, policy: booking.cancellationPolicy as 'FLEXIBLE' | 'NON_REFUNDABLE', startsAt: booking.startsAt, now: new Date(), partnerFault: cancelledBy === 'ADMIN' })
      : 0;
    const moved = await this.move(booking, 'CANCELLED', actorId, action, 'booking.cancelled', { cancelledAt: new Date(), cancelledBy, cancelReason, holdReleasePending: Boolean(booking.holdId) }, { refundPercent: percent });
    if (!moved) throw new ConflictException('Booking changed, reload and try again');
    if (booking.holdId) await this.returnPlaces(id, booking.holdId);
    return { booking: await this.db.booking.findUniqueOrThrow({ where: { id } }), estimatedRefundPercent: percent, refundStatus: 'NOT_INITIATED' };
  }

  async adminList(status?: string) {
    if (status && !(status in BookingStatus)) throw new BadRequestException('Unknown status');
    return this.db.booking.findMany({ where: status ? { status: status as BookingStatus } : {}, orderBy: { createdAt: 'desc' }, take: 200, include: { audits: { orderBy: { createdAt: 'asc' } }, review: { select: { rating: true, comment: true } } } });
  }

  /** How far bookings created in the last `days` days got, per listing. Counted from the records, with nothing about customers. */
  async stats(days?: string): Promise<ListingStats[]> {
    const found = await this.db.booking.findMany({
      where: { listingId: { not: null }, createdAt: { gte: daysAgo(days) } }, orderBy: { createdAt: 'asc' },
      select: { listingId: true, titleVi: true, status: true, review: { select: { rating: true } }, audits: { where: { toStatus: 'CONFIRMED' }, select: { id: true }, take: 1 } },
    });
    const byListing = new Map<string, typeof found>();
    for (const booking of found) byListing.set(booking.listingId!, [...(byListing.get(booking.listingId!) ?? []), booking]);
    return [...byListing].map(([listingId, group]) => {
      const ratings = group.flatMap((booking) => booking.review?.rating ?? []);
      return {
        listingId, titleVi: group.at(-1)!.titleVi, requested: group.length,
        // From the audit, so an order cancelled after it was confirmed still counts.
        confirmed: group.filter((booking) => booking.audits.length || booking.status === 'COMPLETED').length,
        completed: group.filter((booking) => booking.status === 'COMPLETED').length,
        reviews: ratings.length, rating: ratings.length ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length : null,
      };
    });
  }

  private async anyBooking(id: string) {
    const booking = await this.db.booking.findUnique({ where: { id }, include: { review: true } });
    if (!booking) throw new NotFoundException('Booking not found');
    return booking;
  }

  async adminConfirm(id: string, adminId: string): Promise<Awaited<ReturnType<BookingService['anyBooking']>>> {
    const booking = await this.anyBooking(id);
    if (booking.status === 'CONFIRMED') return booking;
    if (!OPEN_REQUEST.includes(booking.status)) throw new ConflictException('Booking is not waiting for confirmation');
    if (!booking.holdId || !booking.startsAt) throw new ConflictException('Concierge requests have no slot to confirm');
    if (booking.startsAt <= new Date()) throw new ConflictException('The requested time has passed');
    // Supply first: it refuses when the hold ran out, so places are never promised twice.
    await this.supply(`/v1/holds/${booking.holdId}/confirm`, {});
    if (!await this.move(booking, 'CONFIRMED', adminId, 'ADMIN_CONFIRM', 'booking.confirmed')) {
      const current = await this.anyBooking(id);
      if (current.status === 'CONFIRMED') return current;
      if (current.status === 'ESCALATED') return this.adminConfirm(id, adminId);
      // Cancelled or expired while we were confirming: give the places back.
      await this.db.booking.update({ where: { id }, data: { holdReleasePending: true } });
      await this.returnPlaces(id, booking.holdId);
      throw new ConflictException('Booking changed, reload and try again');
    }
    return this.anyBooking(id);
  }

  async adminCancel(id: string, adminId: string, body: any) {
    const reason = typeof body?.reason === 'string' ? body.reason.trim() : '';
    if (reason.length < 3 || reason.length > 500) throw new BadRequestException('A reason is required (3–500 characters)');
    return this.cancelBooking(await this.anyBooking(id), adminId, 'ADMIN', 'ADMIN_CANCEL', reason);
  }

  async adminDeliver(id: string, adminId: string) {
    const booking = await this.anyBooking(id);
    if (booking.status !== 'CONFIRMED') throw new ConflictException('Only confirmed bookings can be marked as delivered');
    if (!booking.startsAt || booking.startsAt > new Date()) throw new ConflictException('The service has not started yet');
    if (!await this.move(booking, 'SERVICE_DELIVERED', adminId, 'ADMIN_DELIVERED', 'booking.delivered', { deliveredAt: new Date() })) throw new ConflictException('Booking changed, reload and try again');
    return this.anyBooking(id);
  }

  /** Time-based transitions. Every step is conditional, so overlapping runs are harmless. */
  async runMaintenance(now = new Date()): Promise<void> {
    const batch = { take: 100, orderBy: { createdAt: 'asc' as const } };
    const expired = await this.db.booking.findMany({ ...batch, where: { status: { in: ['AWAITING_DEPOSIT', ...OPEN_REQUEST] }, holdId: { not: null }, holdExpiresAt: { lte: now } } });
    for (const booking of expired) await this.move(booking, 'EXPIRED', 'SYSTEM', 'EXPIRE', 'booking.expired', { holdReleasePending: true });
    const overdue = await this.db.booking.findMany({ ...batch, where: { status: 'PENDING_PARTNER', holdId: { not: null }, partnerDeadline: { lte: now } } });
    for (const booking of overdue) await this.move(booking, 'ESCALATED', 'SYSTEM', 'ESCALATE', 'booking.escalated');
    const delivered = await this.db.booking.findMany({ ...batch, where: { status: 'SERVICE_DELIVERED', deliveredAt: { lte: new Date(now.getTime() - 24 * HOUR) } } });
    for (const booking of delivered) await this.move(booking, 'COMPLETED', 'SYSTEM', 'COMPLETE', 'booking.completed', { completedAt: now });
    const pending = await this.db.booking.findMany({ ...batch, where: { holdReleasePending: true, holdId: { not: null } } });
    for (const booking of pending) await this.returnPlaces(booking.id, booking.holdId!);
  }

  async review(id: string, customerId: string, body: any) {
    const booking = await this.get(id, customerId);
    if (booking.status !== 'COMPLETED') throw new ConflictException('Review available after completion');
    if (!Number.isInteger(body?.rating) || body.rating < 1 || body.rating > 5 || typeof body?.comment !== 'string' || body.comment.length > 2000) throw new BadRequestException('Invalid review');
    return this.db.review.create({ data: { bookingId: id, customerId, rating: body.rating, comment: body.comment.trim() } }).catch((error) => {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ConflictException('Review already exists');
      throw error;
    });
  }

  async sandboxPayment(id: string, customerId: string) {
    const booking = await this.get(id, customerId);
    if (booking.status !== 'AWAITING_DEPOSIT') throw new ConflictException('Booking is not awaiting deposit');
    if (booking.holdExpiresAt && booking.holdExpiresAt <= new Date()) throw new ConflictException('Inventory hold expired');
    if (process.env.SEPAY_MODE !== 'sandbox' || !process.env.SEPAY_SANDBOX_MERCHANT_ID || !process.env.SEPAY_SANDBOX_SECRET_KEY || !process.env.PUBLIC_WEB_ORIGIN) throw new ServiceUnavailableException('Sandbox payment provider is not configured');
    return signedSandboxForm({ bookingId: id, customerId, amountVnd: booking.depositVnd ?? 0, merchantId: process.env.SEPAY_SANDBOX_MERCHANT_ID, secretKey: process.env.SEPAY_SANDBOX_SECRET_KEY, returnOrigin: process.env.PUBLIC_WEB_ORIGIN });
  }

  async sandboxIpn(secret: string | undefined, body: any) {
    if (process.env.SEPAY_MODE !== 'sandbox' || !validSecret(secret, process.env.SEPAY_SANDBOX_IPN_SECRET)) throw new UnauthorizedException('Invalid provider secret');
    if (!Number.isInteger(body?.timestamp) || Math.abs(Date.now() / 1000 - body.timestamp) > 300) throw new BadRequestException('Stale notification');
    if (body?.notification_type !== 'ORDER_PAID') return { success: true };
    const invoice = body?.order?.order_invoice_number;
    const transactionId = body?.transaction?.transaction_id;
    if (typeof invoice !== 'string' || !/^GOPU_[0-9a-f]{32}$/.test(invoice) || typeof transactionId !== 'string' || !transactionId) throw new BadRequestException('Invalid payment notification');
    const prior = await this.db.paymentEvent.findUnique({ where: { provider_providerEventId: { provider: 'SEPAY_SANDBOX', providerEventId: transactionId } } });
    if (prior) return { success: true };
    const id = invoice.slice(5).replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
    const booking = await this.db.booking.findUnique({ where: { id } });
    if (!booking || booking.status !== 'AWAITING_DEPOSIT' || !booking.holdId || !booking.holdExpiresAt || booking.holdExpiresAt < new Date()) throw new ConflictException('Booking is not payable');
    const amount = Number(body?.transaction?.transaction_amount);
    if (body?.order?.order_currency !== 'VND' || body?.transaction?.transaction_currency !== 'VND' || body?.transaction?.transaction_status !== 'APPROVED' || body?.order?.order_status !== 'CAPTURED' || amount !== booking.depositVnd || Number(body?.order?.order_amount) !== booking.depositVnd) throw new ConflictException('Payment does not match booking');
    await this.supply(`/v1/holds/${booking.holdId}/confirm`, {});
    await this.db.$transaction(async tx => {
      await tx.paymentEvent.create({ data: { provider: 'SEPAY_SANDBOX', providerEventId: transactionId, bookingId: id, amountVnd: amount } });
      await tx.booking.update({ where: { id, status: 'AWAITING_DEPOSIT' }, data: { status: 'CONFIRMED' } });
      await tx.bookingAudit.create({ data: { bookingId: id, actorId: 'SEPAY_SANDBOX', action: 'PAYMENT_CONFIRMED', fromStatus: 'AWAITING_DEPOSIT', toStatus: 'CONFIRMED' } });
      await tx.outboxEvent.create({ data: { aggregateId: id, type: 'booking.confirmed', payload: { bookingId: id } } });
    });
    return { success: true };
  }

  async submitProof(id: string, customerId: string) {
    await this.get(id, customerId);
    if (!process.env.PAYMENT_PRIVATE_STORAGE_URL) throw new ServiceUnavailableException('Private evidence storage is not configured');
    throw new ServiceUnavailableException('Proof upload requires a signed private storage adapter');
  }
}

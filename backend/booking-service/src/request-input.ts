import { BadRequestException } from '@nestjs/common';

export type SlotRequest = { offeringId: string; startsAt: Date; quantity: number; contactName: string; contactPhone: string; contactEmail: string | null; contactLocale: 'vi' | 'en'; note: string | null };

export function parseSlotRequest(value: unknown, now = new Date()): SlotRequest {
  const body = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  if (typeof body.offeringId !== 'string' || !body.offeringId || typeof body.startsAt !== 'string' || !Number.isFinite(Date.parse(body.startsAt)) ||
      !Number.isInteger(body.quantity) || Number(body.quantity) < 1 || Number(body.quantity) > 100) {
    throw new BadRequestException('Invalid offering, date or quantity');
  }
  const startsAt = new Date(body.startsAt);
  if (startsAt <= now) throw new BadRequestException('Date must be in the future');
  const contactName = typeof body.contactName === 'string' ? body.contactName.trim() : '';
  if (!contactName || contactName.length > 80) throw new BadRequestException('Contact name is required');
  // International visitors book too, so accept any plausible number rather than only +84.
  const contactPhone = typeof body.contactPhone === 'string' ? body.contactPhone.replace(/[\s().-]/g, '') : '';
  if (!/^\+?\d{8,15}$/.test(contactPhone)) throw new BadRequestException('A valid phone number is required');
  // Optional so that clients made before 0.7.0 keep working.
  const contactEmail = body.contactEmail === undefined || body.contactEmail === null ? '' : String(body.contactEmail).trim();
  if (contactEmail && (contactEmail.length > 254 || !/^[^\s@<>,;:"()]+@[^\s@<>,;:"()]+\.[^\s@<>,;:"()]+$/.test(contactEmail))) throw new BadRequestException('A valid email address is required');
  const note = typeof body.note === 'string' ? body.note.trim() : '';
  if (note.length > 500) throw new BadRequestException('Note is too long');
  return { offeringId: body.offeringId, startsAt, quantity: Number(body.quantity), contactName, contactPhone, contactEmail: contactEmail || null, contactLocale: body.contactLocale === 'en' ? 'en' : 'vi', note: note || null };
}

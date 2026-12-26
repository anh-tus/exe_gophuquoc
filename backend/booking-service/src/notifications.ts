import { Injectable, Logger } from '@nestjs/common';
import type { Booking } from '../generated/client';
import { PrismaService } from './prisma.service';

const MINUTE = 60_000;
/** Resend remembers an idempotency key for 24 hours; after that a retry could arrive twice, and the news is stale anyway. */
const LIFETIME = 24 * 60 * MINUTE;
const MAIL_ENV = ['RESEND_API_KEY', 'EMAIL_FROM', 'BOOKING_NOTIFY_EMAILS'];
const EVENTS = ['booking.requested', 'booking.escalated', 'booking.confirmed', 'booking.cancelled', 'booking.expired'];

type Message = { to: string[]; subject: string; text: string };
type Settings = { apiKey: string; from: string; admins: string[]; web: string; portal: string };

/** Email is optional, but half a configuration is a mistake: all of its names, or none. */
export const mailEnv = () => (MAIL_ENV.some((name) => process.env[name]?.trim()) ? MAIL_ENV : []);

function settings(): Settings | null {
  const [apiKey, from, admins] = MAIL_ENV.map((name) => process.env[name]?.trim() ?? '');
  if (!apiKey || !from || !admins) return null;
  return {
    apiKey, from, admins: admins.split(',').map((email) => email.trim()).filter(Boolean),
    web: process.env.PUBLIC_WEB_ORIGIN || 'http://localhost:3000', portal: process.env.OPERATIONS_PORTAL_ORIGIN || 'http://localhost:5174',
  };
}

const codeOf = (booking: Booking) => booking.id.slice(0, 8).toUpperCase();
const formatTime = (value: Date, locale: string) =>
  new Intl.DateTimeFormat(locale, { timeZone: 'Asia/Ho_Chi_Minh', weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(value);
const lines = (...parts: Array<string | false | null>) => parts.filter((part) => part !== false && part !== null).join('\n');

/** No name, phone or note: admins read those in the portal, behind sign-in. */
function adminMessage(title: string, booking: Booking, { admins, portal }: Settings): Message {
  const service = booking.titleVi ?? 'Yêu cầu hỗ trợ';
  return {
    to: admins,
    subject: `${title}: ${service}`,
    text: lines(
      `${title}.`, '',
      `Mã đơn: ${codeOf(booking)}`,
      `Dịch vụ: ${service}${booking.offeringTitleVi ? `, ${booking.offeringTitleVi}` : ''}`,
      booking.startsAt && `Giờ: ${formatTime(booking.startsAt, 'vi-VN')}`,
      `Số lượng: ${booking.quantity}`,
      booking.status !== 'CANCELLED' && booking.holdExpiresAt && `Giữ chỗ đến: ${formatTime(booking.holdExpiresAt, 'vi-VN')}`,
      '', `Mở trang quản trị: ${portal}`,
    ),
  };
}

const CUSTOMER_COPY = {
  vi: {
    confirmed: ['Đơn đã được xác nhận', 'Bạn trả tiền trực tiếp cho nhà cung cấp khi dùng dịch vụ. GOPU không thu tiền.'],
    cancelled: ['Đơn đã bị hủy', 'GOPU rất tiếc vì không thể giữ đơn này. Bạn có thể chọn giờ hoặc dịch vụ khác trên website.'],
    expired: ['Đơn đã hết hạn', 'Đơn chưa được xác nhận kịp nên chỗ giữ đã được trả lại. Bạn có thể gửi yêu cầu mới trên website.'],
    code: 'Mã đơn', service: 'Dịch vụ', time: 'Giờ (Phú Quốc)', quantity: 'Số lượng', total: 'Tổng dự kiến', reason: 'Lý do', view: 'Xem đơn',
  },
  en: {
    confirmed: ['Your booking is confirmed', 'You pay the provider directly when you use the service. GOPU does not charge you.'],
    cancelled: ['Your booking was cancelled', 'We are sorry that this booking cannot go ahead. You can pick another time or service on the website.'],
    expired: ['Your booking request expired', 'It was not confirmed in time, so the places were released. You can send a new request on the website.'],
    code: 'Booking code', service: 'Service', time: 'Time (Phu Quoc)', quantity: 'Quantity', total: 'Estimated total', reason: 'Reason', view: 'View booking',
  },
};

function customerMessage(kind: 'confirmed' | 'cancelled' | 'expired', booking: Booking, { web }: Settings): Message | null {
  if (!booking.contactEmail) return null;
  const lang = booking.contactLocale === 'en' ? 'en' : 'vi';
  const locale = lang === 'en' ? 'en-GB' : 'vi-VN';
  const t = CUSTOMER_COPY[lang];
  const [title, body] = t[kind];
  const service = lang === 'en' ? booking.titleEn : booking.titleVi;
  const offering = lang === 'en' ? booking.offeringTitleEn : booking.offeringTitleVi;
  return {
    to: [booking.contactEmail],
    subject: `${title}: ${service ?? codeOf(booking)}`,
    text: lines(
      `${title}.`, '',
      `${t.code}: ${codeOf(booking)}`,
      service && `${t.service}: ${service}${offering ? `, ${offering}` : ''}`,
      booking.startsAt && `${t.time}: ${formatTime(booking.startsAt, locale)}`,
      `${t.quantity}: ${booking.quantity}`,
      booking.totalPriceVnd !== null && `${t.total}: ${new Intl.NumberFormat(locale).format(booking.totalPriceVnd)} VND`,
      kind === 'cancelled' && booking.cancelReason && `${t.reason}: ${booking.cancelReason}`,
      '', body, '', `${t.view}: ${web}/?view=requests&lang=${lang}`,
    ),
  };
}

/** Null when nobody needs to hear it, or when the booking has moved on since. */
function messageFor(type: string, booking: Booking, config: Settings): Message | null {
  const { status } = booking;
  if (type === 'booking.requested') return status === 'PENDING_PARTNER' ? adminMessage('Đơn mới cần xác nhận', booking, config) : null;
  if (type === 'booking.escalated') return status === 'ESCALATED' ? adminMessage('Đơn chờ quá 60 phút', booking, config) : null;
  if (type === 'booking.confirmed') return status === 'CONFIRMED' ? customerMessage('confirmed', booking, config) : null;
  if (type === 'booking.expired') return customerMessage('expired', booking, config);
  // A customer who cancels already knows. The address is typed, not verified, so nothing is sent on their action alone.
  if (type === 'booking.cancelled') return booking.cancelledBy === 'CUSTOMER' ? adminMessage('Khách đã hủy đơn', booking, config) : customerMessage('cancelled', booking, config);
  return null;
}

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(private readonly db: PrismaService) {}

  /** At least once from here; the event ID lets Resend drop a repeat. */
  async deliver(now = new Date()): Promise<void> {
    const config = settings();
    if (!config) return;
    const events = await this.db.outboxEvent.findMany({
      where: { deliveredAt: null, type: { in: EVENTS }, createdAt: { gt: new Date(now.getTime() - LIFETIME) } }, orderBy: { createdAt: 'asc' }, take: 500,
    });
    let failures = 0;
    for (const event of events) {
      // Tries fall 0, 1, 3, 7, 15… minutes after the event.
      if (now.getTime() < event.createdAt.getTime() + (2 ** event.attempts - 1) * MINUTE) continue;
      const claimed = await this.db.outboxEvent.updateMany({ where: { id: event.id, deliveredAt: null, attempts: event.attempts }, data: { attempts: { increment: 1 } } });
      if (!claimed.count) continue;
      try {
        const booking = await this.db.booking.findUnique({ where: { id: event.aggregateId } });
        const message = booking && messageFor(event.type, booking, config);
        if (message) await this.send(config, event.id, message);
        await this.db.outboxEvent.update({ where: { id: event.id }, data: { deliveredAt: new Date() } });
      } catch (error) {
        this.logger.error(`Email for event ${event.id} failed on try ${event.attempts + 1}: ${error instanceof MailError ? error.message : error instanceof Error ? error.name : 'unknown error'}`);
        // Probably an outage: leave the rest for the next minute.
        failures += 1;
        if (failures === 3) return;
      }
    }
  }

  private async send(config: Settings, eventId: string, { to, subject, text }: Message): Promise<void> {
    const response = await fetch(process.env.RESEND_API_URL || 'https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${config.apiKey}`, 'content-type': 'application/json', 'idempotency-key': eventId },
      body: JSON.stringify({ from: config.from, to, subject: subject.replace(/\s+/g, ' '), text }),
      signal: AbortSignal.timeout(10_000),
    });
    // The answer can repeat the address, so only its status is kept.
    if (!response.ok) throw new MailError(`HTTP ${response.status}`);
  }
}

class MailError extends Error {}

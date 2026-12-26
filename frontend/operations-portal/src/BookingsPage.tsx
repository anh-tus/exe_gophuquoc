import { useCallback, useEffect, useState } from 'react';
import { Alert, App, Button, Empty, Input, Modal, Popconfirm, Segmented, Spin } from 'antd';
import { cancelBooking, confirmBooking, deliverBooking, errorText, formatDateTime, formatDay, formatTime, formatVnd, listBookings, STATUS_LABELS, type Booking, type BookingStatus } from './api';
import type { Run } from './session';

/** The first view is the work queue: everything a customer is waiting on, late answers included. */
const VIEWS: Array<{ value: string; label: string; statuses: BookingStatus[] }> = [
  { value: 'todo', label: 'Cần xử lý', statuses: ['PENDING_PARTNER', 'ESCALATED'] },
  { value: 'confirmed', label: 'Đã xác nhận', statuses: ['CONFIRMED'] },
  { value: 'served', label: 'Đã phục vụ', statuses: ['SERVICE_DELIVERED', 'COMPLETED'] },
  { value: 'closed', label: 'Đã hủy, hết hạn', statuses: ['CANCELLED', 'EXPIRED'] },
  { value: 'all', label: 'Tất cả', statuses: [] },
];
const ACTIONS: Record<string, string> = {
  CREATE_REQUEST: 'Khách gửi yêu cầu', ESCALATE: 'Quá 60 phút chưa phản hồi', EXPIRE: 'Hết hạn giữ chỗ', CANCEL: 'Khách hủy',
  ADMIN_CONFIRM: 'Admin xác nhận', ADMIN_CANCEL: 'Admin hủy', ADMIN_DELIVERED: 'Admin ghi nhận đã phục vụ', COMPLETE: 'Hoàn thành',
};
const isOpen = (booking: Booking) => booking.status === 'PENDING_PARTNER' || booking.status === 'ESCALATED';
const started = (booking: Booking) => Boolean(booking.startsAt && new Date(booking.startsAt) <= new Date());
/** Holds that run out first come first; requests without a hold go last. */
const byDeadline = (a: Booking, b: Booking) => (a.holdExpiresAt ?? '9').localeCompare(b.holdExpiresAt ?? '9');

function timeLeft(iso: string) {
  const minutes = Math.max(0, Math.round((new Date(iso).getTime() - Date.now()) / 60_000));
  return minutes >= 60 ? `${Math.floor(minutes / 60)} giờ ${minutes % 60} phút` : `${minutes} phút`;
}

export default function BookingsPage({ run }: { run: Run }) {
  const { message } = App.useApp();
  const [view, setView] = useState('todo');
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [cancelling, setCancelling] = useState<Booking | null>(null);
  const [reason, setReason] = useState('');

  const load = useCallback(async () => {
    const { statuses } = VIEWS.find((item) => item.value === view) ?? VIEWS[0];
    try {
      const groups = await run((token) => Promise.all(statuses.length ? statuses.map((status) => listBookings(token, status)) : [listBookings(token)]));
      setError('');
      const found = groups.flat();
      return view === 'todo' ? found.sort(byDeadline) : found;
    } catch (failure) {
      setError(errorText(failure));
      return null;
    }
  }, [run, view]);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      const value = await load();
      if (!active) return;
      if (value) setBookings(value);
      setLoading(false);
    };
    setLoading(true);
    setBookings([]);
    void refresh();
    const timer = window.setInterval(() => void refresh(), 20_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [load]);

  const act = async (id: string, action: (token: string) => Promise<unknown>, done: string) => {
    setBusy(id);
    try {
      await run(action);
      message.success(done);
    } catch (failure) {
      message.error(errorText(failure));
    }
    const value = await load();
    if (value) setBookings(value);
    setBusy('');
  };

  return (
    <>
      <div className="page-head">
        <h1>Đơn đặt</h1>
        {view === 'todo' && !loading && !error && <p className="muted">{bookings.length ? `${bookings.length} đơn đang chờ trả lời` : ''}</p>}
      </div>
      <div style={{ overflowX: 'auto' }}>
        <Segmented value={view} onChange={setView} options={VIEWS.map(({ value, label }) => ({ value, label }))} />
      </div>
      {error && <Alert style={{ marginTop: 16 }} type="error" showIcon message={error} />}
      {loading && <Spin style={{ display: 'block', margin: '48px auto' }} />}
      {!loading && !error && !bookings.length && <Empty style={{ margin: '48px 0' }} image={Empty.PRESENTED_IMAGE_SIMPLE} description={view === 'todo' ? 'Không còn đơn nào chờ trả lời' : 'Không có đơn nào'} />}

      <ul className="orders">
        {bookings.map((booking) => (
          <li key={booking.id} className={`order ${booking.status === 'ESCALATED' ? 'urgent' : ''}`}>
            <div className="order-when">
              {booking.startsAt ? <><strong>{formatTime(booking.startsAt)}</strong>{formatDay(booking.startsAt)}</> : 'Chưa chọn giờ'}
            </div>
            <div>
              <h2>{booking.titleVi ?? 'Yêu cầu hỗ trợ'}</h2>
              {booking.offeringTitleVi && <p><strong>{booking.offeringTitleVi}</strong></p>}
              <p>Số lượng {booking.quantity}{booking.totalPriceVnd !== null && <>, tổng <strong>{formatVnd(booking.totalPriceVnd)}</strong></>}</p>
              {booking.message && <p>{booking.message}</p>}
              <p className="order-state">{STATUS_LABELS[booking.status]}</p>
              {isOpen(booking) && booking.holdExpiresAt && <p>Còn giữ chỗ {timeLeft(booking.holdExpiresAt)}</p>}
              {booking.cancelReason && <p>Lý do: {booking.cancelReason}</p>}
              {booking.review && <p><strong>Khách chấm {booking.review.rating}/5 sao.</strong> {booking.review.comment}</p>}
            </div>
            <div>
              <p><strong>{booking.contactName ?? 'Chưa có tên khách'}</strong></p>
              {booking.contactPhone && <p><a href={`tel:${booking.contactPhone}`}>{booking.contactPhone}</a></p>}
              {booking.contactEmail && <p><a href={`mailto:${booking.contactEmail}`}>{booking.contactEmail}</a></p>}
              {booking.note && <p className="muted">{booking.note}</p>}
            </div>
            <div className="order-actions">
              {isOpen(booking) && booking.holdId && (
                <Popconfirm title="Đối tác đã nhận đơn này?" okText="Xác nhận" cancelText="Chưa" onConfirm={() => act(booking.id, (token) => confirmBooking(token, booking.id), 'Đã xác nhận đơn')}>
                  <Button type="primary" loading={busy === booking.id}>Xác nhận</Button>
                </Popconfirm>
              )}
              {booking.status === 'CONFIRMED' && started(booking) && (
                <Button type="primary" loading={busy === booking.id} onClick={() => act(booking.id, (token) => deliverBooking(token, booking.id), 'Đã ghi nhận')}>Đã phục vụ</Button>
              )}
              {(isOpen(booking) || (booking.status === 'CONFIRMED' && !started(booking))) && (
                <Button danger disabled={busy === booking.id} onClick={() => { setReason(''); setCancelling(booking); }}>{isOpen(booking) ? 'Từ chối' : 'Hủy đơn'}</Button>
              )}
            </div>
            <details>
              <summary>Mã {booking.id.slice(0, 8).toUpperCase()}, xem nhật ký</summary>
              <ol>{booking.audits.map((audit) => <li key={audit.id}>{formatDateTime(audit.createdAt)}: {ACTIONS[audit.action] ?? audit.action}</li>)}</ol>
            </details>
          </li>
        ))}
      </ul>

      <Modal
        open={Boolean(cancelling)}
        title={`Hủy đơn ${cancelling?.titleVi ?? ''}`}
        okText="Hủy đơn"
        cancelText="Quay lại"
        okButtonProps={{ danger: true, disabled: reason.trim().length < 3 }}
        onCancel={() => setCancelling(null)}
        onOk={async () => {
          if (!cancelling) return;
          const { id } = cancelling;
          setCancelling(null);
          await act(id, (token) => cancelBooking(token, id, reason.trim()), 'Đã hủy đơn và trả chỗ');
        }}
      >
        <label htmlFor="cancel-reason">Lý do (khách sẽ thấy nội dung này)</label>
        <Input.TextArea id="cancel-reason" rows={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
      </Modal>
    </>
  );
}

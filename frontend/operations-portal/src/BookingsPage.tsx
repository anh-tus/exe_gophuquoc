import { useCallback, useEffect, useState } from 'react';
import { Alert, App, Button, Input, Modal, Popconfirm, Segmented, Space, Table, Tag, Timeline, Typography } from 'antd';
import { cancelBooking, confirmBooking, deliverBooking, errorText, formatDateTime, formatVnd, listBookings, STATUS_LABELS, type Booking, type BookingStatus } from './api';
import type { Run } from './session';

const FILTERS: Array<BookingStatus | 'ALL'> = ['PENDING_PARTNER', 'ESCALATED', 'CONFIRMED', 'SERVICE_DELIVERED', 'COMPLETED', 'CANCELLED', 'EXPIRED', 'ALL'];
const COLORS: Partial<Record<BookingStatus, string>> = { PENDING_PARTNER: 'gold', ESCALATED: 'red', CONFIRMED: 'green', SERVICE_DELIVERED: 'blue', COMPLETED: 'blue' };
const ACTIONS: Record<string, string> = {
  CREATE_REQUEST: 'Khách gửi yêu cầu', ESCALATE: 'Quá 60 phút chưa phản hồi', EXPIRE: 'Hết hạn giữ chỗ', CANCEL: 'Khách hủy',
  ADMIN_CONFIRM: 'Admin xác nhận', ADMIN_CANCEL: 'Admin hủy', ADMIN_DELIVERED: 'Admin ghi nhận đã phục vụ', COMPLETE: 'Hoàn thành',
};
const isOpen = (booking: Booking) => booking.status === 'PENDING_PARTNER' || booking.status === 'ESCALATED';
const started = (booking: Booking) => Boolean(booking.startsAt && new Date(booking.startsAt) <= new Date());

export default function BookingsPage({ run }: { run: Run }) {
  const { message } = App.useApp();
  const [filter, setFilter] = useState<BookingStatus | 'ALL'>('PENDING_PARTNER');
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [cancelling, setCancelling] = useState<Booking | null>(null);
  const [reason, setReason] = useState('');

  const load = useCallback(async () => {
    try {
      const value = await run((token) => listBookings(token, filter === 'ALL' ? undefined : filter));
      setError('');
      return value;
    } catch (reasonForFailure) {
      setError(errorText(reasonForFailure));
      return null;
    }
  }, [run, filter]);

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
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <div style={{ overflowX: 'auto' }}>
        <Segmented value={filter} onChange={setFilter} options={FILTERS.map((value) => ({ value, label: value === 'ALL' ? 'Tất cả' : STATUS_LABELS[value] }))} />
      </div>
      {error && <Alert type="error" showIcon message={error} />}
      <Table<Booking>
        rowKey="id"
        loading={loading}
        dataSource={bookings}
        scroll={{ x: 960 }}
        pagination={{ pageSize: 20, hideOnSinglePage: true }}
        locale={{ emptyText: 'Không có đơn nào ở trạng thái này' }}
        expandable={{
          expandedRowRender: (booking) => (
            <Timeline items={booking.audits.map((audit) => ({ children: `${formatDateTime(audit.createdAt)} · ${ACTIONS[audit.action] ?? audit.action}` }))} />
          ),
        }}
        columns={[
          {
            title: 'Dịch vụ',
            render: (_, booking) => (
              <>
                <Typography.Text strong>{booking.titleVi ?? 'Yêu cầu hỗ trợ'}</Typography.Text>
                <br />
                <Typography.Text type="secondary">{booking.id.slice(0, 8).toUpperCase()}</Typography.Text>
                {booking.message && <div>{booking.message}</div>}
              </>
            ),
          },
          { title: 'Thời gian', render: (_, booking) => (booking.startsAt ? formatDateTime(booking.startsAt) : '—') },
          { title: 'SL', dataIndex: 'quantity', align: 'right' },
          { title: 'Tổng', align: 'right', render: (_, booking) => (booking.totalPriceVnd === null ? '—' : formatVnd(booking.totalPriceVnd)) },
          {
            title: 'Khách',
            render: (_, booking) => (
              <>
                {booking.contactName ?? '—'}
                {booking.contactPhone && <div><a href={`tel:${booking.contactPhone}`}>{booking.contactPhone}</a></div>}
                {booking.note && <Typography.Text type="secondary">{booking.note}</Typography.Text>}
              </>
            ),
          },
          {
            title: 'Trạng thái',
            render: (_, booking) => (
              <>
                <Tag color={COLORS[booking.status]}>{STATUS_LABELS[booking.status]}</Tag>
                {isOpen(booking) && booking.holdExpiresAt && <div><Typography.Text type="secondary">Giữ chỗ đến {formatDateTime(booking.holdExpiresAt)}</Typography.Text></div>}
                {booking.cancelReason && <div>{booking.cancelReason}</div>}
              </>
            ),
          },
          {
            title: 'Thao tác',
            render: (_, booking) => (
              <Space>
                {isOpen(booking) && booking.holdId && (
                  <Popconfirm title="Đối tác đã nhận đơn này?" okText="Xác nhận" cancelText="Chưa" onConfirm={() => act(booking.id, (token) => confirmBooking(token, booking.id), 'Đã xác nhận đơn')}>
                    <Button type="primary" loading={busy === booking.id}>Xác nhận</Button>
                  </Popconfirm>
                )}
                {booking.status === 'CONFIRMED' && started(booking) && (
                  <Button loading={busy === booking.id} onClick={() => act(booking.id, (token) => deliverBooking(token, booking.id), 'Đã ghi nhận')}>Đã phục vụ</Button>
                )}
                {(isOpen(booking) || (booking.status === 'CONFIRMED' && !started(booking))) && (
                  <Button danger disabled={busy === booking.id} onClick={() => { setReason(''); setCancelling(booking); }}>{isOpen(booking) ? 'Từ chối' : 'Hủy'}</Button>
                )}
              </Space>
            ),
          },
        ]}
      />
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
    </Space>
  );
}

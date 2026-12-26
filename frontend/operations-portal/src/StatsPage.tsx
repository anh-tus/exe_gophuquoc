import { useEffect, useState } from 'react';
import { Alert, Segmented, Table } from 'antd';
import { bookingStats, errorText, listingViews, listListings } from './api';
import { joinFunnel, share, type FunnelRow, type Totals } from './funnel';
import type { Run } from './session';

const PERIODS = [{ value: 7, label: '7 ngày' }, { value: 30, label: '30 ngày' }, { value: 90, label: '90 ngày' }];
const formatRating = (rating: number | null, reviews: number) => (rating === null ? 'Chưa có' : `${rating.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} (${reviews})`);

export default function StatsPage({ run }: { run: Run }) {
  const [days, setDays] = useState(30);
  const [funnel, setFunnel] = useState<{ rows: FunnelRow[]; total: Totals } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setFunnel(null);
    setError('');
    run((token) => Promise.all([listListings(token), listingViews(token, days), bookingStats(token, days)]))
      .then(([listings, views, bookings]) => {
        if (active) setFunnel(joinFunnel(new Map(listings.map((listing) => [listing.id, listing.titleVi])), views, bookings));
      })
      .catch((failure) => {
        if (active) setError(errorText(failure));
      });
    return () => {
      active = false;
    };
  }, [run, days]);

  const total = funnel?.total;
  const steps: Array<[string, number, string]> = total ? [
    ['Lượt xem', total.views, ''],
    ['Đơn đã gửi', total.requested, share(total.requested, total.views) && `${share(total.requested, total.views)} lượt xem`],
    ['Được xác nhận', total.confirmed, share(total.confirmed, total.requested) && `${share(total.confirmed, total.requested)} số đơn`],
    ['Hoàn thành', total.completed, share(total.completed, total.requested) && `${share(total.completed, total.requested)} số đơn`],
  ] : [];

  return (
    <>
      <div className="page-head">
        <h1>Số liệu</h1>
        <Segmented value={days} onChange={setDays} options={PERIODS} />
      </div>
      {error && <Alert type="error" showIcon message={error} />}
      {total && (
        <dl className="funnel">
          {steps.map(([label, count, note]) => <div key={label}><dt>{label}</dt><dd>{count.toLocaleString('vi-VN')}</dd><p className="muted">{note}</p></div>)}
        </dl>
      )}
      {!error && (
        <Table<FunnelRow>
          rowKey="listingId"
          loading={!funnel}
          dataSource={funnel?.rows}
          scroll={{ x: 720 }}
          locale={{ emptyText: 'Chưa có lượt xem hay đơn nào trong khoảng này' }}
          pagination={{ pageSize: 20, hideOnSinglePage: true }}
          columns={[
            { title: 'Dịch vụ', dataIndex: 'title' },
            { title: 'Lượt xem', dataIndex: 'views', align: 'right' },
            { title: 'Đơn đã gửi', dataIndex: 'requested', align: 'right' },
            { title: 'Được xác nhận', dataIndex: 'confirmed', align: 'right' },
            { title: 'Hoàn thành', dataIndex: 'completed', align: 'right' },
            { title: 'Đánh giá', align: 'right', render: (_, row) => formatRating(row.rating, row.reviews) },
          ]}
        />
      )}
      <p className="muted">Lượt xem tính một lần mỗi ngày cho mỗi tab trình duyệt, nên một khách có thể được tính nhiều lần. Đơn tính theo ngày khách gửi; đơn được xác nhận rồi hủy vẫn nằm trong “Được xác nhận”.</p>
    </>
  );
}

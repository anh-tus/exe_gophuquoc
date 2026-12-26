import { useCallback, useEffect, useState } from 'react';
import { Alert, App, Button, Drawer, Form, Input, InputNumber, Modal, Select, Space, Switch, Table, Tag, Typography } from 'antd';
import {
  CATEGORY_LABELS, createListing, createOffering, createSchedule, errorText, formatDateTime, formatVnd, listListings, saveSlot, updateListing, updateOffering,
  type Category, type Listing, type ListingStatus, type Offering, type Slot,
} from './api';
import { CANCELLATION, fromListing, InfoFields, OfferingFields, TermsFields, toInfo, toTerms, type InfoForm, type ListingForm, type OfferingForm, type TermsForm } from './ListingFields';
import ScheduleModal from './ScheduleModal';
import { missingToPublish, plainText } from './input';
import type { Run } from './session';

type Act = <T>(action: (token: string) => Promise<T>, done: string | ((result: T) => string)) => Promise<boolean>;
const STATUS: Record<ListingStatus, string> = { DRAFT: 'Nháp', PUBLISHED: 'Đang bán', ARCHIVED: 'Ngừng bán' };
const required = [{ required: true, whitespace: true, message: 'Bắt buộc' }];

function SlotTable({ offering, act }: { offering: Offering; act: Act }) {
  const [when, setWhen] = useState('');
  const [capacity, setCapacity] = useState<number | null>(offering.capacity);
  const save = (slot: Pick<Slot, 'dateTime' | 'capacity' | 'blocked'>) => act((token) => saveSlot(token, offering.id, slot), 'Đã lưu lịch');
  const [scheduling, setScheduling] = useState(false);
  return (
    <Space direction="vertical" style={{ width: '100%' }}>
      <Button onClick={() => setScheduling(true)}>Tạo lịch nhiều ngày</Button>
      {scheduling && (
        <ScheduleModal
          offering={offering}
          onClose={() => setScheduling(false)}
          onSave={(schedule) => act(
            (token) => createSchedule(token, offering.id, schedule),
            ({ created, existing }) => `Đã thêm ${created} giờ${existing ? `, giữ nguyên ${existing} giờ đã có` : ''}`,
          )}
        />
      )}
      <Space wrap>
        {/* The value has no zone; the partner always means Phu Quoc time. */}
        <Input aria-label="Ngày giờ mới (giờ Phú Quốc)" type="datetime-local" value={when} onChange={(event) => setWhen(event.target.value)} />
        <InputNumber aria-label="Số chỗ" min={0} max={offering.capacity} precision={0} value={capacity} onChange={setCapacity} />
        <Button disabled={!when || capacity === null} onClick={() => save({ dateTime: `${when}:00+07:00`, capacity: capacity ?? 0, blocked: false })}>Thêm một giờ</Button>
      </Space>
      <Table<Slot>
        size="small"
        rowKey="id"
        dataSource={offering.slots}
        pagination={{ pageSize: 10, hideOnSinglePage: true, showSizeChanger: false }}
        locale={{ emptyText: 'Chưa có lịch nào' }}
        columns={[
          { title: 'Giờ bắt đầu', render: (_, slot) => formatDateTime(slot.dateTime) },
          {
            title: 'Số chỗ',
            render: (_, slot) => (
              <InputNumber
                key={slot.capacity}
                aria-label="Số chỗ"
                min={0}
                max={offering.capacity}
                precision={0}
                defaultValue={slot.capacity}
                onBlur={(event) => {
                  const value = Number(event.target.value);
                  if (event.target.value && value !== slot.capacity) void save({ ...slot, capacity: value });
                }}
              />
            ),
          },
          { title: 'Mở bán', render: (_, slot) => <Switch aria-label="Mở bán" checked={!slot.blocked} onChange={(open) => save({ ...slot, blocked: !open })} /> },
        ]}
      />
    </Space>
  );
}

export default function ListingsPage({ run }: { run: Run }) {
  const { message } = App.useApp();
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [offeringFor, setOfferingFor] = useState<Listing | null>(null);
  const [pricing, setPricing] = useState<Offering | null>(null);
  const [price, setPrice] = useState<number | null>(null);
  const [visiting, setVisiting] = useState<Listing | null>(null);
  const [detailing, setDetailing] = useState<Offering | null>(null);
  const [listingForm] = Form.useForm<ListingForm>();
  const [offeringForm] = Form.useForm<{ offering: OfferingForm }>();
  const [visitForm] = Form.useForm<InfoForm>();
  const [termsForm] = Form.useForm<TermsForm>();

  const load = useCallback(async () => {
    try {
      setListings(await run(listListings));
      setError('');
    } catch (failure) {
      setError(errorText(failure));
    }
    setLoading(false);
  }, [run]);

  useEffect(() => {
    void load();
  }, [load]);

  const act: Act = async (action, done) => {
    let ok = true;
    try {
      const result = await run(action);
      message.success(typeof done === 'string' ? done : done(result));
    } catch (failure) {
      ok = false;
      message.error(errorText(failure));
    }
    await load();
    return ok;
  };

  // Read from the list, so the drawer follows every reload.
  const open = listings.find((listing) => listing.id === openId);
  const needle = plainText(search.trim());
  const shown = listings.filter((listing) => plainText(`${listing.titleVi} ${listing.area}`).includes(needle));

  return (
    <>
      <div className="page-head">
        <h1>Dịch vụ và lịch</h1>
        <Button type="primary" onClick={() => setCreating(true)}>Thêm dịch vụ</Button>
      </div>
      <Input.Search allowClear aria-label="Tìm dịch vụ" placeholder="Tìm theo tên hoặc khu vực" value={search} onChange={(event) => setSearch(event.target.value)} style={{ maxWidth: 360, marginBottom: 16 }} />
      {error && <Alert style={{ marginBottom: 16 }} type="error" showIcon message={error} />}
      <Table<Listing>
        rowKey="id"
        loading={loading}
        dataSource={shown}
        scroll={{ x: 760 }}
        locale={{ emptyText: needle ? 'Không có dịch vụ nào khớp' : 'Chưa có dịch vụ nào' }}
        pagination={{ pageSize: 20, hideOnSinglePage: true }}
        columns={[
          {
            title: 'Dịch vụ',
            render: (_, listing) => <>{listing.titleVi} {listing.partnerRef === 'DEMO' && <Tag color="gold">Dữ liệu mẫu</Tag>}</>,
          },
          { title: 'Danh mục', render: (_, listing) => CATEGORY_LABELS[listing.category] },
          { title: 'Khu vực', dataIndex: 'area' },
          {
            title: 'Trạng thái',
            render: (_, listing) => (
              <Select<ListingStatus>
                aria-label="Trạng thái"
                style={{ width: 130 }}
                value={listing.status}
                options={(Object.keys(STATUS) as ListingStatus[]).map((value) => ({ value, label: STATUS[value] }))}
                onChange={(status) => {
                  const missing = status === 'PUBLISHED' ? missingToPublish(listing) : [];
                  if (missing.length) message.warning(`Chưa đăng bán được. Còn thiếu: ${missing.join(', ')}.`, 6);
                  else void act((token) => updateListing(token, listing.id, { status }), 'Đã cập nhật trạng thái');
                }}
              />
            ),
          },
          { title: 'Gói', align: 'right', render: (_, listing) => <Button aria-label={`Gói và lịch của ${listing.titleVi}`} onClick={() => setOpenId(listing.id)}>{listing.offerings.length} gói, xem lịch</Button> },
        ]}
      />

      <Drawer open={Boolean(open)} width={640} title={open?.titleVi} onClose={() => setOpenId(null)} extra={<Space><Button onClick={() => open && setVisiting(open)}>Sửa thông tin</Button><Button onClick={() => open && setOfferingFor(open)}>Thêm gói</Button></Space>}>
        {open && <p className="muted">Ảnh: {open.imageUrl ? 'có' : 'chưa có'}. Tọa độ: {open.latitude === null ? 'chưa có' : 'có'}. Điểm hẹn: {open.meetingPointVi ?? 'chưa có'}. Độ tuổi: {open.minAge === null ? 'chưa có' : open.minAge === 0 ? 'mọi lứa tuổi' : `từ ${open.minAge} tuổi`}.</p>}
        {!open?.offerings.length && <p>Chưa có gói nào. Thêm một gói để bắt đầu nhận đơn.</p>}
        {open?.offerings.map((offering) => (
          <section key={offering.id} className="offering">
            <h3>{offering.titleVi}</h3>
            <p className="muted">Mỗi đơn từ {offering.minGuests} đến {offering.maxGuests}, sức chứa {offering.capacity} mỗi giờ. {CANCELLATION[offering.cancellation]}. {offering.includesVi.length ? `Đã gồm: ${offering.includesVi.join(', ')}` : 'Chưa có danh sách đã gồm trong giá'}.</p>
            <div className="row">
              <strong>{formatVnd(offering.unitPriceVnd)}</strong>
              <Button onClick={() => { setPrice(offering.unitPriceVnd); setPricing(offering); }}>Sửa giá</Button>
              <Button onClick={() => setDetailing(offering)}>Sửa điều kiện</Button>
              <span><Switch aria-label="Mở bán gói" checked={offering.active} onChange={(active) => act((token) => updateOffering(token, offering.id, { active }), 'Đã cập nhật gói')} /> {offering.active ? 'Đang mở bán' : 'Đang tạm dừng'}</span>
            </div>
            <SlotTable offering={offering} act={act} />
          </section>
        ))}
      </Drawer>

      <Modal open={Boolean(pricing)} title={`Giá: ${pricing?.titleVi ?? ''}`} okText="Lưu" cancelText="Đóng" okButtonProps={{ disabled: price === null }} onCancel={() => setPricing(null)}
        onOk={async () => {
          if (pricing && price !== null && await act((token) => updateOffering(token, pricing.id, { unitPriceVnd: price }), 'Đã đổi giá')) setPricing(null);
        }}
      >
        <InputNumber aria-label="Giá mới (VND)" min={0} precision={0} step={10000} value={price} onChange={setPrice} style={{ width: '100%' }} />
        <Typography.Text type="secondary">Đơn đã gửi giữ nguyên giá cũ.</Typography.Text>
      </Modal>

      <Modal open={Boolean(offeringFor)} title={`Thêm gói cho ${offeringFor?.titleVi ?? ''}`} okText="Lưu" cancelText="Đóng" destroyOnHidden onCancel={() => setOfferingFor(null)}
        onOk={async () => {
          const values = await offeringForm.validateFields().catch(() => null);
          if (values && offeringFor && await act((token) => createOffering(token, offeringFor.id, { ...values.offering, ...toTerms(values.offering) }), 'Đã thêm gói')) setOfferingFor(null);
        }}
      >
        <Form form={offeringForm} layout="vertical" preserve={false} initialValues={{ offering: { minGuests: 1, maxGuests: 1, cancellation: 'FLEXIBLE' } }}><OfferingFields /></Form>
      </Modal>

      <Modal open={Boolean(visiting)} title={`Thông tin: ${visiting?.titleVi ?? ''}`} okText="Lưu" cancelText="Đóng" destroyOnHidden onCancel={() => setVisiting(null)}
        onOk={async () => {
          const values = await visitForm.validateFields().catch(() => null);
          if (values && visiting && await act((token) => updateListing(token, visiting.id, toInfo(values)), 'Đã lưu thông tin')) setVisiting(null);
        }}
      >
        {visiting && <Form key={visiting.id} form={visitForm} layout="vertical" preserve={false} initialValues={fromListing(visiting)}><InfoFields run={run} onSale={visiting.status === 'PUBLISHED'} /></Form>}
      </Modal>

      <Modal open={Boolean(detailing)} title={`Điều kiện: ${detailing?.titleVi ?? ''}`} okText="Lưu" cancelText="Đóng" destroyOnHidden onCancel={() => setDetailing(null)}
        onOk={async () => {
          const values = await termsForm.validateFields().catch(() => null);
          if (values && detailing && await act((token) => updateOffering(token, detailing.id, toTerms(values)), 'Đã lưu điều kiện gói')) setDetailing(null);
        }}
      >
        {detailing && (
          <Form key={detailing.id} form={termsForm} layout="vertical" preserve={false} initialValues={{ ...detailing, includesVi: detailing.includesVi.join('\n'), includesEn: detailing.includesEn.join('\n') }}>
            <TermsFields />
          </Form>
        )}
        <Typography.Text type="secondary">Đơn đã gửi giữ nguyên chính sách hủy cũ.</Typography.Text>
      </Modal>

      <Modal open={creating} title="Thêm dịch vụ" okText="Lưu nháp" cancelText="Đóng" destroyOnHidden onCancel={() => setCreating(false)}
        onOk={async () => {
          const values = await listingForm.validateFields().catch(() => null);
          if (!values) return;
          const { offering, ...listing } = values;
          const saved = await act(async (token) => {
            const { id } = await createListing(token, { category: listing.category, ...toInfo(listing) });
            await createOffering(token, id, { ...offering, ...toTerms(offering) });
          }, 'Đã lưu nháp. Thêm lịch rồi chuyển sang “Đang bán”.');
          if (saved) setCreating(false);
        }}
      >
        <Form form={listingForm} layout="vertical" preserve={false} initialValues={{ category: 'TOUR', offering: { titleVi: 'Gói tiêu chuẩn', titleEn: 'Standard', minGuests: 1, maxGuests: 1, cancellation: 'FLEXIBLE' } }}>
          <Form.Item name="category" label="Danh mục" rules={required}>
            <Select options={(Object.keys(CATEGORY_LABELS) as Category[]).map((value) => ({ value, label: CATEGORY_LABELS[value] }))} />
          </Form.Item>
          <InfoFields run={run} />
          <OfferingFields />
        </Form>
      </Modal>
    </>
  );
}

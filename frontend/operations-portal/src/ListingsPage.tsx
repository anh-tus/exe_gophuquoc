import { useCallback, useEffect, useState } from 'react';
import { Alert, App, Button, Drawer, Form, Input, InputNumber, Modal, Select, Space, Switch, Table, Tag, Typography } from 'antd';
import {
  CATEGORY_LABELS, createListing, createOffering, errorText, formatDateTime, formatVnd, listListings, saveSlot, updateListing, updateOffering,
  type Category, type Listing, type ListingStatus, type NewListing, type NewOffering, type Offering, type Slot,
} from './api';
import type { Run } from './session';

type Act = (action: (token: string) => Promise<unknown>, done: string) => Promise<boolean>;
const STATUS: Record<ListingStatus, string> = { DRAFT: 'Nháp', PUBLISHED: 'Đang bán', ARCHIVED: 'Ngừng bán' };
const required = [{ required: true, whitespace: true, message: 'Bắt buộc' }];
const requiredNumber = [{ required: true, message: 'Bắt buộc' }];

function OfferingFields() {
  return (
    <>
      <Space.Compact block>
        <Form.Item name={['offering', 'titleVi']} label="Tên gói (Việt)" rules={required} style={{ flex: 1 }}><Input /></Form.Item>
        <Form.Item name={['offering', 'titleEn']} label="Tên gói (Anh)" rules={required} style={{ flex: 1 }}><Input /></Form.Item>
      </Space.Compact>
      <Space wrap>
        <Form.Item name={['offering', 'unitPriceVnd']} label="Giá (VND)" rules={requiredNumber}><InputNumber min={0} precision={0} step={10000} style={{ width: 150 }} /></Form.Item>
        <Form.Item name={['offering', 'capacity']} label="Sức chứa mỗi giờ" rules={requiredNumber}><InputNumber min={1} precision={0} /></Form.Item>
        <Form.Item name={['offering', 'minGuests']} label="Tối thiểu / đơn" rules={requiredNumber}><InputNumber min={1} precision={0} /></Form.Item>
        <Form.Item name={['offering', 'maxGuests']} label="Tối đa / đơn" rules={requiredNumber}><InputNumber min={1} precision={0} /></Form.Item>
      </Space>
    </>
  );
}

function SlotTable({ offering, act }: { offering: Offering; act: Act }) {
  const [when, setWhen] = useState('');
  const [capacity, setCapacity] = useState<number | null>(offering.capacity);
  const save = (slot: Pick<Slot, 'dateTime' | 'capacity' | 'blocked'>) => act((token) => saveSlot(token, offering.id, slot), 'Đã lưu lịch');
  return (
    <Space direction="vertical" style={{ width: '100%' }}>
      <Space wrap>
        {/* The value has no zone; the partner always means Phu Quoc time. */}
        <Input aria-label="Ngày giờ mới (giờ Phú Quốc)" type="datetime-local" value={when} onChange={(event) => setWhen(event.target.value)} />
        <InputNumber aria-label="Số chỗ" min={0} max={offering.capacity} precision={0} value={capacity} onChange={setCapacity} />
        <Button disabled={!when || capacity === null} onClick={() => save({ dateTime: `${when}:00+07:00`, capacity: capacity ?? 0, blocked: false })}>Thêm lịch</Button>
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
  const [listingForm] = Form.useForm<NewListing & { offering: NewOffering }>();
  const [offeringForm] = Form.useForm<{ offering: NewOffering }>();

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
      await run(action);
      message.success(done);
    } catch (failure) {
      ok = false;
      message.error(errorText(failure));
    }
    await load();
    return ok;
  };

  // Read from the list, so the drawer follows every reload.
  const open = listings.find((listing) => listing.id === openId);
  const needle = search.trim().toLocaleLowerCase('vi');
  const shown = listings.filter((listing) => `${listing.titleVi} ${listing.area}`.toLocaleLowerCase('vi').includes(needle));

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
                onChange={(status) => act((token) => updateListing(token, listing.id, { status }), 'Đã cập nhật trạng thái')}
              />
            ),
          },
          { title: 'Gói', align: 'right', render: (_, listing) => <Button aria-label={`Gói và lịch của ${listing.titleVi}`} onClick={() => setOpenId(listing.id)}>{listing.offerings.length} gói, xem lịch</Button> },
        ]}
      />

      <Drawer open={Boolean(open)} width={640} title={open?.titleVi} onClose={() => setOpenId(null)} extra={<Button onClick={() => open && setOfferingFor(open)}>Thêm gói</Button>}>
        {!open?.offerings.length && <p>Chưa có gói nào. Thêm một gói để bắt đầu nhận đơn.</p>}
        {open?.offerings.map((offering) => (
          <section key={offering.id} className="offering">
            <h3>{offering.titleVi}</h3>
            <p className="muted">Mỗi đơn từ {offering.minGuests} đến {offering.maxGuests}, sức chứa {offering.capacity} mỗi giờ</p>
            <div className="row">
              <strong>{formatVnd(offering.unitPriceVnd)}</strong>
              <Button onClick={() => { setPrice(offering.unitPriceVnd); setPricing(offering); }}>Sửa giá</Button>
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
          if (values && offeringFor && await act((token) => createOffering(token, offeringFor.id, values.offering), 'Đã thêm gói')) setOfferingFor(null);
        }}
      >
        <Form form={offeringForm} layout="vertical" preserve={false} initialValues={{ offering: { minGuests: 1, maxGuests: 1 } }}><OfferingFields /></Form>
      </Modal>

      <Modal open={creating} title="Thêm dịch vụ" okText="Lưu nháp" cancelText="Đóng" destroyOnHidden onCancel={() => setCreating(false)}
        onOk={async () => {
          const values = await listingForm.validateFields().catch(() => null);
          if (!values) return;
          const { offering, ...listing } = values;
          const saved = await act(async (token) => {
            const { id } = await createListing(token, listing);
            await createOffering(token, id, offering);
          }, 'Đã lưu nháp. Thêm lịch rồi chuyển sang “Đang bán”.');
          if (saved) setCreating(false);
        }}
      >
        <Form form={listingForm} layout="vertical" preserve={false} initialValues={{ category: 'TOUR', descriptionVi: '', descriptionEn: '', partnerRef: '', offering: { titleVi: 'Gói tiêu chuẩn', titleEn: 'Standard', minGuests: 1, maxGuests: 1 } }}>
          <Form.Item name="category" label="Danh mục" rules={required}>
            <Select options={(Object.keys(CATEGORY_LABELS) as Category[]).map((value) => ({ value, label: CATEGORY_LABELS[value] }))} />
          </Form.Item>
          <Form.Item name="titleVi" label="Tên (Việt)" rules={required}><Input maxLength={160} /></Form.Item>
          <Form.Item name="titleEn" label="Tên (Anh)" rules={required}><Input maxLength={160} /></Form.Item>
          <Form.Item name="area" label="Khu vực" rules={required}><Input maxLength={80} /></Form.Item>
          <Form.Item name="descriptionVi" label="Mô tả (Việt)"><Input.TextArea rows={2} /></Form.Item>
          <Form.Item name="descriptionEn" label="Mô tả (Anh)"><Input.TextArea rows={2} /></Form.Item>
          <Form.Item name="partnerRef" label="Mã đối tác"><Input maxLength={80} /></Form.Item>
          <OfferingFields />
        </Form>
      </Modal>
    </>
  );
}

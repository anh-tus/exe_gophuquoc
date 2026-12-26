import { useRef, useState } from 'react';
import { AutoComplete, Button, Form, Input, InputNumber, Select, Space } from 'antd';
import { ApiError, errorText, uploadPhoto, type Cancellation, type Category, type Listing, type ListingInfo, type NewOffering, type OfferingTerms, type VisitDetails } from './api';
import { parsePosition } from './input';
import { preparePhoto } from './photo';
import type { Run } from './session';

export const CANCELLATION: Record<Cancellation, string> = { FLEXIBLE: 'Hủy linh hoạt', NON_REFUNDABLE: 'Không hoàn tiền' };

/** Forms hold the lists as text, one item per line. */
export type TermsForm = { durationMinutes?: number | null; cancellation: Cancellation; includesVi?: string; includesEn?: string };
type VisitForm = { meetingPointVi?: string | null; meetingPointEn?: string | null; minAge?: number | null };
export type OfferingForm = Omit<NewOffering, keyof OfferingTerms> & TermsForm;
/** `position` is the pasted "lat, lon" text. */
export type InfoForm = VisitForm & {
  titleVi: string; titleEn: string; descriptionVi?: string; descriptionEn?: string; area: string; position?: string; imageUrl?: string | null; partnerRef?: string | null;
};
export type ListingForm = InfoForm & { category: Category; offering: OfferingForm };

/** The names the island map on the website knows. */
const AREAS = ['Dương Đông', 'Bãi Trường', 'Bãi Sao', 'Mũi Ông Đội', 'An Thới'].map((value) => ({ value }));

const lines = (text?: string) => (text ?? '').split('\n').map((line) => line.trim()).filter(Boolean);

export const toTerms = ({ durationMinutes, cancellation, includesVi, includesEn }: TermsForm): OfferingTerms => ({
  durationMinutes: durationMinutes ?? null, cancellation, includesVi: lines(includesVi), includesEn: lines(includesEn),
});

const toVisit = ({ meetingPointVi, meetingPointEn, minAge }: VisitForm): VisitDetails => ({
  meetingPointVi: meetingPointVi?.trim() || null, meetingPointEn: meetingPointEn?.trim() || null, minAge: minAge ?? null,
});

export const toInfo = (form: InfoForm): ListingInfo & { partnerRef: string } => ({
  titleVi: form.titleVi.trim(), titleEn: form.titleEn.trim(), area: form.area.trim(),
  descriptionVi: form.descriptionVi?.trim() ?? '', descriptionEn: form.descriptionEn?.trim() ?? '',
  imageUrl: form.imageUrl?.trim() || null, partnerRef: form.partnerRef?.trim() ?? '',
  ...parsePosition(form.position), ...toVisit(form),
});

export const fromListing = (listing: Listing): InfoForm => ({
  ...listing, position: listing.latitude === null || listing.longitude === null ? '' : `${listing.latitude}, ${listing.longitude}`,
});

const required = [{ required: true, whitespace: true, message: 'Bắt buộc' }];
const requiredNumber = [{ required: true, message: 'Bắt buộc' }];

/** `prefix` nests the fields when they belong to a larger form. */
export function TermsFields({ prefix = [] }: { prefix?: string[] }) {
  const vi = [...prefix, 'includesVi'];
  return (
    <>
      <Space wrap>
        <Form.Item name={[...prefix, 'durationMinutes']} label="Thời lượng (phút)"><InputNumber min={1} precision={0} style={{ width: 150 }} /></Form.Item>
        <Form.Item name={[...prefix, 'cancellation']} label="Chính sách hủy">
          <Select style={{ width: 180 }} options={(Object.keys(CANCELLATION) as Cancellation[]).map((value) => ({ value, label: CANCELLATION[value] }))} />
        </Form.Item>
      </Space>
      <Form.Item name={vi} label="Đã gồm trong giá (Việt)" extra="Mỗi dòng một mục. Để trống nếu đối tác chưa cung cấp."><Input.TextArea rows={3} /></Form.Item>
      <Form.Item
        name={[...prefix, 'includesEn']}
        label="Đã gồm trong giá (Anh)"
        dependencies={[vi]}
        rules={[({ getFieldValue }) => ({
          validator: (_, value) => (lines(value).length === lines(getFieldValue(vi)).length ? Promise.resolve() : Promise.reject(new Error('Hai ngôn ngữ cần cùng số dòng'))),
        })]}
      >
        <Input.TextArea rows={3} />
      </Form.Item>
    </>
  );
}

function PhotoPreview() {
  const url = (Form.useWatch('imageUrl') as string | null | undefined)?.trim() ?? '';
  const [failed, setFailed] = useState('');
  if (url.startsWith('/')) return <p className="muted photo-note">Ảnh có sẵn trên website.</p>;
  if (!url.startsWith('https://')) return null;
  if (failed === url) return <p className="photo-note photo-error" role="alert">Không tải được ảnh này. Đường dẫn phải mở thẳng ra ảnh, không phải trang chứa ảnh.</p>;
  return <img className="photo" src={url} alt="Xem trước ảnh dịch vụ" onError={() => setFailed(url)} />;
}

function PhotoUpload({ run }: { run: Run }) {
  const form = Form.useFormInstance();
  const picker = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const upload = async (file: File) => {
    setBusy(true);
    setError('');
    try {
      const photo = await preparePhoto(file);
      const { url } = await run((token) => uploadPhoto(token, photo));
      form.setFieldValue('imageUrl', url);
      void form.validateFields(['imageUrl']);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 503) setError('Chưa có nơi lưu ảnh. Hãy dán đường dẫn ảnh vào ô trên, hoặc nhờ người quản lý server cấu hình R2.');
      else setError(failure instanceof ApiError ? errorText(failure) : (failure as Error).message);
    }
    setBusy(false);
  };
  return (
    <div className="photo-note">
      <input
        ref={picker}
        type="file"
        hidden
        accept="image/jpeg,image/png,image/webp"
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Cleared so that choosing the same file again still counts as a change.
          event.target.value = '';
          if (file) void upload(file);
        }}
      />
      <Button loading={busy} onClick={() => picker.current?.click()}>Tải ảnh từ máy</Button>
      {error && <p className="photo-error" role="alert">{error}</p>}
    </div>
  );
}

/** A listing on sale cannot lose its descriptions. */
export function InfoFields({ run, onSale = false }: { run: Run; onSale?: boolean }) {
  const description = onSale ? required : undefined;
  return (
    <>
      <Form.Item name="titleVi" label="Tên (Việt)" rules={required}><Input maxLength={160} /></Form.Item>
      <Form.Item name="titleEn" label="Tên (Anh)" rules={required}><Input maxLength={160} /></Form.Item>
      <Form.Item name="descriptionVi" label="Mô tả (Việt)" rules={description}><Input.TextArea autoSize={{ minRows: 2, maxRows: 8 }} /></Form.Item>
      <Form.Item name="descriptionEn" label="Mô tả (Anh)" rules={description}><Input.TextArea autoSize={{ minRows: 2, maxRows: 8 }} /></Form.Item>
      <Form.Item name="area" label="Khu vực" rules={required} extra="Chọn tên có sẵn để khách lọc được theo bản đồ đảo."><AutoComplete options={AREAS} maxLength={80} /></Form.Item>
      <Form.Item
        name="position"
        label="Tọa độ"
        extra="Trên Google Maps, bấm chuột phải vào địa điểm rồi bấm vào dòng số để sao chép."
        rules={[{
          validator: async (_, value) => {
            parsePosition(value);
          },
        }]}
      >
        <Input placeholder="10.2140, 103.9610" />
      </Form.Item>
      <Form.Item
        name="imageUrl"
        label="Đường dẫn ảnh"
        extra="Chỉ dùng ảnh đối tác cho phép."
        rules={[{ pattern: /^\s*(https:\/\/\S+|\/[^/\s]\S*)?\s*$/, message: 'Đường dẫn phải bắt đầu bằng https://' }]}
      >
        <Input maxLength={1000} placeholder="https://" />
      </Form.Item>
      <PhotoUpload run={run} />
      <PhotoPreview />
      <VisitFields />
      <Form.Item name="partnerRef" label="Mã đối tác"><Input maxLength={80} /></Form.Item>
    </>
  );
}

function VisitFields() {
  return (
    <>
      <Form.Item name="meetingPointVi" label="Điểm hẹn (Việt)" extra="Để trống nếu đối tác chưa cung cấp."><Input maxLength={300} /></Form.Item>
      <Form.Item
        name="meetingPointEn"
        label="Điểm hẹn (Anh)"
        dependencies={['meetingPointVi']}
        rules={[({ getFieldValue }) => ({
          validator: (_, value) => (!value?.trim() === !getFieldValue('meetingPointVi')?.trim() ? Promise.resolve() : Promise.reject(new Error('Cần nhập cả hai ngôn ngữ'))),
        })]}
      >
        <Input maxLength={300} />
      </Form.Item>
      <Form.Item name="minAge" label="Tuổi tối thiểu" extra="Nhập 0 nếu mọi lứa tuổi đều dùng được. Để trống nếu chưa rõ."><InputNumber min={0} max={99} precision={0} /></Form.Item>
    </>
  );
}

export function OfferingFields() {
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
      <TermsFields prefix={['offering']} />
    </>
  );
}

import { Form, Input, InputNumber, Select, Space } from 'antd';
import type { Cancellation, NewListing, NewOffering, OfferingTerms, VisitDetails } from './api';

export const CANCELLATION: Record<Cancellation, string> = { FLEXIBLE: 'Hủy linh hoạt', NON_REFUNDABLE: 'Không hoàn tiền' };

/** Forms hold the lists as text, one item per line. */
export type TermsForm = { durationMinutes?: number | null; cancellation: Cancellation; includesVi?: string; includesEn?: string };
export type VisitForm = { meetingPointVi?: string | null; meetingPointEn?: string | null; minAge?: number | null };
export type OfferingForm = Omit<NewOffering, keyof OfferingTerms> & TermsForm;
export type ListingForm = Omit<NewListing, keyof VisitDetails> & VisitForm & { offering: OfferingForm };

const lines = (text?: string) => (text ?? '').split('\n').map((line) => line.trim()).filter(Boolean);

export const toTerms = ({ durationMinutes, cancellation, includesVi, includesEn }: TermsForm): OfferingTerms => ({
  durationMinutes: durationMinutes ?? null, cancellation, includesVi: lines(includesVi), includesEn: lines(includesEn),
});

export const toVisit = ({ meetingPointVi, meetingPointEn, minAge }: VisitForm): VisitDetails => ({
  meetingPointVi: meetingPointVi?.trim() || null, meetingPointEn: meetingPointEn?.trim() || null, minAge: minAge ?? null,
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

export function VisitFields() {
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

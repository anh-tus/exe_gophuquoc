import { useState } from 'react';
import { Checkbox, Form, Input, InputNumber, Modal, Select, Space, Typography } from 'antd';
import type { NewSchedule, Offering } from './api';
import { countTimes, daysBetween, parseTime } from './input';

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((label, index) => ({ value: (index + 1) % 7, label }));
const EVERY_DAY = WEEKDAYS.map(({ value }) => value);
const HOURS = Array.from({ length: 24 }, (_, hour) => ({ value: `${String(hour).padStart(2, '0')}:00` }));
const MAX_DAYS = 92;
const MAX_TIMES = 500;

/** A calendar date in Phu Quoc, `days` from today. */
const dateFromToday = (days: number) => new Date(Date.now() + 7 * 3_600_000 + days * 86_400_000).toISOString().slice(0, 10);

type Props = { offering: Offering; onClose: () => void; onSave: (schedule: NewSchedule) => Promise<boolean> };

export default function ScheduleModal({ offering, onClose, onSave }: Props) {
  const [form] = Form.useForm<NewSchedule>();
  const [saving, setSaving] = useState(false);
  const values = Form.useWatch([], form) as Partial<NewSchedule> | undefined;
  const count = countTimes({ from: values?.from ?? '', to: values?.to ?? '', weekdays: values?.weekdays ?? [], times: values?.times ?? [] });
  const tooMany = count > MAX_TIMES;

  return (
    <Modal
      open
      title={`Tạo lịch: ${offering.titleVi}`}
      okText="Tạo lịch"
      cancelText="Đóng"
      confirmLoading={saving}
      okButtonProps={{ disabled: !count || tooMany }}
      onCancel={onClose}
      onOk={async () => {
        const schedule = await form.validateFields().catch(() => null);
        if (!schedule) return;
        setSaving(true);
        const saved = await onSave(schedule);
        setSaving(false);
        if (saved) onClose();
      }}
    >
      <Form form={form} layout="vertical" initialValues={{ from: dateFromToday(1), to: dateFromToday(30), weekdays: EVERY_DAY, times: [], capacity: offering.capacity }}>
        <Space wrap align="start">
          <Form.Item name="from" label="Từ ngày" rules={[{ required: true, message: 'Bắt buộc' }]}><Input type="date" min={dateFromToday(0)} /></Form.Item>
          <Form.Item
            name="to"
            label="Đến hết ngày"
            dependencies={['from']}
            rules={[{ required: true, message: 'Bắt buộc' }, ({ getFieldValue }) => ({
              validator: (_, to) => {
                const days = daysBetween(getFieldValue('from'), to);
                if (days < 1) return Promise.reject(new Error('Phải từ ngày bắt đầu trở đi'));
                return days > MAX_DAYS ? Promise.reject(new Error(`Mỗi lần tối đa ${MAX_DAYS} ngày`)) : Promise.resolve();
              },
            })]}
          >
            <Input type="date" min={dateFromToday(0)} />
          </Form.Item>
        </Space>
        <Form.Item name="weekdays" label="Các thứ trong tuần" rules={[{ required: true, message: 'Chọn ít nhất một thứ' }]}><Checkbox.Group options={WEEKDAYS} /></Form.Item>
        <Form.Item
          name="times"
          label="Giờ bắt đầu (giờ Phú Quốc)"
          extra="Chọn hoặc gõ rồi nhấn Enter, ví dụ 8:30."
          normalize={(typed: string[]) => [...new Set(typed.map((time) => parseTime(time) ?? time))].sort()}
          rules={[{ required: true, message: 'Chọn ít nhất một giờ' }, {
            validator: (_, times: string[] = []) => {
              const wrong = times.find((time) => !parseTime(time));
              return wrong ? Promise.reject(new Error(`“${wrong}” không phải là giờ`)) : Promise.resolve();
            },
          }]}
        >
          <Select mode="tags" options={HOURS} tokenSeparators={[',', ' ']} placeholder="08:00, 14:00" />
        </Form.Item>
        <Form.Item name="capacity" label="Số chỗ mỗi giờ" rules={[{ required: true, message: 'Bắt buộc' }]}><InputNumber min={1} max={offering.capacity} precision={0} /></Form.Item>
      </Form>
      <Typography.Text type={tooMany ? 'danger' : 'secondary'}>
        {tooMany ? `${count} giờ là quá nhiều, mỗi lần tối đa ${MAX_TIMES}. Hãy chia nhỏ khoảng ngày.` : `Lịch này có ${count} giờ. Giờ đã có được giữ nguyên.`}
      </Typography.Text>
    </Modal>
  );
}

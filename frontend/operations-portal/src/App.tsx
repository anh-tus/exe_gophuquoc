import { App as AntApp, Button, Card, Flex, Result, Spin, Tabs, Typography } from 'antd';
import BookingsPage from './BookingsPage';
import ListingsPage from './ListingsPage';
import { useSession } from './session';

export default function App() {
  const { message } = AntApp.useApp();
  const { status, name, run, retry, signIn, signOut } = useSession();
  const login = () => signIn().catch(() => message.error('Chưa đăng nhập được, hãy thử lại.'));

  if (status === 'loading') return <Spin fullscreen tip="Đang kiểm tra đăng nhập" />;
  if (status === 'unconfigured') return <Result status="warning" title="Đăng nhập chưa được cấu hình" subTitle="Đặt các biến VITE_FIREBASE_* hoặc chạy pnpm dev:local." />;
  if (status === 'unavailable') return <Result status="error" title="Không kết nối được Identity Service" extra={<Button type="primary" onClick={retry}>Thử lại</Button>} />;
  if (status === 'forbidden') return <Result status="403" title="Tài khoản này không có quyền quản trị" extra={<Button onClick={signOut}>Đăng xuất</Button>} />;
  if (status === 'signedOut') {
    return (
      <Flex align="center" justify="center" style={{ minHeight: '100vh', padding: 24 }}>
        <Card style={{ maxWidth: 420, width: '100%' }}>
          <Typography.Title level={3}>GOPU · Quản trị</Typography.Title>
          <Typography.Paragraph>Đăng nhập bằng tài khoản Google đã được cấp quyền quản trị.</Typography.Paragraph>
          <Button type="primary" block size="large" onClick={login}>Đăng nhập Google</Button>
        </Card>
      </Flex>
    );
  }
  return (
    <main style={{ maxWidth: 1280, margin: '0 auto', padding: 24 }}>
      <Flex align="center" justify="space-between" gap="middle" wrap>
        <Typography.Title level={3} style={{ margin: 0 }}>GOPU · Quản trị</Typography.Title>
        <Flex align="center" gap="small">{name}<Button onClick={signOut}>Đăng xuất</Button></Flex>
      </Flex>
      <Tabs
        destroyOnHidden
        items={[
          { key: 'bookings', label: 'Đơn đặt', children: <BookingsPage run={run} /> },
          { key: 'listings', label: 'Dịch vụ & lịch', children: <ListingsPage run={run} /> },
        ]}
      />
    </main>
  );
}

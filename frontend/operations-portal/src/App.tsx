import { useState } from 'react';
import { App as AntApp, Button, Result, Spin } from 'antd';
import BookingsPage from './BookingsPage';
import ListingsPage from './ListingsPage';
import { useSession } from './session';

const PAGES = { bookings: 'Đơn đặt', listings: 'Dịch vụ và lịch' } as const;
type Page = keyof typeof PAGES;

export default function App() {
  const { message } = AntApp.useApp();
  const { status, name, run, retry, signIn, signOut } = useSession();
  const [page, setPage] = useState<Page>('bookings');
  const login = () => signIn().catch(() => message.error('Chưa đăng nhập được, hãy thử lại.'));

  if (status === 'loading') return <Spin fullscreen tip="Đang kiểm tra đăng nhập" />;
  if (status === 'unconfigured') return <Result status="warning" title="Đăng nhập chưa được cấu hình" subTitle="Đặt các biến VITE_FIREBASE_* hoặc chạy pnpm dev:local." />;
  if (status === 'unavailable') return <Result status="error" title="Không kết nối được Identity Service" extra={<Button type="primary" onClick={retry}>Thử lại</Button>} />;
  if (status === 'forbidden') return <Result status="403" title="Tài khoản này không có quyền quản trị" extra={<Button onClick={signOut}>Đăng xuất</Button>} />;
  if (status === 'signedOut') {
    return (
      <main className="login">
        <div>
          <h1>Quản trị GOPU</h1>
          <p>Đăng nhập bằng tài khoản Google đã được cấp quyền quản trị.</p>
          <Button type="primary" block size="large" onClick={login}>Đăng nhập Google</Button>
        </div>
      </main>
    );
  }
  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <strong>GOPU</strong>
          <nav aria-label="Trang quản trị">
            {(Object.keys(PAGES) as Page[]).map((key) => (
              <button key={key} type="button" aria-current={page === key ? 'page' : undefined} onClick={() => setPage(key)}>{PAGES[key]}</button>
            ))}
          </nav>
          <div className="topbar-account"><span>{name}</span><Button onClick={signOut}>Đăng xuất</Button></div>
        </div>
      </header>
      <main className="page">{page === 'bookings' ? <BookingsPage run={run} /> : <ListingsPage run={run} />}</main>
    </>
  );
}

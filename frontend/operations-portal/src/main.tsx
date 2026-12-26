import '@ant-design/v5-patch-for-react-19';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App as AntApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import App from './App';
import { startErrorReports } from './errors';
import './styles.css';

// The same colours as the public site; see frontend/public-web/DESIGN.md.
const theme = {
  token: {
    colorPrimary: '#0b5cb8', colorInfo: '#0b5cb8', colorSuccess: '#24683a', colorError: '#b3261e',
    colorTextBase: '#0a2a43', colorBorder: '#8fa9bc', colorBorderSecondary: '#d3e1ea',
    borderRadius: 10, controlHeight: 40, fontSize: 15, fontFamily: "'Be Vietnam Pro', 'Segoe UI', system-ui, sans-serif",
  },
};

startErrorReports(import.meta.env.VITE_SENTRY_DSN);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ConfigProvider locale={viVN} theme={theme}>
      <AntApp>
        <App />
      </AntApp>
    </ConfigProvider>
  </StrictMode>,
);

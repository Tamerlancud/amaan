import { createRoot } from 'react-dom/client';
import { AuthProvider } from './auth';
import { ToastProvider } from './components/Toasts';
import App from './App';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <AuthProvider>
    <ToastProvider>
      <App />
    </ToastProvider>
  </AuthProvider>,
);

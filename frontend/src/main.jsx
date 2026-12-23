import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import './styles.css';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import App from './App.jsx';
import { BookingFlowProvider } from './context/BookingFlowContext.jsx';
import { CustomerSessionProvider } from './context/CustomerSessionContext.jsx';
import { StaffSessionProvider } from './context/StaffSessionContext.jsx';

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <CustomerSessionProvider>
      <StaffSessionProvider>
        <BookingFlowProvider>
          <App />
        </BookingFlowProvider>
      </StaffSessionProvider>
    </CustomerSessionProvider>
  </BrowserRouter>,
);

import React from 'react';
import { Toaster as Sonner } from './src/app/components/ui/sonner';
import ReactDOM from 'react-dom/client';
import App from './src/app/App';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element not found');
}

const root = ReactDOM.createRoot(rootElement);
const queryClient = new QueryClient();

root.render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
      <Sonner />
    </QueryClientProvider>
  </React.StrictMode>
);

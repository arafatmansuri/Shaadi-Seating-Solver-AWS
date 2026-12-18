import { BrowserRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { Toaster } from 'sonner';
import { ErrorBoundary } from '@/components/common/StatusFeedback';
import { AppRoutes } from '@/routes/AppRoutes';

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <BrowserRouter>
          <AppRoutes />
          <Toaster richColors position="top-right" />
        </BrowserRouter>
      </ErrorBoundary>
    </MotionConfig>
  );
}

export default App;

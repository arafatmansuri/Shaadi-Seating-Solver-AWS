import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function NotFoundPage() {
  return (
    <div className="flex min-h-[75vh] flex-col items-center justify-center px-4 text-center">
      <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F5EEDB] text-[#8C6B2D]">
        <Compass className="h-8 w-8" />
      </div>
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8C6B2D]">404 Error</p>
      <h1 className="mt-2 font-display text-4xl font-bold text-[#242424]">Page Not Found</h1>
      <p className="mt-2 max-w-md text-sm text-[#737373]">
        The celebration page or route you requested doesn&apos;t exist. Return to the main site or
        open your planner dashboard.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link to="/">
          <Button variant="outline">
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Button>
        </Link>
        <Link to="/dashboard">
          <Button>Go to Dashboard</Button>
        </Link>
      </div>
    </div>
  );
}

import { APP_CONFIG } from '@/config/env';
import {
  awsEventService,
  awsGuestService,
  awsOptimizationService,
  awsVenueService,
} from '@/services/api/awsServices';
import {
  mockAuthService,
  mockConstraintService,
  mockEventService,
  mockGuestService,
  mockOptimizationService,
  mockReportService,
  mockRsvpService,
  mockSeatingService,
  mockVenueService,
} from '@/services/mock/mockServices';

const isAws = APP_CONFIG.appMode === 'aws' && Boolean(APP_CONFIG.apiBaseUrl);

export const services = {
  mode: isAws ? 'aws' : 'demo',
  auth: mockAuthService,
  events: isAws ? awsEventService : mockEventService,
  guests: isAws ? awsGuestService : mockGuestService,
  venue: isAws ? awsVenueService : mockVenueService,
  constraints: mockConstraintService,
  seating: mockSeatingService,
  rsvp: mockRsvpService,
  optimization: isAws ? awsOptimizationService : mockOptimizationService,
  reports: mockReportService,
};

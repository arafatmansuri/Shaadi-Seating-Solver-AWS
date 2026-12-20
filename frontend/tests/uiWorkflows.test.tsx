import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '@/routes/AppRoutes';
import { useAuthStore } from '@/store/useAuthStore';
import { useWeddingStore } from '@/store/useWeddingStore';

describe('Protected routes, navigation, and end-to-end UI workflows', () => {
  beforeEach(() => {
    localStorage.clear();
    useAuthStore.getState().logout();
    useWeddingStore.getState().resetDemoData();
  });

  it('renders the dashboard when the account has no events', () => {
    useAuthStore.getState().loginAsDemo();
    useWeddingStore.setState({ events: [], activeEventId: '' });
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    expect(screen.getByText('Total Invited Guests')).toBeInTheDocument();
  });

  it('redirects unauthenticated users away from /dashboard to /login', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    expect(screen.getByText('Welcome Back')).toBeInTheDocument();
  });

  it('allows entering the demo from the landing page, viewing 400 guests, and simulating last-minute RSVP', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Beautiful Weddings\./i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Start Planning$/i }));

    expect(await screen.findByText(/Good Afternoon, Event Planner\./i)).toBeInTheDocument();
    expect(screen.getAllByText('400').length).toBeGreaterThan(0);

    await user.click(screen.getByRole('link', { name: /RSVP Management/i }));
    expect(await screen.findByRole('button', { name: /Simulate Last-Minute RSVP/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Simulate Last-Minute RSVP/i }));
    expect(await screen.findByText('Review Proposed Seating Changes')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Accept & Apply Plan/i }));
    expect(screen.queryByText('Review Proposed Seating Changes')).not.toBeInTheDocument();
  });

  it('shows guest-only details in Table Finder without exposing private conflict notes', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/table-finder']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Find Your Table & Seat/i)).toBeInTheDocument();
    const input = screen.getByLabelText(/Invitation code/i);
    await user.clear(input);
    await user.type(input, 'SS-2026-0001');
    await user.click(screen.getByRole('button', { name: /Find/i }));

    expect(await screen.findByText(/Assigned Table/i)).toBeInTheDocument();
    expect(screen.queryByText(/Mandatory separation/i)).not.toBeInTheDocument();
  });
});

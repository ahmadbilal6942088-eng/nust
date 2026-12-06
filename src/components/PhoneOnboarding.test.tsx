import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ read:vi.fn(), save:vi.fn() }));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ user:{ id:'existing-test-account' },loading:false }) }));
vi.mock('@tanstack/react-router', () => ({ useRouterState: () => '/' }));
vi.mock('@/integrations/supabase/client', () => ({ supabase:{ from:() => ({ select:() => ({ eq:() => ({ maybeSingle:mocks.read }) }), upsert:mocks.save }) } }));
import { PhoneOnboarding } from './PhoneOnboarding';
function mount() { return render(<QueryClientProvider client={new QueryClient({ defaultOptions:{ queries:{ retry:false } } })}><PhoneOnboarding><div role="status">Account content</div></PhoneOnboarding></QueryClientProvider>); }
afterEach(cleanup);
beforeEach(() => { mocks.read.mockReset(); mocks.save.mockReset(); mocks.read.mockResolvedValue({ data:null,error:null }); mocks.save.mockResolvedValue({ error:null }); });
describe('required phone onboarding for existing accounts', () => {
 it('blocks account use until a phone number is saved', async () => {
  mount(); await screen.findByLabelText('Phone number'); expect(screen.queryByRole('status')).toBeNull();
  fireEvent.change(screen.getByLabelText('Phone number'),{ target:{ value:'03001234567' } });
  fireEvent.click(screen.getByRole('button',{ name:'Save and continue' }));
  await waitFor(() => expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({ user_id:'existing-test-account',phone:'03001234567' })));
  await screen.findByRole('status');
 });
 it('does not save an invalid phone number', async () => {
  mount(); await screen.findByLabelText('Phone number'); fireEvent.change(screen.getByLabelText('Phone number'),{ target:{ value:'abc' } });
  fireEvent.click(screen.getByRole('button',{ name:'Save and continue' })); expect(mocks.save).not.toHaveBeenCalled();
 });
 it('allows an existing account with a saved number', async () => { mocks.read.mockResolvedValue({ data:{ phone:'03001234567' },error:null }); mount(); await screen.findByRole('status'); expect(mocks.save).not.toHaveBeenCalled(); });
});

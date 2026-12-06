import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, fireEvent, screen, waitFor, cleanup } from '@testing-library/react';
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ admin: true, rpc: vi.fn() }));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ user: { id:'report-test' }, isAdmin:mocks.admin }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc:mocks.rpc } }));
import { RevenueBoard } from './RevenueBoard';
function mount() { return render(<QueryClientProvider client={new QueryClient({ defaultOptions:{ queries:{ retry:false } } })}><RevenueBoard /></QueryClientProvider>); }
afterEach(cleanup);
beforeEach(() => { mocks.admin = true; mocks.rpc.mockReset(); mocks.rpc.mockResolvedValue({ data:[],error:null }); });
describe('admin revenue access and date filtering', () => {
 it('never fetches revenue for a bike owner without admin access', async () => { mocks.admin=false; mount(); await new Promise(resolve => setTimeout(resolve,50)); expect(mocks.rpc).not.toHaveBeenCalled(); });
 it('fetches the selected inclusive date range through the protected report', async () => {
  mount(); await waitFor(() => expect(mocks.rpc).toHaveBeenCalled());
  fireEvent.change(screen.getByLabelText('From'), { target:{ value:'2026-12-01' } });
  fireEvent.change(screen.getByLabelText('To'), { target:{ value:'2026-12-05' } });
  fireEvent.click(screen.getByRole('button',{ name:'Apply dates' }));
  await waitFor(() => expect(mocks.rpc).toHaveBeenCalledWith('admin_revenue_report',{ p_from:'2026-12-01',p_to:'2026-12-05' }));
 });
 it('does not query an inverted range', async () => {
  mount(); await waitFor(() => expect(mocks.rpc).toHaveBeenCalled()); const count=mocks.rpc.mock.calls.length;
  fireEvent.change(screen.getByLabelText('From'), { target:{ value:'2026-12-06' } });
  fireEvent.change(screen.getByLabelText('To'), { target:{ value:'2026-12-01' } });
  fireEvent.click(screen.getByRole('button',{ name:'Apply dates' }));
  expect(mocks.rpc).toHaveBeenCalledTimes(count);
 });
});

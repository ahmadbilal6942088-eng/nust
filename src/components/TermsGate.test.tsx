import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ read: vi.fn(), user: { id: "renter-test" } }));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ eq: () => ({ maybeSingle: mocks.read }) }) }) }) }) },
}));
import { useTerms } from "./TermsGate";

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe("renter term acceptance", () => {
  beforeEach(() => mocks.read.mockReset());
  it("requires renter terms when no acceptance exists", async () => {
    mocks.read.mockResolvedValue({ data: null, error: null });
    const { result } = renderHook(() => useTerms("renter"), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.accepted).toBe(false);
    expect(mocks.read).toHaveBeenCalledOnce();
  });
  it("recognizes saved renter acceptance", async () => {
    mocks.read.mockResolvedValue({ data: { kind: "renter" }, error: null });
    const { result } = renderHook(() => useTerms("renter"), { wrapper });
    await waitFor(() => expect(result.current.accepted).toBe(true));
  });
  it("does not treat a failed acceptance lookup as consent", async () => {
    mocks.read.mockResolvedValue({ data: null, error: new Error("Read failed") });
    const { result } = renderHook(() => useTerms("renter"), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.accepted).toBe(false);
    expect(mocks.read).toHaveBeenCalledOnce();
  });
});
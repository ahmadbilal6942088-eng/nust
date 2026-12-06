import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ upload: vi.fn(), inspection: vi.fn(), message: vi.fn(), success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: mocks.success, error: mocks.error } }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  storage: { from: () => ({ upload: mocks.upload }) },
  from: (table: string) => table === "booking_inspections"
    ? { insert: () => ({ select: () => ({ single: mocks.inspection }) }) }
    : { insert: mocks.message },
} }));
import { UploadInspection } from "./InspectionVideo";

const booking = { id: "booking-test", renter_id: "renter-test", owner_id: "owner-test", bike_id: "bike-test" };
function submitVideo() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const screen = render(<QueryClientProvider client={client}><UploadInspection booking={booking} kind="pickup" /></QueryClientProvider>);
  fireEvent.change(screen.getByLabelText("Choose pickup inspection video"), { target: { files: [new File(["video"], "walkaround.mp4", { type: "video/mp4" })] } });
  return screen;
}
describe("inspection submission", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("crypto", { randomUUID: () => "video-test" });
    mocks.upload.mockResolvedValue({ error: null });
    mocks.inspection.mockResolvedValue({ data: { id: "inspection-test" }, error: null });
    mocks.message.mockResolvedValue({ error: null });
  });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
  it("saves the pickup video and sends its inspection reference to the owner", async () => {
    submitVideo();
    await waitFor(() => expect(mocks.message).toHaveBeenCalledWith(expect.objectContaining({ inspection_id: "inspection-test", recipient_id: "owner-test" })));
    expect(mocks.upload).toHaveBeenCalledWith("renter-test/booking-test/pickup-video-test.mp4", expect.any(File), { contentType: "video/mp4" });
  });
  it("reports a failed inspection submission instead of claiming success", async () => {
    mocks.inspection.mockResolvedValue({ data: null, error: { message: "permission denied" } });
    submitVideo();
    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith("permission denied"));
    expect(mocks.message).not.toHaveBeenCalled();
    expect(mocks.success).not.toHaveBeenCalled();
  });
  it("keeps a saved video reviewable in Trips if posting to chat fails", async () => {
    mocks.message.mockResolvedValue({ error: { message: "chat unavailable" } });
    submitVideo();
    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith("Video saved in Trips — the owner can review it there"));
    expect(mocks.inspection).toHaveBeenCalledOnce();
  });
});
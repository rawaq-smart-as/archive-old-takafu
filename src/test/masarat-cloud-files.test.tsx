import { renderHook, waitFor, cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { defaultState } from "@/lib/masarat/store";
import { useCloud } from "@/lib/masarat/cloud";
import { StorageTool } from "@/components/masarat/Storage";

const mocks = vi.hoisted(() => {
  const maybeSingle = vi.fn();
  const insert = vi.fn();
  const list = vi.fn();
  const download = vi.fn();
  const upload = vi.fn();
  const getUser = vi.fn();
  const loadFile = vi.fn();
  const saveFile = vi.fn();
  return { maybeSingle, insert, list, download, upload, getUser, loadFile, saveFile };
});
vi.mock("@/integrations/lovable", () => ({ lovable: { auth: {} } }));
vi.mock("@/lib/masarat/files", () => ({ loadFile: mocks.loadFile, saveFile: mocks.saveFile }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: {
    getUser: mocks.getUser,
    getSession: async () => ({ data: { session: { user: { email: "teacher@example.test" } } } }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }),
  },
  from: () => ({ insert: mocks.insert, select: () => ({ order: () => ({ limit: () => ({ maybeSingle: mocks.maybeSingle }) }) }) }),
  storage: { from: () => ({ list: mocks.list, download: mocks.download, upload: mocks.upload }) },
} }));
beforeEach(() => {
  vi.resetAllMocks();
  mocks.getUser.mockResolvedValue({ data: { user: { id: "test-owner", email: "teacher@example.test" } } });
  mocks.list.mockResolvedValue({ data: [], error: null });
  mocks.insert.mockResolvedValue({ error: null });
  mocks.loadFile.mockResolvedValue(null);
});
afterEach(cleanup);
it("restores only files referenced by the selected backup, excluding old cloud files", async () => {
  const state = defaultState();
  state.attachments = { "s-demo": { iep: [{ id: "referenced", name: "plan.pdf", size: 3, addedAt: "now" }] } };
  mocks.maybeSingle.mockResolvedValue({ data: { state }, error: null });
  mocks.download.mockResolvedValue({ data: new Blob(["pdf"]), error: null });
  const { result } = renderHook(useCloud);
  await waitFor(() => expect(result.current.ready).toBe(true));
  const progress = vi.fn();
  const restored = await result.current.restore(progress);
  expect(mocks.download).toHaveBeenCalledExactlyOnceWith("test-owner/referenced");
  expect(mocks.list).not.toHaveBeenCalled();
  expect("files" in restored && restored.files.map((file) => file.id)).toEqual(["referenced"]);
  expect(progress).toHaveBeenLastCalledWith(1, 1);
});
it("still saves what the teacher entered when an attachment is missing, and reports it", async () => {
  const state = defaultState();
  state.attachments = { "s-demo": { iep: [{ id: "missing", name: "plan.pdf", size: 3, addedAt: "now" }] } };
  const { result } = renderHook(useCloud);
  await waitFor(() => expect(result.current.ready).toBe(true));
  const saved = await result.current.save(state, () => undefined);
  expect(saved.missing).toBe(1); expect(saved.error).toBeNull();
  expect(mocks.insert).toHaveBeenCalledOnce();
});
it("blocks writing when the active account has changed", async () => {
  const { result } = renderHook(useCloud);
  await waitFor(() => expect(result.current.ready).toBe(true));
  mocks.getUser.mockResolvedValue({ data: { user: { id: "other-owner", email: "other@example.test" } } });
  const saved = await result.current.save(defaultState(), () => undefined);
  expect(saved.error).not.toBeNull(); expect(mocks.insert).not.toHaveBeenCalled(); expect(mocks.upload).not.toHaveBeenCalled();
});

it("manual cloud restore saves a checkpoint before replacing the visible state", async () => {
  const { result } = renderHook(useCloud);
  await waitFor(() => expect(result.current.ready).toBe(true));
  const remote = defaultState();
  remote.students = [{ id: "s-remote", name: "طالبة النسخة", grade: "أول متوسط" }];
  const local = defaultState();
  const update = vi.fn();
  const cloud = { ...result.current,
    latest: vi.fn(async () => ({ savedAt: "2026-12-13", students: 1, files: 0 })),
    load: vi.fn(async () => remote),
    save: vi.fn(async () => ({ error: null, missing: 0 })),
  };
  render(<StorageTool state={local} update={update} cloud={cloud} />);
  await waitFor(() => expect(screen.getByRole("button", { name: "استرجاع آخر نسخة من حسابكِ" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "استرجاع آخر نسخة من حسابكِ" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "نعم، استرجعي هذه النسخة" })).toBeVisible());
  fireEvent.click(screen.getByRole("button", { name: "نعم، استرجعي هذه النسخة" }));
  await waitFor(() => expect(update).toHaveBeenCalled());
  expect(cloud.save).toHaveBeenCalledWith(local, expect.any(Function));
});

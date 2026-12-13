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
  localStorage.clear();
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
it("does not make an incomplete backup the latest when an attachment is missing", async () => {
  const state = defaultState();
  state.attachments = { "s-demo": { iep: [{ id: "missing", name: "plan.pdf", size: 3, addedAt: "now" }] } };
  const { result } = renderHook(useCloud);
  await waitFor(() => expect(result.current.ready).toBe(true));
  const saved = await result.current.save(state, () => undefined);
  expect(saved.missing).toBe(1); expect(saved.error).not.toBeNull();
  expect(mocks.insert).not.toHaveBeenCalled();
});
it("blocks writing when the active account has changed", async () => {
  const { result } = renderHook(useCloud);
  await waitFor(() => expect(result.current.ready).toBe(true));
  mocks.getUser.mockResolvedValue({ data: { user: { id: "other-owner", email: "other@example.test" } } });
  const saved = await result.current.save(defaultState(), () => undefined);
  expect(saved.error).not.toBeNull(); expect(mocks.insert).not.toHaveBeenCalled(); expect(mocks.upload).not.toHaveBeenCalled();
});

it("manual restore preserves original attachment bytes and state when an id overlaps with different contents", async () => {
  const { result } = renderHook(useCloud);
  await waitFor(() => expect(result.current.ready).toBe(true));
  const state = defaultState();
  const update = vi.fn();
  const cloud = { ...result.current,
    latest: vi.fn(async () => ({ savedAt: "2026-12-13", students: 1, files: 1 })),
    restore: vi.fn(async () => ({ state, files: [{ id: "same-id", blob: new Blob(["replacement"]) }], missing: 0 })),
  };
  // jsdom Blob lacks arrayBuffer; use the standard byte buffer interface for the original.
  mocks.loadFile.mockResolvedValue({ arrayBuffer: async () => new TextEncoder().encode("original").buffer });
  const blob = { arrayBuffer: async () => new TextEncoder().encode("replacement").buffer } as Blob;
  cloud.restore.mockResolvedValue({ state, files: [{ id: "same-id", blob }], missing: 0 });
  render(<StorageTool state={state} update={update} cloud={cloud} />);
  await waitFor(() => expect(screen.getByRole("button", { name: "استرجاع آخر نسخة من السحابة" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "استرجاع آخر نسخة من السحابة" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "نعم، استرجعي هذه النسخة" })).toBeVisible());
  fireEvent.click(screen.getByRole("button", { name: "نعم، استرجعي هذه النسخة" }));
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("أُلغي الاسترجاع"));
  expect(update).not.toHaveBeenCalled(); expect(mocks.saveFile).not.toHaveBeenCalled();
});

it("manual cloud restore reports missing referenced files before confirmation", async () => {
  const { result } = renderHook(useCloud);
  await waitFor(() => expect(result.current.ready).toBe(true));
  const state = defaultState();
  const cloud = { ...result.current,
    latest: vi.fn(async () => ({ savedAt: "2026-12-13", students: 1, files: 0 })),
    restore: vi.fn(async () => ({ state, files: [], missing: 2 })),
  };
  render(<StorageTool state={state} update={vi.fn()} cloud={cloud} />);
  await waitFor(() => expect(screen.getByRole("button", { name: "استرجاع آخر نسخة من السحابة" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "استرجاع آخر نسخة من السحابة" }));
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("تفتقد 2 ملفاً"));
  expect(mocks.saveFile).not.toHaveBeenCalled();
});
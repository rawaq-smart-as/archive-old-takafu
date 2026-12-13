import { useCallback, useState } from "react";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AutoCloudSave } from "@/components/masarat/AutoCloudSave";
import { cloudStateKey, cloudSyncDecision, setAttendance } from "@/lib/masarat/logic";
import { defaultState } from "@/lib/masarat/store";
import type { AppState, CloudApi } from "@/lib/masarat/types";

vi.mock("@/lib/masarat/files", () => ({ loadFile: vi.fn(async () => null), saveFile: vi.fn(async () => undefined) }));

function teacherState(): AppState {
  const state = defaultState();
  state.students = [{ id: "s-test", name: "طالبة اختبار", grade: "أول متوسط" }];
  state.activeStudentId = "s-test";
  state.caseFiles = { "s-test": { iep: { longGoal: "هدف محفوظ" } } };
  return state;
}
function api(remote: AppState | null): CloudApi {
  return {
    ready: true, email: "teacher@example.test", signIn: vi.fn(), signUp: vi.fn(), google: vi.fn(), signOut: vi.fn(),
    latest: vi.fn(async () => remote ? { savedAt: "2026-12-13", students: remote.students.length, files: 0 } : null),
    restore: vi.fn(async () => ({ state: remote, files: [], missing: 0 })),
    save: vi.fn(async () => ({ error: null, missing: 0 })),
  };
}
let observed: AppState;
let change: (run: (state: AppState) => AppState) => void;
function Harness({ initial, cloud }: { initial: AppState; cloud: CloudApi }) {
  const [state, setState] = useState(initial);
  const update = useCallback((run: (state: AppState) => AppState) => setState(run), []);
  observed = state; change = update;
  return <AutoCloudSave state={state} update={update} cloud={cloud} onStorage={() => undefined} />;
}
beforeEach(() => { localStorage.clear(); vi.clearAllMocks(); });
afterEach(cleanup);

describe("private automatic persistence", () => {
  it("restores a saved plan into a new device and keeps a restore point", async () => {
    const remote = teacherState(); const cloud = api(remote);
    render(<Harness initial={defaultState()} cloud={cloud} />);
    await waitFor(() => expect(observed.caseFiles).toEqual(remote.caseFiles));
    expect(localStorage.getItem("masarat-takafu-v1-before-restore")).not.toBeNull();
    expect(cloud.save).not.toHaveBeenCalled();
  });
  it("saves new local data, then serializes a change made during a save", async () => {
    const cloud = api(null);
    let release: ((value: { error: null; missing: number }) => void) | undefined;
    vi.mocked(cloud.save).mockImplementationOnce(() => new Promise((resolve) => { release = resolve; }));
    render(<Harness initial={teacherState()} cloud={cloud} />);
    await waitFor(() => expect(cloud.save).toHaveBeenCalledTimes(1), { timeout: 3000 });
    act(() => change((state) => ({ ...state, caseFiles: { ...state.caseFiles, "s-test": { iep: { longGoal: "هدف أحدث" } } } })));
    await act(async () => { release?.({ error: null, missing: 0 }); });
    await waitFor(() => expect(cloud.save).toHaveBeenCalledTimes(2), { timeout: 3000 });
    expect(vi.mocked(cloud.save).mock.calls[1]?.[0].caseFiles["s-test"]?.["iep"]?.["longGoal"]).toBe("هدف أحدث");
  });
  it("never overwrites differing teacher data on restore or sends a replacement backup", async () => {
    const remote = teacherState(); const local = teacherState();
    local.caseFiles["s-test"] = { iep: { longGoal: "هدف الجهاز" } };
    const cloud = api(remote);
    render(<Harness initial={local} cloud={cloud} />);
    await waitFor(() => expect(cloud.restore).toHaveBeenCalled());
    expect(observed).toEqual(local); expect(cloud.save).not.toHaveBeenCalled();
  });
  it("does not upload or restore when signed out", () => {
    const cloud = { ...api(teacherState()), email: null };
    render(<Harness initial={teacherState()} cloud={cloud} />);
    expect(cloud.latest).not.toHaveBeenCalled(); expect(cloud.save).not.toHaveBeenCalled();
  });
  it("keeps local data and blocks automatic uploads when the initial cloud read fails", async () => {
    const cloud = api(null); vi.mocked(cloud.latest).mockRejectedValue(new Error("offline"));
    const local = teacherState();
    render(<Harness initial={local} cloud={cloud} />);
    await waitFor(() => expect(cloud.latest).toHaveBeenCalled());
    expect(observed).toEqual(local); expect(cloud.save).not.toHaveBeenCalled();
  });
  it("blocks a partial file restore", async () => {
    const cloud = api(teacherState());
    vi.mocked(cloud.restore).mockResolvedValue({ state: teacherState(), files: [], missing: 1 });
    render(<Harness initial={defaultState()} cloud={cloud} />);
    await waitFor(() => expect(cloud.restore).toHaveBeenCalled());
    expect(observed).toEqual(defaultState()); expect(cloud.save).not.toHaveBeenCalled();
  });
  it("never copies one account's local data automatically into a different account", async () => {
    localStorage.setItem("masarat-cloud-owner", "another@example.test");
    const cloud = api(null);
    render(<Harness initial={teacherState()} cloud={cloud} />);
    expect(cloud.latest).not.toHaveBeenCalled(); expect(cloud.save).not.toHaveBeenCalled();
  });
  it("treats only navigation changes as equal, not plan or attendance changes", () => {
    const state = teacherState(); const nav = { ...state, activeLessonId: "another" };
    expect(cloudStateKey(state)).toBe(cloudStateKey(nav));
    expect(cloudSyncDecision(defaultState(), state, defaultState())).toBe("restore");
    const attended = setAttendance(state, "s-test", "2026-12-13", 1, "لغتي الخالدة", "حضرت", "2026-12-13T00:00:00Z");
    expect(cloudSyncDecision(attended, state, defaultState())).toBe("conflict");
  });
});

describe("dated attendance", () => {
  it("saves attendance per student, date, period and subject without completing a lesson", () => {
    const before = teacherState();
    let state = setAttendance(before, "s-test", "2026-12-13", 1, "لغتي الخالدة", "حضرت", "2026-12-13T00:00:00Z");
    state = setAttendance(state, "s-test", "2026-12-14", 1, "لغتي الخالدة", "غياب", "2026-12-14T00:00:00Z");
    state = setAttendance(state, "s-test", "2026-12-13", 2, "الرياضيات", "غياب", "2026-12-13T00:00:00Z");
    expect(state.tools.records["attendance"]).toHaveLength(3);
    expect(state.tools.records["attendance"]?.filter((r) => r.values["status"] === "حضرت")).toHaveLength(1);
    expect(state.archive).toEqual(before.archive); expect(state.records).toEqual(before.records);
    expect(state.tools.records["sessions"]).toEqual(before.tools.records["sessions"]);
  });
  it("updates one attendance choice without duplicates and retains its earlier choice", () => {
    let state = setAttendance(teacherState(), "s-test", "2026-12-13", 1, "لغتي الخالدة", "حضرت", "first");
    state = setAttendance(state, "s-test", "2026-12-13", 1, "لغتي الخالدة", "غياب", "second");
    expect(state.tools.records["attendance"]).toHaveLength(1);
    expect(state.tools.records["attendance"]?.[0]?.values["status"]).toBe("غياب");
    expect(state.tools.records["attendance"]?.[0]?.history[0]?.values["status"]).toBe("حضرت");
  });
});
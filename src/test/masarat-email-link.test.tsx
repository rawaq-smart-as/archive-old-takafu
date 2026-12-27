import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { StorageTool } from "@/components/masarat/Storage";
import { defaultState } from "@/lib/masarat/store";
import type { CloudApi } from "@/lib/masarat/types";

vi.mock("@/lib/masarat/files", () => ({ loadFile: vi.fn(async () => null), saveFile: vi.fn(async () => undefined) }));

function cloudWith(emailLink: CloudApi["emailLink"]): CloudApi {
  return {
    ready: true,
    email: null,
    signIn: vi.fn(async () => null),
    signUp: vi.fn(async () => ({ error: null, confirm: false })),
    google: vi.fn(async () => null),
    emailLink,
    signOut: vi.fn(async () => undefined),
    latest: vi.fn(async () => null),
    load: vi.fn(async () => null),
    save: vi.fn(async () => ({ error: null, missing: 0 })),
    restore: vi.fn(async () => ({ error: "unused" })),
  } as unknown as CloudApi;
}

function open() {
  const emailLink = vi.fn(async () => null);
  render(<StorageTool state={defaultState()} update={() => undefined} cloud={cloudWith(emailLink)} />);
  return emailLink;
}

afterEach(cleanup);

it("sends a sign-in link to the typed address and confirms it without asking for a password", async () => {
  const emailLink = open();
  fireEvent.change(screen.getByLabelText("البريد الإلكتروني"), { target: { value: "teacher@example.test" } });
  fireEvent.click(screen.getByRole("button", { name: "أرسلي لي رابط دخول إلى بريدي" }));
  await screen.findByText(/أرسلنا لكِ رابطاً إلى بريدكِ/);
  expect(emailLink).toHaveBeenCalledWith("teacher@example.test");
});

it("asks for the address before reaching the cloud", () => {
  const emailLink = open();
  fireEvent.click(screen.getByRole("button", { name: "أرسلي لي رابط دخول إلى بريدي" }));
  expect(screen.getByRole("alert")).toHaveTextContent("اكتبي بريدكِ أولاً");
  expect(emailLink).not.toHaveBeenCalled();
});

it("shows the cloud's refusal instead of a false confirmation", async () => {
  const emailLink = vi.fn(async () => "محاولات كثيرة. انتظري قليلاً ثم أعيدي المحاولة.");
  render(<StorageTool state={defaultState()} update={() => undefined} cloud={cloudWith(emailLink)} />);
  fireEvent.change(screen.getByLabelText("البريد الإلكتروني"), { target: { value: "teacher@example.test" } });
  fireEvent.click(screen.getByRole("button", { name: "أرسلي لي رابط دخول إلى بريدي" }));
  await screen.findByText(/محاولات كثيرة/);
  expect(screen.queryByText(/أرسلنا لكِ رابطاً/)).not.toBeInTheDocument();
});

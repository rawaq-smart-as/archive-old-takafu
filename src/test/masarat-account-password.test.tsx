import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AccountPassword } from "@/components/masarat/AccountPassword";
import { supabase } from "@/integrations/supabase/client";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { getUser: vi.fn(), updateUser: vi.fn(), signUp: vi.fn() } } }));
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(supabase.auth.getUser).mockResolvedValue({ data: { user: { id: "existing", email: "teacher@example.test" } }, error: null } as Awaited<ReturnType<typeof supabase.auth.getUser>>);
  vi.mocked(supabase.auth.updateUser).mockResolvedValue({ data: { user: { id: "existing" } }, error: null } as Awaited<ReturnType<typeof supabase.auth.updateUser>>);
});
afterEach(cleanup);
function fill(password = "Example-password-42", confirmation = password) {
  render(<AccountPassword email="teacher@example.test" />);
  fireEvent.change(screen.getByLabelText("كلمة المرور الجديدة"), { target: { value: password } });
  fireEvent.change(screen.getByLabelText("تأكيد كلمة المرور الجديدة"), { target: { value: confirmation } });
}
function save() { fireEvent.click(screen.getByRole("button", { name: "حفظ كلمة المرور للحساب نفسه" })); }
it("adds a password to the verified same account without signup or email/ownership changes", async () => {
  fill(); save();
  await screen.findByText(/حُفظت كلمة المرور للحساب نفسه/);
  expect(supabase.auth.updateUser).toHaveBeenCalledWith({ password: "Example-password-42" });
  expect(supabase.auth.signUp).not.toHaveBeenCalled();
  expect(screen.getByLabelText("كلمة المرور الجديدة")).toHaveValue("");
});
it("rejects a short password without reaching auth", () => {
  fill("short"); save();
  expect(screen.getByRole("alert")).toHaveTextContent("8 أحرف");
  expect(supabase.auth.updateUser).not.toHaveBeenCalled();
});
it("rejects mismatched confirmation without changing the account", () => {
  fill("Example-password-42", "Different-password-42"); save();
  expect(screen.getByRole("alert")).toHaveTextContent("غير متطابقتين");
  expect(supabase.auth.updateUser).not.toHaveBeenCalled();
});
it("blocks a changed account", async () => {
  vi.mocked(supabase.auth.getUser).mockResolvedValue({ data: { user: { id: "other", email: "other@example.test" } }, error: null } as Awaited<ReturnType<typeof supabase.auth.getUser>>);
  fill(); save();
  await screen.findByText(/انتهت الجلسة أو تغيّر الحساب/);
  expect(supabase.auth.updateUser).not.toHaveBeenCalled();
});
it("passes the current password only when provided and reports auth refusal without success", async () => {
  vi.mocked(supabase.auth.updateUser).mockResolvedValue({ data: { user: null }, error: { message: "Current password required" } } as Awaited<ReturnType<typeof supabase.auth.updateUser>>);
  fill();
  fireEvent.change(screen.getByLabelText("كلمة المرور الحالية (إن سبق تعيينها)"), { target: { value: "Old-password-42" } });
  save();
  await screen.findByText(/يلزم إدخال كلمة المرور الحالية/);
  expect(supabase.auth.updateUser).toHaveBeenCalledWith({ password: "Example-password-42", current_password: "Old-password-42" });
  expect(screen.queryByText(/حُفظت كلمة المرور للحساب نفسه/)).not.toBeInTheDocument();
});
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import App from "./App";

describe("OrganicScope pre-deployment surface", () => {
  it("keeps contract actions locked without a real address", () => {
    render(<App />);
    expect(screen.getByRole("heading", { name: "Studionet contract not configured" })).not.toBeNull();
    expect(screen.getByRole("button", { name: "Register & assess" })).toHaveProperty("disabled", true);
    expect(screen.getByRole("button", { name: "Load" })).toHaveProperty("disabled", true);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens an explicit provider selector instead of auto-connecting", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("button", { name: "Connect wallet" }));

    expect(screen.getByRole("dialog", { name: "Choose a wallet" })).not.toBeNull();
    expect(screen.getByText("No wallet providers found.")).not.toBeNull();
  });
});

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

  it("shows the complete frozen claim instead of deriving identity from one model", () => {
    render(<App />);

    expect(screen.getByDisplayValue("Wildly Organic")).not.toBeNull();
    expect(screen.getByDisplayValue("Butter Alternative")).not.toBeNull();
    expect(screen.getByDisplayValue("BALT14")).not.toBeNull();
    expect(screen.getByDisplayValue("USDA Certified Organic")).not.toBeNull();
  });

  it("does not impose UTF-16 native limits on Unicode claim fields", () => {
    render(<App />);

    expect(screen.getByLabelText("Seller or brand named on listing")).toHaveProperty("maxLength", -1);
    expect(screen.getByLabelText("Exact product name")).toHaveProperty("maxLength", -1);
    expect(screen.getByLabelText(/SKU or variant/)).toHaveProperty("maxLength", -1);
    expect(screen.getByLabelText("Exact public organic claim")).toHaveProperty("maxLength", -1);
  });

  it("discloses the publisher-binding requirement before submission", () => {
    render(<App />);
    expect(screen.getByText(/listing publisher to match the claimed seller or certified operation/i)).not.toBeNull();
  });
});

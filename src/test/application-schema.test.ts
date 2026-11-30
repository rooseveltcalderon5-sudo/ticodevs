import { describe, expect, it } from "vitest";
import { applicationSchema } from "@/lib/application-schema";

const input = {
  fullName: "Participante Prueba", age: 11, phone: "88888888",
  experience: "Ninguna", comments: "", returnReason: "",
  projectIds: ["00000000-0000-4000-8000-000000000001"],
};

describe("Application rules", () => {
  it("rejects age 10", () => {
    expect(applicationSchema.safeParse({ ...input, age: 10 }).success).toBe(false);
  });
  it("accepts age 11", () => {
    expect(applicationSchema.safeParse(input).success).toBe(true);
  });
  it("preserves multiple independent project selections", () => {
    const ids = [...input.projectIds, "00000000-0000-4000-8000-000000000002"];
    expect(applicationSchema.parse({ ...input, projectIds: ids }).projectIds).toEqual(ids);
  });
});
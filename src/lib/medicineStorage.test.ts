import { it, expect } from "vitest";
import { medicineStorage } from "./medicineStorage";
it("separa contas e conserva as entradas sem titular sem atribuí-las", () => {
  localStorage.setItem("flora.medicine.plan", "123");
  const a = medicineStorage("a"), b = medicineStorage("b");
  expect(a.loadMedicineState("plan", 0)).toBe(0);
  expect(a.saveMedicineState("plan", 456)).toBe(true);
  expect(b.loadMedicineState("plan", 0)).toBe(0);
  expect(a.loadMedicineState("plan", 0)).toBe(456);
  expect(localStorage.getItem("flora.medicine.plan")).toBe("123");
  expect(medicineStorage("").saveMedicineState("plan", 0)).toBe(false);
});

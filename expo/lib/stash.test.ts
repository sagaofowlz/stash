import { describe, expect, test } from "bun:test";

import { buildIndex, canMoveInto, labelCode, labelPayload, parseLabel, parseQuantity, parseTags, pathLabel } from "./stash";

const locations = [
  { id: "home", parentId: null, name: "Home", kind: "home" },
  { id: "bedroom", parentId: "home", name: "Bedroom", kind: "room" },
  { id: "closet", parentId: "bedroom", name: "Closet", kind: "closet" },
  { id: "shelf", parentId: "closet", name: "Shelf 2", kind: "shelf" },
  { id: "box", parentId: "shelf", name: "Box 04", kind: "box" },
  { id: "garage", parentId: null, name: "Garage", kind: "room" },
];
const index = buildIndex(locations);

describe("where a thing is", () => {
  test("the path runs from the room down to the box, without the home", () => {
    expect(pathLabel(index, "box")).toBe("Bedroom → Closet → Shelf 2 → Box 04");
  });
  test("a home on its own is still named", () => {
    expect(pathLabel(index, "home")).toBe("Home");
  });
  test("an item without a location has no path", () => {
    expect(pathLabel(index, null)).toBe("");
  });
});

describe("moving locations", () => {
  test("a location cannot move into itself or into something inside it", () => {
    expect(canMoveInto(index, "bedroom", "bedroom")).toBe(false);
    expect(canMoveInto(index, "bedroom", "box")).toBe(false);
  });
  test("a location can move elsewhere or to the top level", () => {
    expect(canMoveInto(index, "closet", "garage")).toBe(true);
    expect(canMoveInto(index, "closet", null)).toBe(true);
  });
});

describe("box labels", () => {
  const token = "a3f92c1b0d4e4f6a8b7c6d5e4f3a2b1c";
  test("a scanned label gives back its token", () => {
    expect(parseLabel(labelPayload(token))).toBe(token);
  });
  test("the printed code can be typed with or without the dash", () => {
    expect(labelCode(token)).toBe("A3F9-2C1B");
    expect(parseLabel("A3F9-2C1B")).toBe("a3f92c1b");
    expect(parseLabel(" a3f9 2c1b ")).toBe("a3f92c1b");
  });
  test("other QR codes are not Stash labels", () => {
    expect(parseLabel("https://example.com")).toBeNull();
    expect(parseLabel("stash://l/short")).toBeNull();
  });
});

describe("item input", () => {
  test("tags are split, trimmed and not repeated", () => {
    expect(parseTags("cables, #winter,  Cables ,spare parts")).toEqual(["cables", "winter", "spare parts"]);
  });
  test("quantity is at least 1", () => {
    expect(parseQuantity("3")).toBe(3);
    expect(parseQuantity("0")).toBe(1);
    expect(parseQuantity("abc")).toBe(1);
  });
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { orderProviders, type Provider } from "./index";

const MB = 1024 * 1024;

const upload = async () => "";
const providers: Provider[] = [
  { id: "big", name: "Big", maxMB: 1024, expire: "", upload },
  {
    id: "image",
    name: "Image",
    maxMB: 64,
    expire: "",
    imageOnly: true,
    upload,
  },
  { id: "small", name: "Small", maxMB: 100, expire: "", upload },
  { id: "mid", name: "Mid", maxMB: 200, expire: "", upload },
];

const ids = (list: Provider[]) => list.map((p) => p.id);
const file = (sizeMB: number, type = "text/plain") => ({
  size: sizeMB * MB,
  type,
});

test("sorts compatible providers by smallest limit first", () => {
  assert.deepEqual(
    ids(orderProviders(providers, file(1, "image/png"), new Set(), null)),
    ["image", "small", "mid", "big"],
  );
});

test("skips image-only providers for non-image files", () => {
  assert.deepEqual(ids(orderProviders(providers, file(1), new Set(), null)), [
    "small",
    "mid",
    "big",
  ]);
});

test("skips providers whose limit is below the file size", () => {
  assert.deepEqual(ids(orderProviders(providers, file(150), new Set(), null)), [
    "mid",
    "big",
  ]);
});

test("skips already tried providers", () => {
  assert.deepEqual(
    ids(orderProviders(providers, file(1), new Set(["small", "big"]), null)),
    ["mid"],
  );
});

test("puts the selected provider first when compatible", () => {
  assert.deepEqual(ids(orderProviders(providers, file(1), new Set(), "big")), [
    "big",
    "small",
    "mid",
  ]);
});

test("ignores the selection when the selected provider is incompatible", () => {
  assert.deepEqual(
    ids(orderProviders(providers, file(1), new Set(), "image")),
    ["small", "mid", "big"],
  );
  assert.deepEqual(
    ids(orderProviders(providers, file(1), new Set(["big"]), "big")),
    ["small", "mid"],
  );
});

test("returns an empty list when nothing fits", () => {
  assert.deepEqual(orderProviders(providers, file(2048), new Set(), null), []);
});

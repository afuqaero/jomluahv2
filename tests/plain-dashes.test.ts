import assert from "node:assert/strict";
import test from "node:test";
import { dashFilter, plainDashes } from "../app/lib/plainDashes.ts";

const stream = (pieces: string[]) => { let out = ""; const filter = dashFilter((text) => { out += text; }); pieces.forEach(filter.push); filter.end(); return out; };

test("em dashes in a reply become ordinary punctuation", () => {
  assert.equal(plainDashes("Jom borak pasal entry ni — \"A small win\"."), "Jom borak pasal entry ni, \"A small win\".");
  assert.equal(plainDashes("Betul ke? — Ya."), "Betul ke? Ya.");
  assert.equal(plainDashes("sikit—satu otak – satu tangan"), "sikit, satu otak, satu tangan");
});

test("bullets, tables and number ranges are left readable", () => {
  const table = "| Masa | Buat |\n|---|---|\n| 9–10 | — |";
  assert.equal(plainDashes(table), "| Masa | Buat |\n|---|---|\n| 9–10 | - |");
  assert.equal(plainDashes("- satu\n— dua"), "- satu\n- dua");
});

test("a streamed reply reads the same however it is split", () => {
  const text = "Aku nak tanya — masa you siap, apa rasa?\n\n- lega — sangat\n\nOk—bye";
  const expected = plainDashes(text);
  assert.doesNotMatch(expected, /—/);
  for (let size = 1; size <= 7; size++) assert.equal(stream(text.match(new RegExp(`[\\s\\S]{1,${size}}`, "g"))!), expected);
});

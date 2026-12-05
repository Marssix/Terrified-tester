import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { correctTurn, describeGame } from "../src/seller.js";

describe("correctTurn", () => {
  it("tyhjä puhe saa oletuslauseen", () => {
    assert.deepEqual(correctTurn({ toiminto: "puhu", puhe: "  " }, null), { toiminto: "puhu", puhe: "No mitäs tykkäät?" });
  });

  it("hyväksyntä ilman tarjousta muuttuu puheeksi", () => {
    assert.deepEqual(correctTurn({ toiminto: "hyväksy", puhe: "" }, null), { toiminto: "puhu", puhe: "Mitä tarjoat?" });
  });

  it("hylkäys vaatii viimeisen tarjouksen", () => {
    assert.equal(correctTurn({ toiminto: "hylkää", puhe: "" }, { eur: 20, final: false }).toiminto, "puhu");
    assert.equal(correctTurn({ toiminto: "hylkää", puhe: "" }, { eur: 20, final: true }).toiminto, "hylkää");
  });

  it("kelvollinen siirto säilyy", () => {
    const turn = { toiminto: "hyväksy", puhe: "" };
    assert.equal(correctTurn(turn, { eur: 20, final: false }), turn);
  });
});

describe("describeGame", () => {
  it("sisältää tuotteen, ostajan ja vihjeen, ja jättää puuttuvat pois", () => {
    const text = describeGame({ product: "Purkki", productDescription: "kultaa", buyer: "Pirkko", weaknessHint: "lapsenlapset" });
    assert.equal(text, "Tuote: Purkki (kultaa)\nOstaja: Pirkko\nVihje ostajan heikkoudesta: lapsenlapset");
  });
});

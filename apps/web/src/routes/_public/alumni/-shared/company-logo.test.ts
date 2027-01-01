import { expect, test } from "bun:test";
import { companyLogo } from "./company-logo";

test("matches known company names without assigning unrelated logos", () => {
  expect(companyLogo("PT. Bukalapak.com Tbk")?.src).toBe("/company-logos/bukalapak.svg");
  expect(companyLogo("Grab")?.src).toBe("/company-logos/grab.svg");
  expect(companyLogo("PT. Bank Mandiri (Persero) Tbk")?.src).toBe("/company-logos/mandiri.svg");
  expect(companyLogo("Shopee")?.src).toBe("/company-logos/shopee.svg");
  expect(companyLogo("PT GOTO GOJEK TOKOPEDIA TBK")?.src).toBe("/company-logos/goto.svg");
  expect(companyLogo("Sinar Perdana Motor")).toBeUndefined();
  expect(companyLogo("")).toBeUndefined();
});

test("matches banks across the spellings used upstream", () => {
  expect(companyLogo("PT Bank Rakyat Indonesia")?.src).toBe("/company-logos/bri.svg");
  expect(companyLogo("PT. Bank Rakyat Indonesia")?.src).toBe("/company-logos/bri.svg");
  expect(companyLogo("BRI")?.src).toBe("/company-logos/bri.svg");
  expect(companyLogo("Bank Negara Indonesia")?.src).toBe("/company-logos/bni.svg");
  expect(companyLogo("PT.Bank Negara Indonesia")?.src).toBe("/company-logos/bni.svg");
  expect(companyLogo("PT. BCA, Tbk")?.src).toBe("/company-logos/bca.svg");
  expect(companyLogo("Bank CIMB Niaga")?.src).toBe("/company-logos/cimb-niaga.svg");
  expect(companyLogo("PT. CIMB NIAGA")?.src).toBe("/company-logos/cimb-niaga.svg");
  expect(companyLogo("PT Bank Syariah Indonesia")?.src).toBe("/company-logos/bsi.svg");
  expect(companyLogo("MUFG Bank, Ltd.")?.src).toBe("/company-logos/mufg.svg");
  expect(companyLogo("PT. Bank SMBC Indonesia")?.src).toBe("/company-logos/smbc.svg");
  expect(companyLogo("Bank Danamon Indonesia")?.src).toBe("/company-logos/danamon.svg");
});

test("prefers the more specific company over its parent", () => {
  expect(companyLogo("BNI Life Insurance")?.src).toBe("/company-logos/bni-life.svg");
  expect(companyLogo("PT. BRI Asuransi Indonesia")).toBeUndefined();
});

test("matches unicorns and large employers", () => {
  expect(companyLogo("DANA Indonesia")).toBeUndefined();
  expect(companyLogo("tiket.com")?.src).toBe("/company-logos/tiket.svg");
  expect(companyLogo("PT Global Tiket Network (tiket.com)")?.src).toBe("/company-logos/tiket.svg");
  expect(companyLogo("PT Telkomsel")?.src).toBe("/company-logos/telkomsel.svg");
  expect(companyLogo("PT. Telekomunikasi Selular Indonesia")?.src).toBe(
    "/company-logos/telkomsel.svg",
  );
  expect(companyLogo("Indosat Ooredoo Hutchison")?.src).toBe("/company-logos/indosat.svg");
  expect(companyLogo("XLSmart")).toBeUndefined();
  expect(companyLogo("PT Pertamina (Persero)")?.src).toBe("/company-logos/pertamina.svg");
  expect(companyLogo("Mitsubishi Motors")?.src).toBe("/company-logos/mitsubishi.svg");
  expect(companyLogo("Rakuten Group")?.src).toBe("/company-logos/rakuten.svg");
  expect(companyLogo("Amazon Web Services")?.src).toBe("/company-logos/aws.svg");
  expect(companyLogo("ByteDance")?.src).toBe("/company-logos/bytedance.svg");
});

test("leaves unmapped employers without a logo", () => {
  expect(companyLogo("Traveloka Indonesia")).toBeUndefined();
  expect(companyLogo("Mamikos")).toBeUndefined();
  expect(companyLogo("PT. Deloitte Consulting")).toBeUndefined();
  expect(companyLogo("KPMG")).toBeUndefined();
  expect(companyLogo("PT. NESTLE INDONESIA")).toBeUndefined();
  expect(companyLogo("PT Freeport Indonesia")).toBeUndefined();
  expect(companyLogo("Universitas Gadjah Mada")).toBeUndefined();
});

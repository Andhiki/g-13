// Match specific subsidiaries before their parent companies.
// The number is the logo's width at a height of 16, so the text beside it does not move when it loads.
const companyLogos: [RegExp, string, number][] = [
  [/\bbni\s+life\b/i, "bni-life.svg", 15.96],
  [/\bshopee\b/i, "shopee.svg", 16],
  [/\bbukalapak\b/i, "bukalapak.svg", 16],
  [/^gojek$/i, "gojek.svg", 16],
  [/^grab$/i, "grab.svg", 41.29],
  [/\bsamsung\b/i, "samsung.svg", 16],
  [/bytedance/i, "bytedance.svg", 16],
  [/\bgoto\s+gojek\s+tokopedia\b/i, "goto.svg", 38.37],
  [/tiket\.com|global tiket network/i, "tiket.svg", 73.56],
  [/amazon web services/i, "aws.svg", 26.76],
  [/rakuten/i, "rakuten.svg", 16],
  [/mitsubishi/i, "mitsubishi.svg", 18.55],
  [/bank rakyat indonesia|\bbri\b(?!\s+asuransi)/i, "bri.svg", 16.06],
  [/bank negara indonesia|\bbni\b/i, "bni.svg", 16],
  [/\bbca\b/i, "bca.svg", 16],
  [/cimb/i, "cimb-niaga.svg", 16.04],
  [/bank syariah indonesia|\bbsi\b/i, "bsi.svg", 32.95],
  [/\bmufg\b/i, "mufg.svg", 22.33],
  [/bank mandiri/i, "mandiri.svg", 54.83],
  [/\bdanamon\b/i, "danamon.svg", 39.65],
  [/\bbank\s+smbc\s+indonesia\b/i, "smbc.svg", 36.08],
  [/pertamina/i, "pertamina.svg", 21.06],
  [/telkomsel|telekomunikasi selular/i, "telkomsel.svg", 11.66],
  [/indosat/i, "indosat.svg", 15.94],
];

export function companyLogo(employer: string) {
  const match = companyLogos.find(([pattern]) => pattern.test(employer.trim()));
  return match && { src: `/company-logos/${match[1]}`, width: match[2], height: 16 };
}

/** Campos da ficha de fábrica, na ordem em que aparecem. Campo sem fonte fica ausente. */
export const labels = {
  line: "Linha",
  year: "Ano de lançamento",
  format: "Formato",
  os: "Sistema de lançamento",
  screen: "Tela",
  inches: "Tamanho da tela",
  resolution: "Resolução",
  hz: "Taxa de atualização",
  coverScreen: "Tela externa",
  coverInches: "Tamanho da tela externa",
  coverResolution: "Resolução da tela externa",
  coverHz: "Taxa de atualização da tela externa",
  chip: "Processador",
  virtualRam: "RAM virtual",
  expansion: "Cartão de memória",
  rear: "Câmeras traseiras",
  stabilization: "Estabilização",
  zoom: "Zoom óptico",
  video: "Vídeo",
  front: "Câmera frontal",
  frontVideo: "Vídeo da frontal",
  mah: "Bateria típica",
  autonomy: "Autonomia declarada",
  wired: "Recarga por cabo (aparelho)",
  charger: "Carregador na caixa",
  wireless: "Recarga sem fio",
  connector: "Conector",
  network: "Rede móvel",
  sim: "Chip físico",
  esim: "eSIM",
  nfc: "NFC",
  bluetooth: "Bluetooth",
  wifi: "Wi-Fi",
  biometrics: "Biometria",
  dims: "Dimensões",
  weight: "Peso",
  ip: "Resistência",
} as const;

export type SpecKey = keyof typeof labels;
export type Specs = Partial<Record<SpecKey, string | number>>;

/** campos guardados como número; o resto é texto */
export const units: Partial<Record<SpecKey, string>> = { year: "", inches: "″", coverInches: "″", hz: " Hz", coverHz: " Hz", mah: " mAh", weight: " g" };

export const groups: [string, SpecKey[]][] = [
  ["Aparelho", ["line", "year", "format", "os", "dims", "weight", "ip"]],
  ["Tela", ["screen", "inches", "resolution", "hz", "coverScreen", "coverInches", "coverResolution", "coverHz"]],
  ["Desempenho", ["chip", "virtualRam", "expansion"]],
  ["Câmeras", ["rear", "stabilization", "zoom", "video", "front", "frontVideo"]],
  ["Bateria", ["mah", "autonomy", "wired", "charger", "wireless", "connector"]],
  ["Conexões", ["network", "sim", "esim", "nfc", "bluetooth", "wifi", "biometrics"]],
];

export const specText = (k: SpecKey, v: string | number) =>
  typeof v !== "number" ? v : k === "year" ? String(v) : v.toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + (units[k] ?? "");

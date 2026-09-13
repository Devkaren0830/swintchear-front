// Datos de países compartidos entre componentes
export const countries = [
  {
    name: "Colombia",
    code: "+57",
    flag: "🇨🇴",
    placeholder: "300 123 4567",
    maxLength: 10,
  },
  {
    name: "México",
    code: "+52",
    flag: "🇲🇽",
    placeholder: "55 1234 5678",
    maxLength: 10,
  },
  {
    name: "España",
    code: "+34",
    flag: "🇪🇸",
    placeholder: "612 345 678",
    maxLength: 9,
  },
  {
    name: "Estados Unidos",
    code: "+1",
    flag: "🇺🇸",
    placeholder: "202-555-0143",
    maxLength: 10,
  },
  {
    name: "Argentina",
    code: "+54",
    flag: "🇦🇷",
    placeholder: "9 11 2345-6789",
    maxLength: 11,
  },
  {
    name: "Chile",
    code: "+56",
    flag: "🇨🇱",
    placeholder: "9 1234 5678",
    maxLength: 9,
  },
  {
    name: "Perú",
    code: "+51",
    flag: "🇵🇪",
    placeholder: "912 345 678",
    maxLength: 9,
  },
  {
    name: "Ecuador",
    code: "+593",
    flag: "🇪🇨",
    placeholder: "9 1234 5678",
    maxLength: 9,
  },
  {
    name: "Venezuela",
    code: "+58",
    flag: "🇻🇪",
    placeholder: "412 123 4567",
    maxLength: 10,
  },
  {
    name: "Bolivia",
    code: "+591",
    flag: "🇧🇴",
    placeholder: "7123 4567",
    maxLength: 8,
  },
  {
    name: "Paraguay",
    code: "+595",
    flag: "🇵🇾",
    placeholder: "981 123 456",
    maxLength: 9,
  },
  {
    name: "Uruguay",
    code: "+598",
    flag: "🇺🇾",
    placeholder: "99 123 456",
    maxLength: 9,
  },
  {
    name: "Costa Rica",
    code: "+506",
    flag: "🇨🇷",
    placeholder: "8123 4567",
    maxLength: 8,
  },
  {
    name: "Panamá",
    code: "+507",
    flag: "🇵🇦",
    placeholder: "6123-4567",
    maxLength: 8,
  },
];

const configuredApiUrl =
  import.meta.env.VITE_API_URL || "http://localhost:4000/api";
const normalizedApiUrl = configuredApiUrl.replace(/\/+$/, "");

export const API_URL = normalizedApiUrl.endsWith("/api")
  ? normalizedApiUrl
  : `${normalizedApiUrl}/api`;

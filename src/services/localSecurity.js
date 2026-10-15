import instance from "../config/axios.js";

const LEGACY_SECURITY_KEY = "sw_local_security";
const SECURITY_PHONE_KEY = "sw_security_phone";
const SECURITY_VERSION = 1;
const LEGACY_PBKDF2_ITERATIONS = 310_000;
const PASSWORD_MIN_LENGTH = 4;

const getCrypto = () => {
  if (!globalThis.crypto?.subtle || !globalThis.crypto?.getRandomValues) {
    throw new Error("La protección local requiere Web Crypto en este dispositivo.");
  }
  return globalThis.crypto;
};

const hexToBytes = (hex) => {
  if (typeof hex !== "string" || !/^(?:[0-9a-f]{2})+$/i.test(hex)) {
    throw new Error("La configuración antigua de seguridad local no es válida.");
  }
  return Uint8Array.from(hex.match(/.{2}/g), (byte) => Number.parseInt(byte, 16));
};

const readLegacyPasswordRecord = () => {
  const raw = localStorage.getItem(LEGACY_SECURITY_KEY);
  if (!raw) return null;

  let record;
  try {
    record = JSON.parse(raw);
  } catch {
    throw new Error("La configuración antigua de seguridad local está dañada.");
  }

  if (
    record?.version !== SECURITY_VERSION ||
    record?.enabled !== true ||
    !Number.isInteger(record?.iterations) ||
    record.iterations < 1 ||
    !record.salt ||
    !record.verifier
  ) {
    throw new Error("La configuración antigua de seguridad local no es válida.");
  }
  return record;
};

const verifyLegacyPassword = async (password) => {
  const record = readLegacyPasswordRecord();
  if (!record) return false;

  const cryptoApi = getCrypto();
  const key = await cryptoApi.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const derived = new Uint8Array(
    await cryptoApi.subtle.deriveBits(
      {
        name: "PBKDF2",
        hash: "SHA-256",
        salt: hexToBytes(record.salt),
        iterations: Math.min(
          record.iterations,
          LEGACY_PBKDF2_ITERATIONS,
        ),
      },
      key,
      256,
    ),
  );
  const stored = hexToBytes(record.verifier);
  if (derived.length !== stored.length) return false;
  let difference = 0;
  for (let index = 0; index < derived.length; index += 1) {
    difference |= derived[index] ^ stored[index];
  }
  return difference === 0;
};

export const getStoredSecurityPhone = () =>
  localStorage.getItem(SECURITY_PHONE_KEY) || null;

export const rememberSecurityPhone = (phone) => {
  if (phone) localStorage.setItem(SECURITY_PHONE_KEY, String(phone));
};

export const clearStoredSecurityPhone = () =>
  localStorage.removeItem(SECURITY_PHONE_KEY);

export const hasLegacyLocalPassword = () =>
  Boolean(readLegacyPasswordRecord());

export const verifyLegacyLocalPassword = verifyLegacyPassword;

export const getPasswordLockStatus = async (phone) => {
  if (phone) {
    const response = await instance.get(
      `/app-lock/status/${encodeURIComponent(phone)}`,
      { skipAuth: true },
    );
    if (response.data.enabled) {
      rememberSecurityPhone(phone);
      return { enabled: true, phone, legacy: false };
    }
  }

  if (hasLegacyLocalPassword()) {
    return { enabled: true, phone: phone || getStoredSecurityPhone(), legacy: true };
  }

  clearStoredSecurityPhone();
  return { enabled: false, phone: null, legacy: false };
};

export const verifyRemoteLocalPassword = async (phone, password) => {
  const response = await instance.post(
    "/app-lock/unlock",
    { phone, password },
    { skipAuth: true },
  );
  return response.data.success === true;
};

export const saveLocalPassword = async ({
  phone,
  password,
  currentPassword = "",
  legacy = false,
}) => {
  if (legacy && !(await verifyLegacyPassword(currentPassword))) {
    throw new Error("La contraseña actual no es correcta.");
  }
  const response = await instance.put(
    "/app-lock",
    {
      password,
      currentPassword: legacy ? undefined : currentPassword,
    },
  );
  if (legacy) localStorage.removeItem(LEGACY_SECURITY_KEY);
  rememberSecurityPhone(phone);
  return response.data.success === true;
};

export const removeLocalPassword = async ({
  phone,
  currentPassword,
  legacy = false,
}) => {
  if (legacy) {
    if (!(await verifyLegacyPassword(currentPassword))) return false;
    localStorage.removeItem(LEGACY_SECURITY_KEY);
    clearStoredSecurityPhone();
    return true;
  }
  const response = await instance.delete("/app-lock", {
    data: { currentPassword },
  });
  clearStoredSecurityPhone();
  return response.data.success === true;
};

export const requestAppLockOnSessionExit = (phone) => {
  if (!phone) return;
  rememberSecurityPhone(phone);
  window.dispatchEvent(
    new CustomEvent("sw:app-lock", { detail: { phone: String(phone) } }),
  );
};

export const localSecurityLimits = {
  minimumPasswordLength: PASSWORD_MIN_LENGTH,
};

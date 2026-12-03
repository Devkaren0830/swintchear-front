import instance from "./axios";

const authConfig = {
  login: async (phoneNumber, countryCode, deliveryMethod) => {
    try {
      const payload = { phoneNumber, countryCode };
      if (deliveryMethod) payload.deliveryMethod = deliveryMethod;
      // El backend espera la confirmación de entrega de WhatsApp antes de
      // responder, y eso puede tardar más que el timeout general (10 s).
      const response = await instance.post("/send-otp", payload, {
        skipAuth: true,
        timeout: 45000,
      });
      return response.data;
    } catch (error) {
      console.error("Error al iniciar sesión:", error);
      throw error;
    }
  },

  verifyOTP: async (phoneNumber, countryCode, code) => {
    try {
      const response = await instance.post(
        "/verify-otp",
        {
          phoneNumber,
          countryCode,
          code,
        },
        { skipAuth: true },
      );
      return response.data;
    } catch (error) {
      console.error("Error al verificar el código OTP:", error);
      throw error;
    }
  },

  me: async () => {
    try {
      const response = await instance.get("/me");
      return response.data;
    } catch (error) {
      console.error("Error al obtener los datos del usuario:", error);
      throw error;
    }
  },
};

export default authConfig;

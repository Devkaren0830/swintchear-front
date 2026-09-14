# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
# Switchear Frontend

Frontend React/Vite empaquetado como aplicación Android mediante Capacitor.

## Desarrollo web

```bash
npm install
npm run dev
```

Vite selecciona automáticamente las URLs según el modo:

- `npm run dev` usa [.env.development](./.env.development) y apunta a
  `http://localhost:4000`.
- `npm run build:prod` usa [.env.production](./.env.production) y apunta al backend
  público de Render.

Si cambias de entorno, no necesitas modificar el código; solo ejecuta el
comando correspondiente. Estas variables no deben contener credenciales.

### Aplicaciones separadas

Para generar las aplicaciones Android separadas:

```bash
# Desarrollo: com.switchear.dev, usa localhost
npm run android:dev

# Producción: com.switchear.app, usa Render
npm run android:prod
```

La aplicación de desarrollo y la de producción tienen identificadores Android
distintos, por lo que pueden instalarse simultáneamente. El APK de desarrollo
se genera con `assembleDevelopmentDebug`. La variante de producción usa
`assembleProductionRelease` y debe firmarse con el keystore real antes de
distribuirla.

## Generar la aplicación Android

Requisitos:

- Node.js y las dependencias de este proyecto.
- Android Studio con el SDK Android.
- JDK compatible con la versión de Gradle/Android configurada por Capacitor.

Desde `Switchear Frond/`:

```bash
npm run build
npm run sync:android
npm run android
```

`npm run android` abre el proyecto nativo en Android Studio. Para crear un APK
de pruebas desde `Switchear Frond/android/`:

```bash
./gradlew assembleDebug
```

El APK se genera en `android/app/build/outputs/apk/debug/`.

## Publicación

### Backend en Render

El backend incluye [Dockerfile](../Switchear%20Back/Dockerfile) y
`render.yaml` en la raíz del proyecto para desplegarlo en Render.
Después de crear el servicio, configura sus variables de entorno usando
`.env.example`. Las variables sensibles (`JWT_SECRET`, credenciales de MySQL,
SMTP, Cloudinary y proveedores de OTP) deben configurarse en Railway, nunca en
Render, nunca en el repositorio.

Cuando Render entregue la URL pública del backend, copia
`.env.production.example` como `.env.production` y reemplaza
`TU-BACKEND.onrender.com` por esa URL. Luego genera el frontend y sincroniza
Android. La misma URL debe permitir HTTP y Socket.IO sobre HTTPS.

Para distribuir la aplicación se debe generar una variante `release` firmada
con un keystore almacenado fuera del repositorio. Google Play normalmente
requiere un Android App Bundle:

```bash
cd android
./gradlew bundleRelease
```

La firma, el keystore y sus contraseñas deben configurarse mediante variables
locales o la configuración segura del sistema de CI. No se deben subir al
repositorio.

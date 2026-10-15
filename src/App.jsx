import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import AuthFlow from "./components/AuthFlow.jsx";
import Inicio from "./components/Inicio.jsx";
import AppLock from "./components/AppLock.jsx";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={<AppLock><AuthFlow /></AppLock>}
        />
        <Route
          path="/chat"
          element={<AppLock><Inicio /></AppLock>}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

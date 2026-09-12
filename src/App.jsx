import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import AuthFlow from "./components/AuthFlow.jsx";
import Inicio from "./components/Inicio.jsx";
import AdminPanel from "./components/AdminPanel.jsx";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<AuthFlow />} />
        <Route path="/chat" element={<Inicio />} />
        <Route path="/admin" element={<AdminPanel isOpen={true} onClose={() => {}} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

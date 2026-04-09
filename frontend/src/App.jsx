import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { MarketplaceLayout } from "./components/MarketplaceLayout";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { getPostAuthPath, useAuth } from "./context/AuthContext";
import { BlockedPage } from "./pages/BlockedPage";
import { DashboardAdmin } from "./pages/DashboardAdmin";
import { DashboardClient } from "./pages/DashboardClient";
import { DashboardPrestataire } from "./pages/DashboardPrestataire";
import { Home } from "./pages/Home";
import { Login } from "./pages/Login";
import { PrestataireServiceFormPage } from "./pages/PrestataireServiceFormPage";
import { PrestataireServicesPage } from "./pages/PrestataireServicesPage";
import { ProfilePage } from "./pages/ProfilePage";
import { Register } from "./pages/Register";
import { ServiceDetail } from "./pages/ServiceDetail";
import { ServiceRequestPage } from "./pages/ServiceRequestPage";
import { ServicesList } from "./pages/ServicesList";
import { WaitingApproval } from "./pages/WaitingApproval";

function PrestataireDashboardGate() {
  return (
    <ProtectedRoute roles={["prestataire"]} requireVerifiedPrestataire>
      <DashboardPrestataire />
    </ProtectedRoute>
  );
}

function ClientDashboardGate() {
  return (
    <ProtectedRoute roles={["client"]}>
      <DashboardClient />
    </ProtectedRoute>
  );
}

function AdminDashboardGate() {
  return (
    <ProtectedRoute roles={["admin"]}>
      <DashboardAdmin />
    </ProtectedRoute>
  );
}

function ClientServiceRequestGate() {
  return (
    <ProtectedRoute roles={["client"]}>
      <ServiceRequestPage />
    </ProtectedRoute>
  );
}

function PrestataireServicesGate() {
  return (
    <ProtectedRoute roles={["prestataire"]} requireVerifiedPrestataire>
      <PrestataireServicesPage />
    </ProtectedRoute>
  );
}

function PrestataireServiceNewGate() {
  return (
    <ProtectedRoute roles={["prestataire"]} requireVerifiedPrestataire>
      <PrestataireServiceFormPage />
    </ProtectedRoute>
  );
}

function PrestataireServiceEditGate() {
  return (
    <ProtectedRoute roles={["prestataire"]} requireVerifiedPrestataire>
      <PrestataireServiceFormPage />
    </ProtectedRoute>
  );
}

function AppRoutes() {
  const { booting } = useAuth();

  if (booting) {
    return (
      <div className="boot-screen">
        <div className="spinner" />
        <p>Chargement…</p>
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/blocked" element={<BlockedPage />} />

      <Route element={<MarketplaceLayout />}>
        <Route path="/services" element={<ServicesList />} />
        <Route path="/services/:id" element={<ServiceDetail />} />
      </Route>

      <Route element={<ProtectedRoute><AppShell /></ProtectedRoute>}>
        <Route path="profile" element={<ProfilePage />} />
        <Route path="waiting-approval" element={<WaitingApproval />} />
        <Route path="client/dashboard" element={<ClientDashboardGate />} />
        <Route path="prestataire/dashboard" element={<PrestataireDashboardGate />} />
        <Route path="prestataire/services" element={<PrestataireServicesGate />} />
        <Route path="prestataire/services/new" element={<PrestataireServiceNewGate />} />
        <Route path="prestataire/services/:id/edit" element={<PrestataireServiceEditGate />} />
        <Route path="services/:id/demande" element={<ClientServiceRequestGate />} />
        <Route path="admin/dashboard" element={<AdminDashboardGate />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return <AppRoutes />;
}

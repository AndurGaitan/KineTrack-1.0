import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider, useApp } from './contexts/AppContext';
import { BottomNav } from './components/BottomNav';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginPage } from './pages/LoginPage';
import { LandingPage } from './pages/LandingPage';
import { DashboardPage } from './pages/DashboardPage';
import { SectorDetailPage } from './pages/SectorDetailPage';
import { PatientDetailPage } from './pages/PatientDetailPage';
import { PatientFormPage } from './pages/PatientFormPage';
import { ScoreCalculatorPage } from './pages/ScoreCalculatorPage';
import { VMIHubPage } from './pages/VMIHubPage';
import { VMIEntryPage } from './pages/VMIEntryPage';
import { VMIRecordDetailPage } from './pages/VMIRecordDetailPage';
import { NIVHubPage } from './pages/NIVHubPage';
import { NIVEntryPage } from './pages/NIVEntryPage';
import { NIVRecordDetailPage } from './pages/NIVRecordDetailPage';
import { HFNCHubPage } from './pages/HFNCHubPage';
import { HFNCEntryPage } from './pages/HFNCEntryPage';
import { HFNCRecordDetailPage } from './pages/HFNCRecordDetailPage';
import { TrachHubPage } from './pages/TrachHubPage';
import { TrachEntryPage } from './pages/TrachEntryPage';
import { TrachRecordDetailPage } from './pages/TrachRecordDetailPage';
import { ClosedPatientsPage } from './pages/ClosedPatientsPage';
import { ProfilePage } from './pages/ProfilePage';
import { PrestacionFormPage } from './pages/PrestacionFormPage';
import { MrcAssessmentFormPage } from './pages/MrcAssessmentFormPage';
import { GcsFormPage } from './pages/GcsFormPage';
import { CuffCheckPage } from './pages/CuffCheckPage';
import { SwallowingAssessmentPage } from './pages/SwallowingAssessmentPage';
import { PaseDeGuardiaPage } from './pages/PaseDeGuardiaPage';
import { PaseGeneralPage } from './pages/PaseGeneralPage';
import { AdmissionSeverityPage } from './pages/coordinator/AdmissionSeverityPage';
import { ExtubationCohortPage } from './pages/coordinator/ExtubationCohortPage';
import { MonthlyReportPage } from './pages/coordinator/MonthlyReportPage';
import { CoordinatorDashboardPage } from './pages/coordinator/CoordinatorDashboardPage';
import { SectorsAdminPage } from './pages/coordinator/SectorsAdminPage';
import { ProtocolsAdminPage } from './pages/coordinator/ProtocolsAdminPage';
import { UsersAdminPage } from './pages/coordinator/UsersAdminPage';
import { SchedulePage } from './pages/coordinator/SchedulePage';
import { VMIPatientsListPage } from './pages/coordinator/VMIPatientsListPage';
import { BulkPrestacionPage } from './pages/coordinator/BulkPrestacionPage';
import { StagePage } from './pages/coordinator/StagePage';
import { MeetingViewPage } from './pages/coordinator/MeetingViewPage';
import { ExecutiveViewPage } from './pages/coordinator/ExecutiveViewPage';
import { CalendarsPage } from './pages/coordinator/CalendarsPage';
import { QualityShadowPage } from './pages/coordinator/QualityShadowPage';
import { ProtocolLibraryPage } from './pages/coordinator/ProtocolLibraryPage';
import { UpdateNotice } from './components/UpdateNotice';
import { NursingPage } from './pages/NursingPage';
import { InterconsultsPage } from './pages/InterconsultsPage';
import { InterconsultsProvider } from './contexts/InterconsultsContext';
import { DecannulationBoardPage } from './pages/coordinator/DecannulationBoardPage';
import { ScrollToTop } from './components/ScrollToTop';
import { Toaster } from './components/Toaster';
import { ExtubationReadinessPage } from './pages/ExtubationReadinessPage';

// Recharts (and the Recharts-only VMITrendsPage) is code-split out of the
// main bundle — it roughly doubles the app's gzip size and only
// coordinadores viewing VMI trends ever need it.
const VMITrendsPage = lazy(() => import('./pages/coordinator/VMITrendsPage').then((m) => ({ default: m.VMITrendsPage })));
const SpontaneousVentilationPage = lazy(() => import('./pages/coordinator/SpontaneousVentilationPage').then((m) => ({ default: m.SpontaneousVentilationPage })));
const ClinicalCasesPage = lazy(() => import('./pages/coordinator/ClinicalCasesPage').then((m) => ({ default: m.ClinicalCasesPage })));

function ProtectedRoute({
  children,
  requireCoordinador = false,
  allowNursing = false
}: {
  children: React.ReactNode;
  requireCoordinador?: boolean;
  allowNursing?: boolean;
}) {
  const {
    user,
    isLoading
  } = useApp();
  if (isLoading) {
    return <div className="min-h-screen flex items-center justify-center text-gray-500">Cargando...</div>;
  }
  if (!user) return <Navigate to="/" replace />;
  // Enfermería tiene su pantalla de interconsultas y su perfil, sin la barra de navegación.
  if (user.role === 'enfermeria') {
    return allowNursing ? <>{children}</> : <Navigate to="/enfermeria" replace />;
  }
  if (requireCoordinador && user.role !== 'coordinador') {
    return <>
        <div className="min-h-screen flex items-center justify-center p-4">
          <p className="text-gray-600 text-center">
            Esta sección es solo para coordinadores de servicio.
          </p>
        </div>
        <BottomNav />
      </>;
  }
  // Every protected screen gets the tab bar — not just the 3 root
  // destinations — so navigating back to Pacientes/Cronograma/Dashboard
  // never requires unwinding a deep "evolucionar paciente" stack
  // (PatientDetail → Hub → Entry, etc.) one "Volver" at a time.
  return <>
      {children}
      <BottomNav />
    </>;
}
/** Etapa 1: el Cronograma está oculto; quien entre por un link viejo vuelve a Pacientes. */
function ScheduleRoute() {
  const { features } = useApp();
  if (!features.schedule) return <Navigate to="/dashboard" replace />;
  return <SchedulePage />;
}

function AppRoutes() {
  return <Routes>
      <Route path="/" element={<LoginPage />} />
      <Route path="/presentacion" element={<LandingPage />} />
      <Route path="/dashboard" element={<ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>} />
      <Route path="/enfermeria" element={<ProtectedRoute allowNursing>
            <NursingPage />
          </ProtectedRoute>} />
      <Route path="/interconsultas" element={<ProtectedRoute>
            <InterconsultsPage />
          </ProtectedRoute>} />
      <Route path="/profile" element={<ProtectedRoute allowNursing>
            <ProfilePage />
          </ProtectedRoute>} />
      <Route path="/closed-patients" element={<ProtectedRoute>
            <ClosedPatientsPage />
          </ProtectedRoute>} />
      <Route path="/sector/:id" element={<ProtectedRoute>
            <SectorDetailPage />
          </ProtectedRoute>} />
      <Route path="/patient/new" element={<ProtectedRoute>
            <PatientFormPage />
          </ProtectedRoute>} />
      <Route path="/patient/:id" element={<ProtectedRoute>
            <PatientDetailPage />
          </ProtectedRoute>} />
      <Route path="/patient/:id/edit" element={<ProtectedRoute>
            <PatientFormPage />
          </ProtectedRoute>} />

      {/* VMI Routes */}
      <Route path="/patient/:patientId/vmi" element={<ProtectedRoute>
            <VMIHubPage />
          </ProtectedRoute>} />
      <Route path="/patient/:patientId/vmi/new" element={<ProtectedRoute>
            <VMIEntryPage />
          </ProtectedRoute>} />
      <Route path="/patient/:patientId/vmi/trends" element={<ProtectedRoute requireCoordinador>
            <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-gray-500">Cargando...</div>}>
              <VMITrendsPage />
            </Suspense>
          </ProtectedRoute>} />
      <Route path="/patient/:patientId/vmi/:recordId" element={<ProtectedRoute>
            <VMIRecordDetailPage />
          </ProtectedRoute>} />

      {/* NIV Routes */}
      <Route path="/patient/:patientId/niv" element={<ProtectedRoute>
            <NIVHubPage />
          </ProtectedRoute>} />
      <Route path="/patient/:patientId/niv/new" element={<ProtectedRoute>
            <NIVEntryPage />
          </ProtectedRoute>} />
      <Route path="/patient/:patientId/niv/:recordId" element={<ProtectedRoute>
            <NIVRecordDetailPage />
          </ProtectedRoute>} />

      {/* HFNC Routes */}
      <Route path="/patient/:patientId/hfnc" element={<ProtectedRoute>
            <HFNCHubPage />
          </ProtectedRoute>} />
      <Route path="/patient/:patientId/hfnc/new" element={<ProtectedRoute>
            <HFNCEntryPage />
          </ProtectedRoute>} />
      <Route path="/patient/:patientId/hfnc/:recordId" element={<ProtectedRoute>
            <HFNCRecordDetailPage />
          </ProtectedRoute>} />

      {/* Tracheostomy weaning Routes */}
      <Route path="/patient/:patientId/traqueostomia" element={<ProtectedRoute>
            <TrachHubPage />
          </ProtectedRoute>} />
      <Route path="/patient/:patientId/traqueostomia/new" element={<ProtectedRoute>
            <TrachEntryPage />
          </ProtectedRoute>} />
      <Route path="/patient/:patientId/traqueostomia/:recordId" element={<ProtectedRoute>
            <TrachRecordDetailPage />
          </ProtectedRoute>} />

      {/* Score Routes */}
      <Route path="/score/:type/:patientId" element={<ProtectedRoute>
            <ScoreCalculatorPage />
          </ProtectedRoute>} />

      {/* Team productivity / quality logging (any kinesiólogo) */}
      <Route path="/patient/:patientId/prestacion/new" element={<ProtectedRoute>
            <PrestacionFormPage />
          </ProtectedRoute>} />
      <Route path="/patient/:patientId/glasgow/new" element={<ProtectedRoute>
            <GcsFormPage />
          </ProtectedRoute>} />
      <Route path="/patient/:patientId/manguito/new" element={<ProtectedRoute>
            <CuffCheckPage />
          </ProtectedRoute>} />
      <Route path="/patient/:patientId/aptitud-extubacion" element={<ProtectedRoute>
            <ExtubationReadinessPage />
          </ProtectedRoute>} />
      <Route path="/patient/:patientId/deglucion/new" element={<ProtectedRoute>
            <SwallowingAssessmentPage />
          </ProtectedRoute>} />
      <Route path="/patient/:patientId/deglucion/:assessmentId" element={<ProtectedRoute>
            <SwallowingAssessmentPage />
          </ProtectedRoute>} />
      <Route path="/patient/:patientId/mrc/new" element={<ProtectedRoute>
            <MrcAssessmentFormPage />
          </ProtectedRoute>} />
      <Route path="/patient/:patientId/pase-de-guardia" element={<ProtectedRoute>
            <PaseDeGuardiaPage />
          </ProtectedRoute>} />
      <Route path="/pase-general" element={<ProtectedRoute>
            <PaseGeneralPage />
          </ProtectedRoute>} />

      {/* Coordinator module */}
      <Route path="/coordinator/dashboard" element={<ProtectedRoute requireCoordinador>
            <CoordinatorDashboardPage />
          </ProtectedRoute>} />
      <Route path="/coordinator/ejecutiva" element={<ProtectedRoute requireCoordinador>
            <ExecutiveViewPage />
          </ProtectedRoute>} />
      <Route path="/coordinator/calendarios" element={<ProtectedRoute requireCoordinador>
            <CalendarsPage />
          </ProtectedRoute>} />
      <Route path="/coordinator/reunion" element={<ProtectedRoute requireCoordinador>
            <MeetingViewPage />
          </ProtectedRoute>} />
      <Route path="/coordinator/schedule" element={<ProtectedRoute>
            <ScheduleRoute />
          </ProtectedRoute>} />
      <Route path="/coordinator/decanulacion" element={<ProtectedRoute requireCoordinador>
            <DecannulationBoardPage />
          </ProtectedRoute>} />
      <Route path="/coordinator/etapa" element={<ProtectedRoute requireCoordinador>
            <StagePage />
          </ProtectedRoute>} />
      <Route path="/coordinator/pruebas-ventilacion" element={<ProtectedRoute requireCoordinador>
            <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-gray-500">Cargando...</div>}>
              <SpontaneousVentilationPage />
            </Suspense>
          </ProtectedRoute>} />
      <Route path="/coordinator/casos" element={<ProtectedRoute requireCoordinador>
            <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-gray-500">Cargando...</div>}>
              <ClinicalCasesPage />
            </Suspense>
          </ProtectedRoute>} />
      <Route path="/coordinator/biblioteca" element={<ProtectedRoute requireCoordinador>
            <ProtocolLibraryPage />
          </ProtectedRoute>} />
      <Route path="/coordinator/calidad-sombra" element={<ProtectedRoute requireCoordinador>
            <QualityShadowPage />
          </ProtectedRoute>} />
      <Route path="/coordinator/informe" element={<ProtectedRoute requireCoordinador>
            <MonthlyReportPage />
          </ProtectedRoute>} />
      <Route path="/coordinator/reintubacion" element={<ProtectedRoute requireCoordinador>
            <ExtubationCohortPage />
          </ProtectedRoute>} />
      <Route path="/coordinator/gravedad" element={<ProtectedRoute requireCoordinador>
            <AdmissionSeverityPage />
          </ProtectedRoute>} />
      <Route path="/coordinator/sectors" element={<ProtectedRoute requireCoordinador>
            <SectorsAdminPage />
          </ProtectedRoute>} />
      <Route path="/coordinator/protocols" element={<ProtectedRoute requireCoordinador>
            <ProtocolsAdminPage />
          </ProtectedRoute>} />
      <Route path="/coordinator/users" element={<ProtectedRoute requireCoordinador>
            <UsersAdminPage />
          </ProtectedRoute>} />
      <Route path="/coordinator/vmi" element={<ProtectedRoute requireCoordinador>
            <VMIPatientsListPage />
          </ProtectedRoute>} />
      <Route path="/coordinator/carga-masiva" element={<ProtectedRoute requireCoordinador>
            <BulkPrestacionPage />
          </ProtectedRoute>} />
    </Routes>;
}
export function App() {
  return <BrowserRouter>
      <ErrorBoundary>
        <AppProvider>
          <InterconsultsProvider>
            <ScrollToTop />
            <AppRoutes />
            <UpdateNotice />
            <Toaster />
          </InterconsultsProvider>
        </AppProvider>
      </ErrorBoundary>
    </BrowserRouter>;
}

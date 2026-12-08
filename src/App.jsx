import { Navigate, Route, Routes } from 'react-router-dom';
import Layout, { ErrorToast, LoadGate } from './components/Layout.jsx';
import AllEntries from './pages/AllEntries.jsx';
import AuthPage from './pages/AuthPage.jsx';
import BuildSheet from './pages/BuildSheet.jsx';
import Garage from './pages/Garage.jsx';
import LogEntry from './pages/LogEntry.jsx';
import MachineForm from './pages/MachineForm.jsx';
import MachinePage, { MachineEntries, MachineReceipts, MachineSchedule } from './pages/MachinePage.jsx';
import NotFound from './pages/NotFound.jsx';
import Toaster from './components/Toaster.jsx';
import UpdateNotice from './components/UpdateNotice.jsx';
import ReceiptsPage from './pages/ReceiptsPage.jsx';
import Schedules from './pages/Schedules.jsx';
import Settings from './pages/Settings.jsx';
import Setup from './pages/Setup.jsx';
import UpgradesIndex from './pages/UpgradesIndex.jsx';
import { DataProvider, useAuth } from './lib/store.jsx';

export default function App() {
  return (
    <>
      <Screens />
      <UpdateNotice />
      <Toaster />
    </>
  );
}

function Screens() {
  const { user } = useAuth();

  // Signed out: every URL shows the sign-in page, and you land back where you were after.
  if (!user) return <AuthPage />;

  return (
    // keyed by user so switching accounts never shows the previous garage
    <DataProvider key={user.id}>
      <Routes>
        {/* The quick logger is a full-screen, phone-first page with its own header. */}
        <Route
          path="/log/new"
          element={
            <LoadGate>
              <LogEntry />
              <ErrorToast />
            </LoadGate>
          }
        />

        {/* Guided setup for new accounts: full screen, no sidebar. */}
        <Route
          path="/welcome"
          element={
            <LoadGate>
              <Setup />
              <ErrorToast />
            </LoadGate>
          }
        />

        <Route element={<Layout />}>
          <Route index element={<Garage />} />
          <Route path="log" element={<AllEntries />} />
          <Route path="upgrades" element={<UpgradesIndex />} />
          <Route path="schedules" element={<Schedules />} />
          <Route path="receipts" element={<ReceiptsPage />} />
          <Route path="settings" element={<Settings />} />
          <Route path="machines/new" element={<MachineForm />} />
          <Route path="machines/:id/edit" element={<MachineForm />} />
          <Route path="machines/:id" element={<MachinePage />}>
            <Route index element={<Navigate to="log" replace />} />
            <Route path="log" element={<MachineEntries />} />
            <Route path="upgrades" element={<BuildSheet />} />
            <Route path="schedule" element={<MachineSchedule />} />
            <Route path="receipts" element={<MachineReceipts />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </DataProvider>
  );
}

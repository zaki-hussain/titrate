import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { CognitiveTestPage } from "@/features/cognitive-tests/CognitiveTestPage";
import { CognitiveTestRunnerPage } from "@/features/cognitive-tests/CognitiveTestRunnerPage";
import { MealTemplateManager } from "@/features/meals/MealTemplateManager";
import { MedicationSettingsPage } from "@/features/medications/MedicationSettingsPage";
import { DrugProfilesPage } from "@/features/medications/DrugProfilesPage";
import { ProfilePage } from "@/features/profile/ProfilePage";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { EntryDetailPage } from "@/pages/EntryDetailPage";
import { HistoryPage } from "@/pages/HistoryPage";
import { LogEntryPage } from "@/pages/LogEntryPage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { TrendsPage } from "@/pages/TrendsPage";

export default function App() {
  return (
    <BrowserRouter>
      <AppLayout>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/log" element={<LogEntryPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/tests" element={<CognitiveTestPage />} />
          <Route path="/tests/:testType" element={<CognitiveTestRunnerPage />} />
          <Route path="/entry/:id" element={<EntryDetailPage />} />
          <Route path="/trends" element={<TrendsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/settings/profile" element={<ProfilePage />} />
          <Route path="/settings/meals" element={<MealTemplateManager />} />
          <Route path="/settings/medications" element={<MedicationSettingsPage />} />
          <Route path="/settings/medications/profiles" element={<DrugProfilesPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AppLayout>
    </BrowserRouter>
  );
}

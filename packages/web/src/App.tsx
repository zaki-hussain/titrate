import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Layout } from "@/components/Layout/Layout";
import { MedicationCatalog } from "@/features/medications/MedicationCatalog";
import { CognitiveTestPage } from "@/features/cognitive-tests/CognitiveTestPage";
import { CognitiveTestRunnerPage } from "@/features/cognitive-tests/CognitiveTestRunnerPage";
import { MealTemplateManager } from "@/features/meals/MealTemplateManager";
import { ProfilePage } from "@/features/profile/ProfilePage";
import { DashboardPage } from "@/pages/DashboardPage";
import { EntryDetailPage } from "@/pages/EntryDetailPage";
import { HistoryPage } from "@/pages/HistoryPage";
import { LogEntryPage } from "@/pages/LogEntryPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { TrendsPage } from "@/pages/TrendsPage";

export default function App() {
  return (
    <BrowserRouter>
      <Layout>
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
          <Route path="/settings/medications" element={<MedicationCatalog />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}

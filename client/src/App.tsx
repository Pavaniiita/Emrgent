import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { AuthProvider } from './context/AuthContext';
import { AssistantPage } from './pages/AssistantPage';
import { AuthPage } from './pages/AuthPage';
import { ChoresPage } from './pages/ChoresPage';
import { DemoPage } from './pages/DemoPage';
import { DiscoverPage } from './pages/DiscoverPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { GroupsPage } from './pages/GroupsPage';
import { HomePage } from './pages/HomePage';
import { ProfilePage } from './pages/ProfilePage';
import { PropertiesPage } from './pages/PropertiesPage';
import { ReviewsPage } from './pages/ReviewsPage';
import { SecurityPage } from './pages/SecurityPage';

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/demo" element={<DemoPage />} />
            <Route path="/discover" element={<DiscoverPage />} />
            <Route path="/properties" element={<PropertiesPage />} />
            <Route path="/groups" element={<GroupsPage />} />
            <Route path="/assistant" element={<AssistantPage />} />
            <Route path="/living/expenses" element={<ExpensesPage />} />
            <Route path="/living/chores" element={<ChoresPage />} />
            <Route path="/reviews" element={<ReviewsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/security" element={<SecurityPage />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;

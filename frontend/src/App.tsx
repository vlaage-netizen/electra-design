import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Layout } from './components/Layout';
import { ProjectsPage } from './pages/ProjectsPage';
import { ProjectDetailPage } from './pages/ProjectDetailPage';
import { FloorPlanPage } from './pages/FloorPlanPage';
import { EquipmentCatalogPage } from './pages/EquipmentCatalogPage';
import { InterviewPage } from './pages/InterviewPage';
import { ProjectInterviewPage } from './pages/ProjectInterviewPage';
import { ToastContainer } from './components/ui/Toast';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { SwissPencilDemoPage } from './demo/swiss-pencil-demo/SwissPencilDemoPage';

const queryClient = new QueryClient();

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ErrorBoundary>
        <BrowserRouter>
          <Layout>
            <Routes>
              <Route path="/" element={<ProjectsPage />} />
              <Route path="/style-demo" element={<SwissPencilDemoPage />} />
              <Route path="/project/:projectId" element={<ProjectDetailPage />} />
              <Route path="/project/:projectId/interview" element={<ProjectInterviewPage />} />
              <Route path="/floor/:floorId" element={<FloorPlanPage />} />
              <Route path="/floor/:floorId/interview" element={<InterviewPage />} />
              <Route path="/equipment" element={<EquipmentCatalogPage />} />
            </Routes>
          </Layout>
          <ToastContainer />
        </BrowserRouter>
      </ErrorBoundary>
    </QueryClientProvider>
  );
}

export default App;
import { Routes, Route, Navigate } from 'react-router-dom';
import { StoreProvider } from './store/state';
import Layout from './components/Layout';
import DashboardLayout from './components/DashboardLayout';
import NotesList from './components/NotesList';
import NoteEditor from './components/NoteEditor';
import StickyNotesDashboard from './components/StickyNotesDashboard';
import ChatArea from './components/ChatArea';
import PromptsManagerPage from './components/PromptsManagerPage';
import MindMapPage from './components/MindMapPage';
import InteractivePage from './components/InteractivePage';
import ProjectsPage from './components/ProjectsPage';

function App() {
  return (
    <StoreProvider>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<ChatArea />} />
          <Route path="prompts" element={<PromptsManagerPage />} />
          <Route path="mind-map" element={<MindMapPage />} />
          <Route path="interactive" element={<InteractivePage />} />
          <Route path="projects" element={<ProjectsPage />} />
        </Route>
        <Route path="/dashboard" element={<DashboardLayout />}>
          <Route index element={<NotesList />} />
          <Route path="notes/:noteId" element={<NoteEditor />} />
          <Route path="sticky-notes" element={<StickyNotesDashboard />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </StoreProvider>
  );
}

export default App;

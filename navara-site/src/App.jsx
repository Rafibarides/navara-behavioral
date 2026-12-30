import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import PathwaysApp from './pathways/PathwaysApp';
import MainPage from './Components/MainPage';
import Careers from './Components/Careers';
import ClientPortal from './Components/ClientPortal';
import ParentTrainingPage from './Components/ParentTrainingPage';
import DirectAbaPage from './Components/DirectAbaPage';
import ConsultingPage from './Components/ConsultingPage';
import PrivacyPolicy from './Components/PrivacyPolicy';
import TermsOfService from './Components/TermsOfService';
import Sitemap from './Components/Sitemap';
import DarkModeToggle from './Components/DarkModeToggle';
import ScrollToTop from './Components/ScrollToTop';
import StickyConsultButton from './Components/StickyConsultButton';
import PageMetadata from './seo/PageMetadata';
import NotFound from './Components/NotFound';
import AcademyPage from './Components/AcademyPage';
import DivisionsOverview from './Components/DivisionsOverview';
import BehaviorSupportDivision from './Components/BehaviorSupportDivision';
import './App.css'

function DarkToggleGate(props) {
  const loc = useLocation();
  if (loc.pathname.startsWith('/pathways') || ['/academy', '/divisions', '/divisions/behavior-support'].includes(loc.pathname)) return null;
  return <DarkModeToggle {...props} />;
}

function ContactRedirect() {
  const navigate = useNavigate();
  useEffect(() => {
    navigate('/', { replace: true });
    setTimeout(() => {
      const el = document.getElementById('contact');
      if (el) window.scrollTo({ top: el.offsetTop - 80, behavior: 'smooth' });
    }, 150);
  }, [navigate]);
  return null;
}

function PathwaysGate({ children }) {
  const loc = useLocation();
  if (loc.pathname.startsWith('/pathways') || ['/academy', '/divisions', '/divisions/behavior-support'].includes(loc.pathname)) return null;
  return children;
}

// The consulting page has its own form and booking step, so the free-call button would cover it.
function ConsultFormGate({ children }) {
  const { pathname } = useLocation();
  return pathname.replace(/\/$/, '') === '/services/consulting' ? null : children;
}

function App() {
  // Initialize dark mode from localStorage or default to false
  const [isDarkMode, setIsDarkMode] = useState(() => {
    const saved = localStorage.getItem('navaraComDarkMode');
    return saved ? JSON.parse(saved) : false;
  });

  // Save dark mode preference to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem('navaraComDarkMode', JSON.stringify(isDarkMode));
    
    // Add/remove dark mode class to body for any global styles if needed
    if (isDarkMode) {
      document.body.classList.add('dark-mode');
    } else {
      document.body.classList.remove('dark-mode');
    }
  }, [isDarkMode]);

  const toggleDarkMode = () => {
    setIsDarkMode(prev => !prev);
  };

  return (
    <Router>
      <ScrollToTop />
      <PageMetadata />
      <div style={{ width: '100%', minHeight: '100vh' }}>
        {/* Global Dark Mode Toggle - shown on all pages */}
        <DarkToggleGate isDarkMode={isDarkMode} toggleDarkMode={toggleDarkMode} />
        
        {/* Global Sticky Consult Button - shown on all pages */}
        <PathwaysGate><ConsultFormGate><StickyConsultButton isDarkMode={isDarkMode} /></ConsultFormGate></PathwaysGate>
        
        <Routes>
          <Route path="/" element={<MainPage isDarkMode={isDarkMode} toggleDarkMode={toggleDarkMode} />} />
          <Route path="/careers" element={<Careers isDarkMode={isDarkMode} />} />
          <Route path="/client-portal" element={<ClientPortal isDarkMode={isDarkMode} />} />
          <Route path="/behavioral" element={<Navigate to="/services/behavior-method" replace />} />
          <Route path="/services/parent-training" element={<Navigate to="/services/behavior-method" replace />} />
          <Route path="/contact" element={<ContactRedirect />} />
          <Route path="/services/behavior-method" element={<ParentTrainingPage isDarkMode={isDarkMode} />} />
          <Route path="/services/direct-aba" element={<DirectAbaPage isDarkMode={isDarkMode} />} />
          <Route path="/services/consulting" element={<ConsultingPage isDarkMode={isDarkMode} />} />
          <Route path="/divisions" element={<DivisionsOverview />} />
          <Route path="/divisions/behavior-support" element={<BehaviorSupportDivision />} />
          <Route path="/academy" element={<AcademyPage />} />
          <Route path="/privacy" element={<PrivacyPolicy isDarkMode={isDarkMode} />} />
          <Route path="/terms" element={<TermsOfService isDarkMode={isDarkMode} />} />
          <Route path="/sitemap" element={<Sitemap isDarkMode={isDarkMode} />} />
          {/* Fallback route for unmatched paths */}
          <Route path="/pathways/*" element={<PathwaysApp />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </div>
    </Router>
  )
}

export default App

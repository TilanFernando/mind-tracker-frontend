import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Home from './pages/Home';
import Instructions from './pages/Instructions';
import Predict from './pages/Predict';

const App: React.FC = () => {
  return (
    <Router>
      <Layout>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/instructions" element={<Instructions />} />
          <Route path="/predict" element={<Predict />} />
        </Routes>
      </Layout>
    </Router>
  );
};

export default App;

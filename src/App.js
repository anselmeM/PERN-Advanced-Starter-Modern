import React from 'react';
import PropTypes from 'prop-types';
import { Provider } from 'react-redux';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import HomePage from './views/HomePage/HomePage.js';
import LoginPage from './views/LoginPage/LoginPage.js';
import Components from './views/Components/Components.js';
import LandingPage from './views/LandingPage/LandingPage.js';
import ProfilePage from './views/ProfilePage/ProfilePage.js';
import RegisterPage from './views/Auth/RegisterPage.jsx';
import ForgotPasswordPage from './views/Auth/ForgotPasswordPage.jsx';
import ResetPasswordPage from './views/Auth/ResetPasswordPage.jsx';
import VerifyEmailPage from './views/Auth/VerifyEmailPage.jsx';
import DashboardPage from './views/DashboardPage/DashboardPage.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import { AuthProvider } from './auth/AuthContext.jsx';

import ScrollToTop from "components/ScrollTop/ScrollTop.js";
import Header from "components/Header/Header.js";
import HeaderLinks from "components/Header/HeaderLinks.js";
import Footer from "components/Footer/HomeFooter.jsx";

import "assets/scss/material-kit-react.scss";

// const indexRoutes = [
//   { path: "/login", name: "LoginPage", component: LoginPage },
//   { path: "/about", name: "AboutPage", component: About },
//   { path: "/", name: "Components", component: App }
// ];

const theme = createTheme();

const App = ({ store }) => (
  <Provider store={store}>
    <ThemeProvider theme={theme}>
      <AuthProvider>
      <Router>
        <ScrollToTop />
        <Header
          color="transparent"
          brand="PERN Starter"
          rightLinks={<HeaderLinks />}
          fixed
          changeColorOnScroll={{
            height: 300,
            color: "dark"
          }}
        />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route
            path="/dashboard"
            element={(
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            )}
          />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/components" element={<Components />} />
          <Route path="/landing" element={<LandingPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Routes>
        <Footer />
      </Router>
      </AuthProvider>
    </ThemeProvider>
  </Provider>
);

App.propTypes = {
  store: PropTypes.object.isRequired
};

export default App;

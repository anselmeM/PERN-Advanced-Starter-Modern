import React from 'react';
import PropTypes from 'prop-types';
import { Provider } from 'react-redux';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { ThemeProvider as LegacyThemeProvider } from '@mui/styles';
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import HomePage from './views/HomePage/HomePage.jsx';
import LoginPage from './views/LoginPage/LoginPage.jsx';
import RegisterPage from './views/Auth/RegisterPage.jsx';
import ForgotPasswordPage from './views/Auth/ForgotPasswordPage.jsx';
import ResetPasswordPage from './views/Auth/ResetPasswordPage.jsx';
import VerifyEmailPage from './views/Auth/VerifyEmailPage.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';

// Heavier demo and dashboard routes load on demand instead of bloating
// the initial bundle every visitor downloads.
const DashboardPage = React.lazy(() => import('./views/DashboardPage/DashboardPage.jsx'));
const Components = React.lazy(() => import('./views/Components/Components.jsx'));
const LandingPage = React.lazy(() => import('./views/LandingPage/LandingPage.jsx'));
const ProfilePage = React.lazy(() => import('./views/ProfilePage/ProfilePage.jsx'));
import { AuthProvider } from './auth/AuthContext.jsx';

import ScrollToTop from "components/ScrollTop/ScrollTop.js";
import Header from "components/Header/Header.jsx";
import HeaderLinks from "components/Header/HeaderLinks.jsx";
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
    {/* Material-Kit legacy styles use @mui/styles makeStyles, which needs
        its own ThemeProvider to receive breakpoints and palette values. */}
    <LegacyThemeProvider theme={theme}>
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
        <React.Suspense fallback={null}>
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
        </React.Suspense>
        <Footer />
      </Router>
      </AuthProvider>
    </ThemeProvider>
    </LegacyThemeProvider>
  </Provider>
);

App.propTypes = {
  store: PropTypes.object.isRequired
};

export default App;

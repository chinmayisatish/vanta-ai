import React, { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { Navbar } from "./components/Navbar";
import { Footer } from "./components/Footer";
import { ProfileModal } from "./components/ProfileModal";
import { HomePage } from "./pages/HomePage";
import { SetupPage } from "./pages/SetupPage";
import { CallPage } from "./pages/CallPage";
import { ReviewPage } from "./pages/ReviewPage";
import { ProgressPage } from "./pages/ProgressPage";
import { loadUserProfile, saveUserProfile } from "./utils/storage";
import { UserProfile } from "./types/vanta";

const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

export default function App() {
  const [profileOpen, setProfileOpen] = useState(false);
  const [profile, setProfile] = useState<UserProfile>(() => loadUserProfile());
  const [profileVersion, setProfileVersion] = useState(0);

  const handleSaveProfile = (updated: UserProfile) => {
    saveUserProfile(updated);
    setProfile(updated);
    setProfileVersion((v) => v + 1);
  };

  const handleProfileUpdated = () => {
    setProfile(loadUserProfile());
    setProfileVersion((v) => v + 1);
  };

  return (
    <BrowserRouter>
      <ScrollToTop />
      <div className="flex min-h-screen flex-col bg-[#09090B] text-white">
        <Navbar onOpenProfile={() => setProfileOpen(true)} />

        <main className="flex-1">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/setup" element={<SetupPage />} />
            <Route path="/call" element={<CallPage />} />
            <Route
              path="/review"
              element={
                <ReviewPage
                  profileVersion={profileVersion}
                  onProfileUpdated={handleProfileUpdated}
                />
              }
            />
            <Route
              path="/progress"
              element={
                <ProgressPage
                  profileVersion={profileVersion}
                  onProfileUpdated={handleProfileUpdated}
                />
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>

        <Footer />

        <ProfileModal
          isOpen={profileOpen}
          onClose={() => setProfileOpen(false)}
          profile={profile}
          onSaveProfile={handleSaveProfile}
        />
      </div>
    </BrowserRouter>
  );
}

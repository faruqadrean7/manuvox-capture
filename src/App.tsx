import { useState } from "react";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import { AppProvider, useApp } from "./state/AppContext";
import IdentityDrawer from "./components/IdentityDrawer";

function Shell() {
  const { identity } = useApp();
  const [drawer, setDrawer] = useState(false);
  const nav = useNavigate();
  const loc = useLocation();
  const onWelcome = loc.pathname === "/";

  return (
    <div className="app">
      <header className="appbar">
        <button
          className="brand"
          onClick={() => nav("/")}
          aria-label="Beranda ManuVox"
        >
          🤟 ManuVox <small>· Rekam BISINDO</small>
        </button>
        {identity && !onWelcome && (
          <button
            className="idchip"
            onClick={() => setDrawer(true)}
            aria-label={`Profil ${identity.displayName}, buka panel identitas`}
          >
            <span className="av" aria-hidden="true">
              {identity.displayName.charAt(0).toUpperCase()}
            </span>
            {identity.displayName}
            <code>{identity.contributorId}</code>
          </button>
        )}
      </header>
      <main className="main">
        <Outlet />
      </main>
      <IdentityDrawer open={drawer} onClose={() => setDrawer(false)} />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}

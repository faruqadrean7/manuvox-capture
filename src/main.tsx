import React from "react";
import ReactDOM from "react-dom/client";
import { createHashRouter, RouterProvider } from "react-router-dom";
import "./styles.css";
import App from "./App";
import Welcome from "./screens/Welcome";
import Onboarding from "./screens/Onboarding";
import SetupSession from "./screens/SetupSession";
import Capture from "./screens/Capture";
import Review from "./screens/Review";
import Done from "./screens/Done";
import Admin from "./screens/admin/Admin";

const router = createHashRouter([
  {
    path: "/",
    element: <App />,
    children: [
      { index: true, element: <Welcome /> },
      { path: "onboarding", element: <Onboarding /> },
      { path: "setup", element: <SetupSession /> },
      { path: "capture", element: <Capture /> },
      { path: "review", element: <Review /> },
      { path: "done", element: <Done /> },
    ],
  },
  { path: "/admin", element: <Admin /> },
]);

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>,
);

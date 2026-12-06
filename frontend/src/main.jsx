
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AsgardeoProvider } from "@asgardeo/react";
import "./index.css";
import App from "./App.jsx";


createRoot(document.getElementById("root")).render(
  <StrictMode>
    <AsgardeoProvider
      clientId="c6xw2HdNgef6OmAQqZFX5Khdsaca"
      baseUrl="https://localhost:9443"
      scopes="openid profile tasks"
    >
      <App />
    </AsgardeoProvider>
  </StrictMode>
);

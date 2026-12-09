import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { BrowserRouter } from "react-router-dom";
import { CssBaseline, ThemeProvider } from "@mui/material";
import { createStore } from "./api/store";
import { App } from "./App";
import { theme } from "./ui/theme";
import "./ui/styles.css";
const container = document.getElementById("root");
if (!container) throw new Error("Application root is missing");
createRoot(container).render(
  <Provider store={createStore()}>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ThemeProvider>
  </Provider>,
);

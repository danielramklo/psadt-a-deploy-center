import { AppProvider } from "./store/AppContext";
import { SetupProvider } from "./store/SetupContext";
import { ThemeManager } from "./components/ThemeManager";
import { ForgeApp } from "./forge/ForgeApp";
import "./styles/global.css";

function App() {
  return (
    <SetupProvider>
      <ThemeManager />
      <AppProvider>
        <ForgeApp />
      </AppProvider>
    </SetupProvider>
  );
}

export default App;

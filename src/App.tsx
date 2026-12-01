import { createHashRouter, RouterProvider } from "react-router";
import { AppShell } from "./components/AppShell";
import { AboutScreen } from "./screens/AboutScreen";
import { CitiesScreen } from "./screens/CitiesScreen";
import { DrivesScreen } from "./screens/DrivesScreen";
import { HomeScreen } from "./screens/HomeScreen";
import { MapScreen } from "./screens/MapScreen";
import { ParksScreen } from "./screens/ParksScreen";
import { StatesScreen } from "./screens/StatesScreen";
import { VisitProvider } from "./visits/VisitProvider";

const router = createHashRouter([
  {
    path: "/",
    element: <AppShell />,
    children: [
      { index: true, element: <HomeScreen /> },
      { path: "states", element: <StatesScreen /> },
      { path: "parks", element: <ParksScreen /> },
      { path: "cities", element: <CitiesScreen /> },
      { path: "drives", element: <DrivesScreen /> },
      { path: "map", element: <MapScreen /> },
      { path: "about", element: <AboutScreen /> },
    ],
  },
]);

export default function App() {
  return (
    <VisitProvider>
      <RouterProvider router={router} />
    </VisitProvider>
  );
}

import { BrowserRouter, Route, Routes } from "react-router-dom"

import AppShell from "@/components/layout/AppShell"
import AboutRoute from "@/routes/about"
import DatenschutzRoute from "@/routes/datenschutz"
import HomeRoute from "@/routes/home"
import ImpressumRoute from "@/routes/impressum"
import LibraryRoute from "@/routes/library"
import ReckoningRoute from "@/routes/reckoning"

// DEV-only IndexedDB readback surface (Session 8a). The static import stays
// tree-shakable via the `import.meta.env.DEV` guard below — Vite strips the
// dead branch and its transitive dependencies from production builds. It
// stays until Settings and Demo Mode land in Phase D (decided 2026-12-21):
// until then it's the only way to load the sample entries or wipe a
// browser's data. Delete the route and this import together.
import DevDbRoute from "@/routes/dev-db"

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<HomeRoute />} />
          <Route path="library" element={<LibraryRoute />} />
          <Route path="reckoning" element={<ReckoningRoute />} />
          <Route path="about" element={<AboutRoute />} />
          <Route path="impressum" element={<ImpressumRoute />} />
          <Route path="datenschutz" element={<DatenschutzRoute />} />
          {import.meta.env.DEV ? (
            <Route path="dev/db" element={<DevDbRoute />} />
          ) : null}
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App

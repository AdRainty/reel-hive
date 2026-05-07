import { ThemeProvider } from './context/ThemeContext'
import { RouterProvider } from './router'

function App() {
  return (
    <ThemeProvider>
      <RouterProvider />
    </ThemeProvider>
  )
}

export default App

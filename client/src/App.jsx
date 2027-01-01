/** @file client/src/App.jsx - Creates the router and app layout. @owner A @author A (written with ChatGPT during the foundation task) @explain The app uses React Router for page navigation and wraps protected screens in one shared layout. This keeps the demo banner and sync status visible across routes. @dependsOn React Router, app/routes.jsx, app/Layout.jsx @usedBy client/src/main.jsx @contract none @status real */
import { BrowserRouter } from 'react-router-dom';
import { AppBoundary } from './app/AppBoundary.jsx';
import { VisitGate } from './features/visit/VisitGate.jsx';
import { AppRoutes } from './app/routes.jsx';

export default function App() {
  return <AppBoundary><BrowserRouter><VisitGate><AppRoutes /></VisitGate></BrowserRouter></AppBoundary>;
}

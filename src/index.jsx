import React from "react";
import ReactDOM from "react-dom";
import { BrowserRouter as Router, Switch, Route } from "react-router-dom";

import Root from "./components/root";

import "./index.css";

// Follows Vite's `base` ("/mapartcraft/" by default, "/" for a root-domain build
// via `vite build --base=/`). The router wants it without the trailing slash.
const basename = import.meta.env.BASE_URL.replace(/\/$/, "");

ReactDOM.render(
  <React.StrictMode>
    <Router basename={basename}>
      <Switch>
        <Route path="/:countryCode?" component={Root} />
      </Switch>
    </Router>
  </React.StrictMode>,
  document.getElementById("root")
);

import React, { useEffect } from 'react';
import styled from 'styled-components';
import CalendarApp from './CalendarApp';
import { CONFIG, CONFIG_ERROR } from './lib/config';

const SetupError = styled.div`
  max-width: 560px;
  margin: 48px auto;
  padding: 0 16px;
  color: #ddd;
  line-height: 1.5;

  h1 {
    font-size: 1.3rem;
  }

  code {
    color: #9fd0ff;
  }
`;

// The instance configuration is the only precondition; without it there is
// nothing to show, so say so instead of guessing a calendar.
function App() {
  useEffect(() => {
    if (CONFIG) document.title = CONFIG.title;
  }, []);

  if (CONFIG_ERROR) {
    return (
      <SetupError role="alert">
        <h1>CalView ist nicht eingerichtet</h1>
        <p>{CONFIG_ERROR}</p>
        <p>
          Beim Docker-Container die Umgebungsvariable <code>CALVIEW_CALENDAR_URL</code> setzen, lokal{' '}
          <code>public/config.js</code> anlegen (siehe README).
        </p>
      </SetupError>
    );
  }
  return <CalendarApp config={CONFIG} />;
}

export default App;

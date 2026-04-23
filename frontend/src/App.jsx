import React, { useEffect, useState } from 'react';
import axios from 'axios';

function App() {
  const [userInfo, setUserInfo] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 4.a Sending requests to web service endpoints
    axios.get('https://localhost:8443/user-info', { withCredentials: true })
      .then(res => {
        setUserInfo(res.data);
        setLoading(false);
      })
      .catch(err => {
        console.error('Not logged in or error:', err);
        setLoading(false);
      });
  }, []);

  const handleLogin = () => {
    // 3.a.i Redirect to /login
    window.location.href = 'https://localhost:8443/login';
  };

  if (loading) return <div>Loading...</div>;

  return (
    <div style={{ padding: '20px', fontFamily: 'Arial' }}>
      <h1>OIDC Integration with Casdoor</h1>
      {!userInfo ? (
        <button onClick={handleLogin} style={{ padding: '10px 20px', fontSize: '16px', cursor: 'pointer' }}>
          Login with OIDC
        </button>
      ) : (
        <div>
          <h2>User Information</h2>
          <pre style={{ backgroundColor: '#f4f4f4', padding: '10px' }}>
            {JSON.stringify(userInfo, null, 2)}
          </pre>
          <button onClick={() => window.location.href = '/'} style={{ marginTop: '10px' }}>
            Refresh
          </button>
        </div>
      )}
    </div>
  );
}

export default App;

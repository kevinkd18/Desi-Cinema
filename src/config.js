// src/config.js
const getConfig = () => {
  const codespace = process.env.REACT_APP_CODESPACE_NAME;
  
  if (!codespace) {
    console.warn('REACT_APP_CODESPACE_NAME not found in environment variables');
    return {
      API_BASE_URL: 'http://localhost:3001/api',
      CINEMA_URL: 'http://localhost:3000',
      UPLOAD_URL: 'http://localhost:5000',
      CODESPACE_NAME: 'localhost'
    };
  }
  
  return {
    API_BASE_URL: `https://${codespace}-3001.app.github.dev/api`,
    CINEMA_URL: `https://${codespace}-3000.app.github.dev`,
    UPLOAD_URL: `https://${codespace}-5000.app.github.dev`,
    CODESPACE_NAME: codespace
  };
};

export default getConfig;

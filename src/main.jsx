import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import App from './App.jsx';
import store from './components/store/store.js';
import axios from 'axios';
import { SocketProvider } from './contexts/SocketContext.jsx';

axios.defaults.baseURL = 'https://unionapi-production.up.railway.app/';   
// axios.defaults.baseURL = 'http://192.168.40.6:3000';        
// axios.defaults.baseURL = 'http://192.168.1.22:3000';     
// axios.defaults.baseURL = 'http://192.168.1.22:3000';     
// axios.defaults.baseURL = 'http://192.168.1.5:3000';      
// axios.defaults.baseURL = 'http://192.168.20.110:3000';   
// axios.defaults.baseURL = 'http://192.168.1.27:3000';     

createRoot(document.getElementById('root')).render(
  <Provider store={store}>
    <SocketProvider>
      <StrictMode>
        <App />
      </StrictMode>
    </SocketProvider>
  </Provider>,
);
